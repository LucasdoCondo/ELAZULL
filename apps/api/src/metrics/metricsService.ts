import { type Result, err, ok } from '@elazull/shared';

type MetricsData = {
  invoicesCreated: number;
  invoicesPaid: number;
  invoicesExpired: number;
  invoicesFailed: number;
  averageConfirmationTimeMs: number;
  totalVolumeZec: string;
  activeSwaps: number;
};

type MetricsRepo = {
  recordInvoiceCreated: () => Promise<void>;
  recordInvoicePaid: (amount: string, confirmations: number) => Promise<void>;
  recordInvoiceExpired: () => Promise<void>;
  recordInvoiceFailed: () => Promise<void>;
  getMetrics: () => Promise<MetricsData>;
};

/** Service de métricas — coleta e exportação de métricas */
export class MetricsService {
  constructor(private readonly repo: MetricsRepo) {}

  async recordInvoiceCreated(): Promise<Result<void, string>> {
    await this.repo.recordInvoiceCreated();
    return ok(undefined);
  }

  async recordInvoicePaid(amount: string, confirmations: number): Promise<Result<void, string>> {
    await this.repo.recordInvoicePaid(amount, confirmations);
    return ok(undefined);
  }

  async recordInvoiceExpired(): Promise<Result<void, string>> {
    await this.repo.recordInvoiceExpired();
    return ok(undefined);
  }

  async recordInvoiceFailed(): Promise<Result<void, string>> {
    await this.repo.recordInvoiceFailed();
    return ok(undefined);
  }

  async getMetrics(): Promise<Result<MetricsData, string>> {
    try {
      const data = await this.repo.getMetrics();
      return ok(data);
    } catch (e) {
      return err(String(e));
    }
  }
}
