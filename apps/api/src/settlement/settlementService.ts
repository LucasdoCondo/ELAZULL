import crypto from 'crypto';
import { type Result, err, ok } from '@elazull/shared';
import { NearIntentsAdapter, type SettlementError, type QuoteRequest } from '@elazull/settlement';
import type { Quote, DepositInfo } from '@elazull/settlement';

export type SettlementConfig = {
  baseUrl: string;
  apiKey?: string;
  dryRun?: boolean;
};

export type SettlementRepo = {
  getPendingSwaps: () => Promise<PendingSwap[]>;
  updateSwap: (id: string, data: Partial<PendingSwap>) => Promise<void>;
};

export type PendingSwap = {
  id: string;
  invoiceId: string;
  amountZec: string;
  depositAddress: string;
  depositMemo?: string;
  status: 'PENDING' | 'DEPOSITED' | 'CONFIRMING' | 'SETTLED' | 'FAILED';
  destinationAmount: string;
  txHash?: string;
};

type SettlementResult = {
  swapId: string;
  depositAddress: string;
  depositMemo?: string;
  estimatedTimeSeconds: number;
};

type SettlementStatusResult = {
  status: string;
  txHash?: string;
};

function settlementErrorToString(e: SettlementError): string {
  return e.detail || e.code || 'Unknown settlement error';
}

// Helper para criar swap sem TypeScript complaints sobre exactOptionalPropertyTypes
function createPendingSwap(data: {
  id: string;
  invoiceId: string;
  amountZec: string;
  depositAddress: string;
  depositMemo: string | null | undefined;
  destinationAmount: string;
}): PendingSwap {
  // Cast explícito para contornar exactOptionalPropertyTypes
  return {
    id: data.id,
    invoiceId: data.invoiceId,
    amountZec: data.amountZec,
    depositAddress: data.depositAddress,
    depositMemo: data.depositMemo ?? undefined,
    status: 'PENDING',
    destinationAmount: data.destinationAmount,
  } as unknown as PendingSwap;
}

// Helper para SettlementResult
function createSettlementResult(data: {
  id: string;
  depositAddress: string;
  depositMemo: string | null | undefined;
  estimatedTimeSeconds: number;
}): SettlementResult {
  return {
    swapId: data.id,
    depositAddress: data.depositAddress,
    depositMemo: data.depositMemo ?? undefined,
    estimatedTimeSeconds: data.estimatedTimeSeconds,
  } as unknown as SettlementResult;
}

// Helper para StatusResult
function createStatusResult(data: { phase: string; txHashes: string[] }): SettlementStatusResult {
  return {
    status: data.phase,
    txHash: data.txHashes[0],
  } as unknown as SettlementStatusResult;
}

/** Service de settlement — integração com Near Intents/1Click */
export class SettlementService {
  private adapter: NearIntentsAdapter;

  constructor(
    cfg: SettlementConfig,
    private readonly repo: SettlementRepo,
  ) {
    this.adapter = new NearIntentsAdapter(
      cfg.baseUrl,
      cfg.apiKey || undefined,
      cfg.dryRun ?? false, // default: não dry-run em produção
    );
  }

  async quote(
    amountZec: string,
    destinationToken = 'USDC',
  ): Promise<Result<Quote, SettlementError>> {
    // 1. Cotar a troca via 1Click
    const req: QuoteRequest = {
      originAsset: 'nep141:zec.omft.near',
      destinationAsset: destinationToken,
      amount: amountZec,
      slippageToleranceBps: 100,
      recipient: '0x0000000000000000000000000000000000000000', // será preenchido com endereço real do merchant
      refundTo: 'placeholder-refund',
      deadline: new Date(Date.now() + 86400000).toISOString(),
    };

    const quote = await this.adapter.quote(req);
    return quote;
  }

  async initiateSwap(
    invoiceId: string,
    amountZec: string,
    destinationToken = 'USDC',
  ): Promise<Result<SettlementResult, string>> {
    // 1. Obter quote
    const quoteRes = await this.quote(amountZec, destinationToken);
    if (!quoteRes.ok) return err(settlementErrorToString(quoteRes.error));

    const quote = quoteRes.value;

    // 2. Criar deposit (usar endereço do quote)
    const depositRes = await this.adapter.createDeposit(quote);
    if (!depositRes.ok) return err(settlementErrorToString(depositRes.error));

    const deposit = depositRes.value;

    // 3. Persistir swap pendente
    const swap = createPendingSwap({
      id: crypto.randomUUID(),
      invoiceId,
      amountZec,
      depositAddress: deposit.depositAddress ?? '',
      depositMemo: deposit.depositMemo ?? undefined,
      destinationAmount: quote.amountOut,
    });

    await this.repo.updateSwap(swap.id, swap);

    return ok(
      createSettlementResult({
        id: swap.id,
        depositAddress: swap.depositAddress,
        depositMemo: swap.depositMemo,
        estimatedTimeSeconds: quote.timeEstimateSeconds ?? 600,
      }),
    );
  }

  async checkStatus(swapId: string): Promise<Result<SettlementStatusResult, string>> {
    // Buscar swap pendente
    const swaps = await this.repo.getPendingSwaps();
    const swap = swaps.find((s) => s.id === swapId);

    if (!swap) return err('Swap not found');

    // Consultar status via adapter
    const depositInfo: DepositInfo = {
      depositAddress: swap.depositAddress,
      depositMemo: swap.depositMemo ?? null,
      rawResponse: '',
    };

    const statusRes = await this.adapter.getStatus(depositInfo);

    if (!statusRes.ok) return err(settlementErrorToString(statusRes.error));

    await this.repo.updateSwap(swapId, {
      status: mapNearStatus(statusRes.value.phase),
    });

    return ok(
      createStatusResult({
        phase: statusRes.value.phase,
        txHashes: statusRes.value.destinationTxHashes,
      }),
    );
  }

  async notifyDeposit(swapId: string, txHash: string): Promise<Result<void, string>> {
    const swap = await this.repo.getPendingSwaps().then((s) => s.find((w) => w.id === swapId));
    if (!swap) return err('Swap not found');

    const depositInfo: DepositInfo = {
      depositAddress: swap.depositAddress,
      depositMemo: swap.depositMemo ?? null,
      rawResponse: '',
    };

    const res = await this.adapter.notifyDeposit(depositInfo, txHash);

    if (!res.ok) return err(settlementErrorToString(res.error));
    return ok(undefined);
  }
}

function mapNearStatus(
  phase: string,
): 'PENDING' | 'DEPOSITED' | 'CONFIRMING' | 'SETTLED' | 'FAILED' {
  if (phase === 'SUCCESS') return 'SETTLED';
  if (phase === 'FAILED') return 'FAILED';
  if (phase === 'PROCESSING') return 'CONFIRMING';
  if (phase === 'REFUNDED') return 'FAILED';
  return 'PENDING';
}
