import {
  type InvoiceRow,
  type InvoiceStatus,
  createInvoiceInputSchema,
  type Result,
  err,
  ok,
  VALUE_TOLERANCE_BPS,
} from '@elazull/shared';

// Tipos locais para o service
type CreateInvoiceInputLocal = {
  merchantId: string;
  amountZec: string;
  currencyTarget: 'USDC' | 'USDT' | 'BNB';
  amountTarget: string;
  expiresInSeconds: number;
  confirmationsRequired: number;
};

type CreateInvoiceResultLocal = {
  id: string;
  zecAddress: string;
  zecAddressDiversifierIndex: string;
};

// Tipo da operação de criação - inclui todos os campos necessários para persistência
type InvoiceCreateData = {
  id: string;
  merchantId: string;
  status: InvoiceStatus;
  amountZec: string;
  currencyTarget: string;
  amountTarget: string;
  confirmationsRequired: number;
  confirmationsReceived: number;
  zecAddress: string | null;
  diversifierIndex: number | null;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
};

type InvoiceRepo = {
  create(data: InvoiceCreateData): Promise<void>;
  findById(id: string): Promise<InvoiceRow | null>;
  findByIdAndMerchant(id: string, merchantId: string): Promise<InvoiceRow | null>;
  findByMerchant(merchantId: string, limit: number, offset: number): Promise<InvoiceRow[]>;
  updateStatus(id: string, status: InvoiceStatus): Promise<void>;
  expireStale(): Promise<string[]>;
};

/** Status terminais que não podem ser alterados */
const TERMINAL_STATUSES: InvoiceStatus[] = ['SETTLED', 'FAILED', 'EXPIRED'];

/** Valida valor (BN-002) - converte ZEC decimal para zatoshi (1 ZEC = 10^12 zatoshi) */
function validatePayment(
  expected: string,
  received: string,
): { verdict: 'OK' | 'UNDERPAID' | 'OVERPAID' } {
  const ZEC_TO_ZATOSHI = 1000000000000n;

  function zecToZatoshi(zecStr: string): bigint {
    const parts = zecStr.split('.');
    const whole = parts[0] ?? '0';
    const fraction = (parts[1] ?? '') + '000000000000';
    const fractionNormalized = fraction.slice(0, 12);
    return BigInt(whole) * ZEC_TO_ZATOSHI + BigInt(fractionNormalized);
  }

  const expectedNum = zecToZatoshi(expected);
  const receivedNum = zecToZatoshi(received);
  const diff = receivedNum - expectedNum;
  const tolerance = (expectedNum * BigInt(VALUE_TOLERANCE_BPS)) / BigInt(10000);

  if (diff < -tolerance) return { verdict: 'UNDERPAID' };
  if (diff > tolerance) return { verdict: 'OVERPAID' };
  return { verdict: 'OK' };
}

/** Service layer — máquina de estados e regras de negócio (BN-001 a BN-010) */
export class InvoiceService {
  constructor(private readonly repo: InvoiceRepo) {}

  async createInvoice(
    input: CreateInvoiceInputLocal,
    generatedAddress: Pick<CreateInvoiceResultLocal, 'zecAddress' | 'zecAddressDiversifierIndex'>,
  ): Promise<Result<{ invoiceId: string; zecAddress: string }, string>> {
    const parsed = createInvoiceInputSchema.safeParse({
      merchantId: input.merchantId,
      amountZec: input.amountZec,
      currencyTarget: input.currencyTarget,
      amountTarget: input.amountTarget,
      expiresInSeconds: input.expiresInSeconds,
      confirmationsRequired: input.confirmationsRequired,
    });

    if (!parsed.success) return err(parsed.error.message);

    const expiresAt = new Date(Date.now() + parsed.data.expiresInSeconds * 1000);
    const id = crypto.randomUUID();

    const invoiceData: InvoiceCreateData = {
      id,
      merchantId: input.merchantId,
      status: 'AWAITING_PAYMENT',
      amountZec: input.amountZec,
      currencyTarget: input.currencyTarget,
      amountTarget: input.amountTarget,
      confirmationsRequired: input.confirmationsRequired,
      confirmationsReceived: 0,
      zecAddress: generatedAddress.zecAddress,
      diversifierIndex: null,
      expiresAt,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    await this.repo.create(invoiceData);

    return ok({ invoiceId: id, zecAddress: generatedAddress.zecAddress });
  }

  async listInvoices(merchantId: string, limit = 20, offset = 0): Promise<InvoiceRow[]> {
    return this.repo.findByMerchant(merchantId, limit, offset);
  }

  async getInvoice(id: string, merchantId?: string): Promise<InvoiceRow | null> {
    if (merchantId) {
      return this.repo.findByIdAndMerchant(id, merchantId);
    }
    return this.repo.findById(id);
  }

  async expireInvoice(id: string, merchantId?: string): Promise<Result<void, string>> {
    const invoice = merchantId
      ? await this.repo.findByIdAndMerchant(id, merchantId)
      : await this.repo.findById(id);
    if (invoice === null) return err('Invoice not found');
    // NÃO pode expirar status terminais
    if (TERMINAL_STATUSES.includes(invoice.status)) {
      return err('Cannot expire terminal state');
    }
    await this.repo.updateStatus(id, 'EXPIRED');
    return ok(undefined);
  }

  async expireStaleInvoices(): Promise<{ count: number; ids: string[] }> {
    const ids = await this.repo.expireStale();
    return { count: ids.length, ids };
  }

  /** Processa um evento de pagamento recebido */
  async handlePaymentDetected(
    invoiceId: string,
    receivedZec: string,
  ): Promise<Result<{ status: InvoiceStatus }, string>> {
    const invoice = await this.repo.findById(invoiceId);
    if (invoice === null) return err('Invoice not found');
    if (TERMINAL_STATUSES.includes(invoice.status)) {
      return err('Invoice in terminal state');
    }

    // Valida valor (BN-002)
    const { verdict } = validatePayment(invoice.amountZec, receivedZec);

    if (verdict === 'UNDERPAID') {
      await this.repo.updateStatus(invoiceId, 'UNDERPAID');
      return ok({ status: 'UNDERPAID' });
    }
    if (verdict === 'OVERPAID') {
      await this.repo.updateStatus(invoiceId, 'OVERPAID');
      return ok({ status: 'OVERPAID' });
    }

    // Valor OK - avançar para CONFIRMING
    await this.repo.updateStatus(invoiceId, 'CONFIRMING');
    return ok({ status: 'CONFIRMING' });
  }

  /** Avança confirmações */
  async handleConfirmation(
    invoiceId: string,
    confsReceived: number,
  ): Promise<Result<{ status: InvoiceStatus }, string>> {
    const invoice = await this.repo.findById(invoiceId);
    if (invoice === null) return err('Invoice not found');
    if (invoice.status !== 'CONFIRMING') {
      return err('Invalid state - must be CONFIRMING');
    }

    const newStatus: InvoiceStatus =
      confsReceived >= invoice.confirmationsRequired ? 'PAID' : 'CONFIRMING';
    await this.repo.updateStatus(invoiceId, newStatus);
    return ok({ status: newStatus });
  }
}
