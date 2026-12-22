/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access */
import { Pool } from 'pg';
import { type InvoiceRow, type InvoiceStatus } from '@elazull/shared';

type InvoiceRepoData = {
  id: string;
  merchantId: string;
  status: InvoiceStatus;
  amountZec: string;
  currencyTarget: string;
  amountTarget: string;
  confirmationsRequired: number;
  confirmationsReceived: number;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
  zecAddress: string | null;
  diversifierIndex: number | null;
};

type InvoiceRepo = {
  create(data: InvoiceRepoData): Promise<void>;
  findById(id: string): Promise<InvoiceRow | null>;
  findByMerchant(merchantId: string, limit: number, offset: number): Promise<InvoiceRow[]>;
  updateStatus(id: string, status: InvoiceStatus): Promise<void>;
  expireStale(): Promise<string[]>;
};

/** Repositório concreto PostgreSQL */
export class PostgresInvoiceRepository implements InvoiceRepo {
  constructor(private readonly pool: Pool) {}

  async create(data: InvoiceRepoData): Promise<void> {
    await this.pool.query(
      `INSERT INTO invoices (id, merchant_id, status, amount_zec, currency_target, amount_target, zec_address, diversifier_index, confirmations_required, expires_at, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [
        data.id,
        data.merchantId,
        data.status,
        data.amountZec,
        data.currencyTarget,
        data.amountTarget,
        data.zecAddress,
        data.diversifierIndex,
        data.confirmationsRequired,
        data.expiresAt,
        data.createdAt,
        data.updatedAt,
      ],
    );
  }

  async findById(id: string): Promise<InvoiceRow | null> {
    const res = await this.pool.query('SELECT * FROM invoices WHERE id = $1', [id]);
    if (res.rowCount === 0) return null;
    const r = res.rows[0];
    return {
      id: r.id,
      merchantId: r.merchant_id,
      status: r.status,
      amountZec: r.amount_zec,
      currencyTarget: r.currency_target,
      amountTarget: r.amount_target,
      zecAddress: r.zec_address,
      diversifierIndex: r.diversifier_index,
      confirmationsRequired: r.confirmations_required,
      confirmationsReceived: r.confirmations_received ?? 0,
      expiresAt: r.expires_at,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  }

  async findByMerchant(merchantId: string, limit = 20, offset = 0): Promise<InvoiceRow[]> {
    const res = await this.pool.query(
      'SELECT * FROM invoices WHERE merchant_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3',
      [merchantId, limit, offset],
    );
    return res.rows.map(
      (r): InvoiceRow => ({
        id: r.id,
        merchantId: r.merchant_id,
        status: r.status,
        amountZec: r.amount_zec,
        currencyTarget: r.currency_target,
        amountTarget: r.amount_target,
        zecAddress: r.zec_address,
        diversifierIndex: r.diversifier_index,
        confirmationsRequired: r.confirmations_required,
        confirmationsReceived: r.confirmations_received ?? 0,
        expiresAt: r.expires_at,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }),
    );
  }

  async updateStatus(id: string, status: InvoiceStatus): Promise<void> {
    await this.pool.query('UPDATE invoices SET status = $1, updated_at = now() WHERE id = $2', [
      status,
      id,
    ]);
  }

  async expireStale(): Promise<string[]> {
    const res = await this.pool.query(
      `UPDATE invoices SET status = 'EXPIRED', updated_at = now()
       WHERE expires_at < now() AND status IN ('CREATED','AWAITING_PAYMENT')
       RETURNING id`,
    );
    return res.rows.map((r: { id: string }) => r.id);
  }
}
