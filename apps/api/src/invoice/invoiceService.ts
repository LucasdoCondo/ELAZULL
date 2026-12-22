/* eslint-disable @typescript-eslint/consistent-type-assertions */
import {
  type InvoiceRow,
  type InvoiceStatus,
  TERMINAL_STATUSES,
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
  findByMerchant(merchantId: string, limit: number, offset: number): Promise<InvoiceRow[]>;
  updateStatus(id: string, status: InvoiceStatus): Promise<void>;
  expireStale(): Promise<string[]>;
};

/** Valida valor (BN-002) */
function validatePayment(
  expected: string,
  received: string,
): { verdict: 'OK' | 'UNDERPAID' | 'OVERPAID' } {
  const expectedNum = BigInt(expected);
  const receivedNum = BigInt(received);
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
    // Use a schema pública já com tipos corretos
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

  async getInvoice(id: string): Promise<InvoiceRow | null> {
    return this.repo.findById(id);
  }

  async expireInvoice(id: string): Promise<Result<void, string>> {
    const invoice = await this.repo.findById(id);
    if (invoice === null) return err('Invoice not found');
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
    if (TERMINAL_STATUSES.includes(invoice.status)) return err('Invoice in terminal state');

    // Valida valor (BN-002)
    const { verdict } = validatePayment(invoice.amountZec, receivedZec);
    const newStatus = verdict === 'OK' ? 'PAYMENT_DETECTED' : verdict;

    await this.repo.updateStatus(invoiceId, newStatus as InvoiceStatus);
    return ok({ status: newStatus as InvoiceStatus });
  }

  /** Avança confirmações */
  async handleConfirmation(
    invoiceId: string,
    confsReceived: number,
  ): Promise<Result<{ status: InvoiceStatus }, string>> {
    const invoice = await this.repo.findById(invoiceId);
    if (invoice === null) return err('Invoice not found');
    if (invoice.status !== 'PAYMENT_DETECTED' && invoice.status !== 'CONFIRMING') {
      return err('Invalid state');
    }

    const newStatus: InvoiceStatus =
      confsReceived >= invoice.confirmationsRequired ? 'PAID' : 'CONFIRMING';
    await this.repo.updateStatus(invoiceId, newStatus);
    return ok({ status: newStatus });
  }
}
