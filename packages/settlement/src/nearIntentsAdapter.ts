import { type Result, err, ok } from '@elazull/shared';
import { z } from 'zod';
import {
  type DepositInfo,
  type Quote,
  type QuoteRequest,
  type SettlementAdapter,
  type SettlementError,
  type SwapStatus,
} from './types.js';

/**
 * NearIntentsAdapter — 1Click API (https://1click.chaindefuser.com).
 * Endpoints evidenced in the zkool2 source (rust/src/near_intents.rs):
 *   POST /v0/quote, GET /v0/status, POST /v0/deposit/submit, GET /v0/tokens
 */

const quoteResponseSchema = z.object({
  quote: z.object({
    depositAddress: z.string().nullable().optional(),
    depositMemo: z.string().nullable().optional(),
    amountIn: z.string(),
    amountOut: z.string(),
    minAmountOut: z.string().nullable().optional(),
    deadline: z.string().nullable().optional(),
    timeEstimate: z.number().nullable().optional(),
  }),
});

const statusResponseSchema = z.object({
  status: z.string(),
  swapDetails: z
    .object({
      destinationChainTxHashes: z
        .array(z.object({ hash: z.string() }))
        .optional()
        .default([]),
    })
    .optional(),
});

const PHASES: Record<string, 'PENDING' | 'PROCESSING' | 'SUCCESS' | 'REFUNDED' | 'FAILED'> = {
  PENDING_DEPOSIT: 'PENDING',
  KNOWN_DEPOSIT_TX: 'PENDING',
  INCOMPLETE_DEPOSIT: 'PENDING',
  PROCESSING: 'PROCESSING',
  SUCCESS: 'SUCCESS',
  REFUNDED: 'REFUNDED',
  FAILED: 'FAILED',
};

export class NearIntentsAdapter implements SettlementAdapter {
  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string | undefined,
    private readonly dryRun: boolean = false,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {
    if (this.apiKey === '') throw new Error('API key must be undefined or non-empty');
  }

  private async call(
    method: 'GET' | 'POST',
    url: string,
    body?: string,
  ): Promise<Result<string, SettlementError>> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (this.apiKey !== undefined && this.apiKey !== '') {
      headers['X-API-Key'] = this.apiKey;
    }
    try {
      const init: RequestInit = { method, headers };
      if (body !== undefined) {
        init.body = body;
      }
      const res = await this.fetchImpl(url, init);
      const text = await res.text();
      if (!res.ok) {
        return err({ code: 'HTTP', status: res.status, detail: text.slice(0, 500) });
      }
      return ok(text);
    } catch (cause) {
      return err({ code: 'HTTP', status: 0, detail: String(cause) });
    }
  }

  async quote(req: QuoteRequest): Promise<Result<Quote, SettlementError>> {
    const payload = {
      ...req,
      dry: this.dryRun,
      swapType: 'EXACT_INPUT',
      depositType: 'ORIGIN_CHAIN',
      recipientType: 'DESTINATION_CHAIN',
      refundType: 'ORIGIN_CHAIN',
      depositMode: 'SIMPLE',
    };
    const res = await this.call('POST', `${this.baseUrl}/v0/quote`, JSON.stringify(payload));
    if (!res.ok) return res;
    const parsed = quoteResponseSchema.safeParse(JSON.parse(res.value));
    if (!parsed.success) {
      return err({ code: 'INVALID_RESPONSE', detail: parsed.error.message });
    }
    const q = parsed.data.quote;
    return ok({
      depositAddress: q.depositAddress ?? null,
      depositMemo: q.depositMemo ?? null,
      amountIn: q.amountIn,
      amountOut: q.amountOut,
      minAmountOut: q.minAmountOut ?? null,
      deadline: q.deadline ?? null,
      timeEstimateSeconds: q.timeEstimate ?? null,
    });
  }

  createDeposit(quote: Quote): Promise<Result<DepositInfo, SettlementError>> {
    // A dry=false quote is what creates the deposit address (1Click contract).
    if (quote.depositAddress === null) {
      return Promise.resolve(
        err({ code: 'INVALID_REQUEST', detail: 'quote has no deposit address (dry quote?)' }),
      );
    }
    return Promise.resolve(
      ok({
        depositAddress: quote.depositAddress,
        depositMemo: quote.depositMemo,
        rawResponse: JSON.stringify(quote),
      }),
    );
  }

  async getStatus(deposit: DepositInfo): Promise<Result<SwapStatus, SettlementError>> {
    const url = new URL(`${this.baseUrl}/v0/status`);
    url.searchParams.set('depositAddress', deposit.depositAddress);
    if (deposit.depositMemo !== null) {
      url.searchParams.set('depositMemo', deposit.depositMemo);
    }
    const res = await this.call('GET', url.toString());
    if (!res.ok) return res;
    const parsed = statusResponseSchema.safeParse(JSON.parse(res.value));
    if (!parsed.success) {
      return err({ code: 'INVALID_RESPONSE', detail: parsed.error.message });
    }
    const phase = PHASES[parsed.data.status] ?? 'UNKNOWN';
    return ok({
      phase,
      destinationTxHashes: (parsed.data.swapDetails?.destinationChainTxHashes ?? []).map(
        (h) => h.hash,
      ),
      rawResponse: res.value,
    });
  }

  async notifyDeposit(
    deposit: DepositInfo,
    txHash: string,
  ): Promise<Result<void, SettlementError>> {
    const res = await this.call(
      'POST',
      `${this.baseUrl}/v0/deposit/submit`,
      JSON.stringify({ depositAddress: deposit.depositAddress, txHash }),
    );
    return res.ok ? ok(undefined) : res;
  }
}
