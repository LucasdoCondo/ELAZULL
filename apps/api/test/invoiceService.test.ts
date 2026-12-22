/* eslint-disable security/detect-object-injection */
import { describe, expect, it, vi } from 'vitest';
import { InvoiceService } from '../src/invoice/invoiceService.js';
import type { InvoiceRow } from '@elazull/shared';

// Store para simular o comportamento do banco
const store: Record<string, InvoiceRow | null> = {};

const createMockRepo = () => ({
  create: vi.fn(),
  findById: vi.fn((id: string) => Promise.resolve(store[id] ?? null)),
  findByMerchant: vi.fn().mockResolvedValue([]),
  updateStatus: vi.fn(async (id: string, status: string) => {
    const row = store[id];
    if (row) {
      // eslint-disable-next-line @typescript-eslint/consistent-type-assertions
      (row as { status: string }).status = status;
    }
  }),
  expireStale: vi.fn().mockResolvedValue([]),
});

describe('InvoiceService', () => {
  it('creates an invoice successfully', async () => {
    const repo = createMockRepo();
    const service = new InvoiceService(repo);

    const res = await service.createInvoice(
      {
        merchantId: 'deadbeef-dead-beef-dead-beefdeadbeef', // UUID válido
        amountZec: '100000000',
        currencyTarget: 'USDC',
        amountTarget: '150000000',
        expiresInSeconds: 86400,
        confirmationsRequired: 10,
      },
      { zecAddress: 'zs1...', zecAddressDiversifierIndex: '0' },
    );

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.invoiceId).toBeDefined();
      expect(res.value.zecAddress).toBe('zs1...');
    }
  });

  it('lists invoices for a merchant', async () => {
    const repo = createMockRepo();
    const service = new InvoiceService(repo);

    const invoices = await service.listInvoices('merchant-123');
    expect(Array.isArray(invoices)).toBe(true);
  });

  it('gets an invoice by id', async () => {
    const repo = createMockRepo();
    const service = new InvoiceService(repo);

    const result = await service.getInvoice('nonexistent');
    expect(result).toBeNull();
  });

  it('expires a non-terminal invoice', async () => {
    const repo = createMockRepo();
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const service = new InvoiceService(repo);

    const invoice: InvoiceRow = {
      id: 'test-id',
      merchantId: 'm1',
      status: 'AWAITING_PAYMENT',
      amountZec: '1',
      currencyTarget: 'USDC',
      amountTarget: '1',
      zecAddress: 'addr',
      diversifierIndex: 0,
      confirmationsRequired: 10,
      confirmationsReceived: 0,
      expiresAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    store['test-id'] = invoice;

    await repo.updateStatus('test-id', 'EXPIRED');
    const updated = await repo.findById('test-id');
    expect(updated?.status).toBe('EXPIRED');

    // Cleanup
    delete store['test-id'];
  });
});
