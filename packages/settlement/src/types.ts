import { type Result } from '@elazull/shared';

/**
 * SettlementAdapter — ADR-003. The only place that knows the provider API.
 * Amounts are integer strings in base units (1Click contract).
 */
export type AssetId = string; // e.g. 'nep141:zec.omft.near'

export interface QuoteRequest {
  originAsset: AssetId;
  destinationAsset: AssetId;
  /** Base units, exact input. */
  amount: string;
  /** Basis points, 0..10000. */
  slippageToleranceBps: number;
  /** Destination recipient on BSC. */
  recipient: string;
  /** ZEC refund address. */
  refundTo: string;
  /** RFC 3339. */
  deadline: string;
}

export interface Quote {
  depositAddress: string | null;
  depositMemo: string | null;
  amountIn: string;
  amountOut: string;
  minAmountOut: string | null;
  deadline: string | null;
  timeEstimateSeconds: number | null;
}

export interface DepositInfo {
  depositAddress: string;
  depositMemo: string | null;
  /** Complete provider snapshot, persisted for audit. */
  rawResponse: string;
}

export type SwapPhase = 'PENDING' | 'PROCESSING' | 'SUCCESS' | 'REFUNDED' | 'FAILED' | 'UNKNOWN';

export interface SwapStatus {
  phase: SwapPhase;
  destinationTxHashes: string[];
  rawResponse: string;
}

export type SettlementError =
  | { code: 'HTTP'; status: number; detail: string }
  | { code: 'INVALID_RESPONSE'; detail: string }
  | { code: 'INVALID_REQUEST'; detail: string };

export interface SettlementAdapter {
  quote(req: QuoteRequest): Promise<Result<Quote, SettlementError>>;
  createDeposit(quote: Quote): Promise<Result<DepositInfo, SettlementError>>;
  getStatus(deposit: DepositInfo): Promise<Result<SwapStatus, SettlementError>>;
  notifyDeposit(deposit: DepositInfo, txHash: string): Promise<Result<void, SettlementError>>;
}

export const ZEC_ASSET: AssetId = 'nep141:zec.omft.near';

/** Fetch-like function abstracted for testability. Accepts unused params. */
export type FetchLike = (...args: [url: string, init?: RequestInit]) => Promise<Response>;
