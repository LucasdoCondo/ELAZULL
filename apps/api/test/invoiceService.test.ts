/* eslint-disable security/detect-object-injection */
import { describe, expect, it, vi } from 'vitest';
import { InvoiceService } from '../src/invoice/invoiceService.js';
import type { InvoiceRow } from '@elazull/shared';

// Store para simular o comportamento do banco
const store: Record<string, InvoiceRow | null> = {};

const createMockRepo = () => ({
  create: vi.fn(),
  findById: vi.fn((id: string) => Promise.resolve(store[id] ?? null)),
  findByIdAndMerchant: vi.fn((_id: string, _merchantId: string) => {
    void _id;
    void _merchantId;
    return Promise.resolve(null);
  }),
  findByMerchant: vi.fn().mockResolvedValue([]),
  updateStatus: vi.fn(async (_id: string, _status: string) => {
    void _id;
    void _status;
  }),
  expireStale: vi.fn().mockResolvedValue([]),
});

describe('InvoiceService', () => {
  it('creates an invoice successfully', async () => {
    const repo = createMockRepo();
    const service = new InvoiceService(repo as never);

    const res = await service.createInvoice(
      {
        merchantId: 'deadbeef-dead-beef-dead-beefdeadbeef',
        amountZec: '1.5',
        currencyTarget: 'USDC',
        amountTarget: '50.0',
        expiresInSeconds: 86400,
        confirmationsRequired: 10,
      },
      { zecAddress: 't1abc123', zecAddressDiversifierIndex: '0' },
    );

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.invoiceId).toBeDefined();
      expect(res.value.zecAddress).toBe('t1abc123');
    }
  });

  it('returns null for nonexistent invoice', async () => {
    const repo = createMockRepo();
    const service = new InvoiceService(repo as never);
    void service;

    const result = await service.getInvoice('nonexistent');
    expect(result).toBeNull();
  });

  it('expires a non-terminal invoice', async () => {
    const repo = createMockRepo();
    const service = new InvoiceService(repo as never);
    void service;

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

    const res = await service.expireInvoice('test-id');
    expect(res.ok).toBe(true);
  });
});
