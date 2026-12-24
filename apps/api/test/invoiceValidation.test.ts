import { describe, expect, it, vi } from 'vitest';
import { InvoiceService } from '../src/invoice/invoiceService.js';
import type { InvoiceRow } from '@elazull/shared';

// Mock mínimo do repositório
const createMockRepo = (invoice: InvoiceRow | null) => ({
  create: vi.fn().mockResolvedValue(undefined),
  findById: vi.fn().mockResolvedValue(invoice),
  findByIdAndMerchant: vi.fn().mockResolvedValue(invoice),
  findByMerchant: vi.fn().mockResolvedValue([]),
  updateStatus: vi.fn().mockResolvedValue(undefined),
  expireStale: vi.fn().mockResolvedValue([]),
});

describe('InvoiceService - validatePayment (BN-002)', () => {
  const repo = createMockRepo(null);
  const service = new InvoiceService(repo as never);

  // Testamos validatePayment indiretamente via handlePaymentDetected
  it('aceita valor exato', async () => {
    const invoice: InvoiceRow = {
      id: 'inv-1',
      merchantId: 'merch-1',
      status: 'AWAITING_PAYMENT',
      amountZec: '1.5',
      currencyTarget: 'USDC',
      amountTarget: '50.0',
      zecAddress: 't1abc',
      diversifierIndex: null,
      confirmationsRequired: 10,
      confirmationsReceived: 0,
      expiresAt: new Date(Date.now() + 86400000),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    repo.findById.mockResolvedValueOnce(invoice);

    const res = await service.handlePaymentDetected('inv-1', '1.5');
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.value.status).toBe('CONFIRMING');
  });

  it('rejeita pagamento insuficiente', async () => {
    const invoice: InvoiceRow = {
      id: 'inv-2',
      merchantId: 'merch-1',
      status: 'AWAITING_PAYMENT',
      amountZec: '1.5',
      currencyTarget: 'USDC',
      amountTarget: '50.0',
      zecAddress: 't1abc',
      diversifierIndex: null,
      confirmationsRequired: 10,
      confirmationsReceived: 0,
      expiresAt: new Date(Date.now() + 86400000),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    repo.findById.mockResolvedValueOnce(invoice);

    const res = await service.handlePaymentDetected('inv-2', '0.5');
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.value.status).toBe('UNDERPAID');
  });

  it('rejeita pagamento excessivo', async () => {
    const invoice: InvoiceRow = {
      id: 'inv-3',
      merchantId: 'merch-1',
      status: 'AWAITING_PAYMENT',
      amountZec: '1.5',
      currencyTarget: 'USDC',
      amountTarget: '50.0',
      zecAddress: 't1abc',
      diversifierIndex: null,
      confirmationsRequired: 10,
      confirmationsReceived: 0,
      expiresAt: new Date(Date.now() + 86400000),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    repo.findById.mockResolvedValueOnce(invoice);

    const res = await service.handlePaymentDetected('inv-3', '5.0');
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.value.status).toBe('OVERPAID');
  });

  it('não permite expirar status terminal', async () => {
    const invoice: InvoiceRow = {
      id: 'inv-4',
      merchantId: 'merch-1',
      status: 'SETTLED',
      amountZec: '1.5',
      currencyTarget: 'USDC',
      amountTarget: '50.0',
      zecAddress: 't1abc',
      diversifierIndex: null,
      confirmationsRequired: 10,
      confirmationsReceived: 0,
      expiresAt: new Date(Date.now() + 86400000),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    repo.findById.mockResolvedValueOnce(invoice);

    const res = await service.expireInvoice('inv-4');
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toBe('Cannot expire terminal state');
  });
});

describe('InvoiceService - máquina de estados', () => {
  const repo = createMockRepo(null);
  const service = new InvoiceService(repo as never);

  it('transição CONFIRMING → PAID com confirmações suficientes', async () => {
    const invoice: InvoiceRow = {
      id: 'inv-5',
      merchantId: 'merch-1',
      status: 'CONFIRMING',
      amountZec: '1.5',
      currencyTarget: 'USDC',
      amountTarget: '50.0',
      zecAddress: 't1abc',
      diversifierIndex: null,
      confirmationsRequired: 10,
      confirmationsReceived: 0,
      expiresAt: new Date(Date.now() + 86400000),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    repo.findById.mockResolvedValueOnce(invoice);

    const res = await service.handleConfirmation('inv-5', 10);
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.value.status).toBe('PAID');
  });

  it('permanece CONFIRMING com confirmações insuficientes', async () => {
    const invoice: InvoiceRow = {
      id: 'inv-6',
      merchantId: 'merch-1',
      status: 'CONFIRMING',
      amountZec: '1.5',
      currencyTarget: 'USDC',
      amountTarget: '50.0',
      zecAddress: 't1abc',
      diversifierIndex: null,
      confirmationsRequired: 10,
      confirmationsReceived: 0,
      expiresAt: new Date(Date.now() + 86400000),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    repo.findById.mockResolvedValueOnce(invoice);

    const res = await service.handleConfirmation('inv-6', 5);
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.value.status).toBe('CONFIRMING');
  });

  it('rejeita estado inválido para confirmação', async () => {
    const invoice: InvoiceRow = {
      id: 'inv-7',
      merchantId: 'merch-1',
      status: 'AWAITING_PAYMENT',
      amountZec: '1.5',
      currencyTarget: 'USDC',
      amountTarget: '50.0',
      zecAddress: 't1abc',
      diversifierIndex: null,
      confirmationsRequired: 10,
      confirmationsReceived: 0,
      expiresAt: new Date(Date.now() + 86400000),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    repo.findById.mockResolvedValueOnce(invoice);

    const res = await service.handleConfirmation('inv-7', 10);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toBe('Invalid state - must be CONFIRMING');
  });
});
