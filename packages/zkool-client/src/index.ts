import { GraphQLClient } from 'graphql-request';
import { createClient, type Client as WsClient } from 'graphql-ws';
import { z } from 'zod';
import { type Result, err, ok } from '@elazull/shared';

/**
 * WalletPort implementation backed by zkool_graphql (Rust / Juniper + Warp).
 * Evidence for every operation: docs/fase0 spike of hhanh00/zkool2.
 * - POST /graphql        queries + mutations
 * - WS  /subscriptions   events(idAccount) stream
 */

const unconfirmedNoteSchema = z.object({
  pool: z.number(),
  scope: z.number(),
  value: z.string(),
  diversifier: z.string(),
  address: z.string().nullable(),
  memo: z.string().nullable(),
});

const walletEventSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('tx'),
    txid: z.string(),
    notes: z.array(unconfirmedNoteSchema),
  }),
  z.object({ kind: z.literal('block'), height: z.number() }),
]);

export type WalletEvent = z.infer<typeof walletEventSchema>;

export type WalletError =
  | { code: 'UNREACHABLE'; detail: string }
  | { code: 'INVALID_RESPONSE'; detail: string }
  | { code: 'UNAUTHORIZED'; detail: string };

export interface ReceivingAddress {
  ua: string | null;
  orchard: string | null;
  sapling: string | null;
  diversifierIndex: string;
}

export class ZkoolClient {
  private readonly http: GraphQLClient;

  constructor(
    private readonly httpUrl: string,
    private readonly wsUrl: string,
    private readonly authToken?: () => string | undefined,
  ) {
    this.http = new GraphQLClient(httpUrl, {
      headers: () => {
        const token = this.authToken?.();
        return token === undefined ? {} : { authorization: `Bearer ${token}` };
      },
    });
  }

  /** Health check: a cheap unauthenticated query proves the server is alive. */
  async ping(): Promise<Result<void, WalletError>> {
    try {
      await this.http.request<{ apiVersion: string }>({ query: '{ apiVersion }' });
      return ok(undefined);
    } catch (cause) {
      return err({ code: 'UNREACHABLE', detail: String(cause) });
    }
  }

  /** Derive the next receiving address for the account (mutation newAddresses). */
  async newReceivingAddress(accountId: number): Promise<Result<ReceivingAddress, WalletError>> {
    try {
      const res = await this.http.request<{ newAddresses: Record<string, unknown> }>({
        document: `mutation ($idAccount: Int!) { newAddresses(idAccount: $idAccount) { ua orchard sapling diversifierIndex } }`,
        variables: { idAccount: accountId },
      });
      const parsed = z
        .object({
          ua: z.string().nullable(),
          orchard: z.string().nullable(),
          sapling: z.string().nullable(),
          diversifierIndex: z.string(),
        })
        .safeParse(res.newAddresses);
      if (!parsed.success) {
        return err({ code: 'INVALID_RESPONSE', detail: parsed.error.message });
      }
      return ok(parsed.data);
    } catch (cause) {
      return err({ code: 'UNREACHABLE', detail: String(cause) });
    }
  }

  /** Subscribe to events(idAccount); the iterator validates every payload with Zod. */
  streamAccountEvents(accountId: number): AsyncIterable<WalletEvent> {
    const ws: WsClient = createClient({
      url: this.wsUrl,
      connectionParams: () => {
        const token = this.authToken?.();
        return token === undefined ? {} : { authToken: token };
      },
      shouldRetry: () => true,
    });
    const query = `subscription ($idAccount: Int!) { events(idAccount: $idAccount) { type height txid value notes { value address memo } } }`;
    const self = this;
    return {
      async *[Symbol.asyncIterator]() {
        for await (const payload of ws.iterate({ query, variables: { idAccount: accountId } })) {
          const raw = (payload as { data?: { events?: unknown } }).data?.events;
          const mapped = mapZkoolEvent(raw);
          if (mapped === undefined) continue;
          const parsed = walletEventSchema.safeParse(mapped);
          if (!parsed.success) {
            throw new Error(`invalid event payload: ${parsed.error.message}`);
          }
          yield parsed.data;
        }
        void self; // keep reference alive alongside the socket
      },
    };
  }
}

/** Map the zkool Event shape (type: BLOCK|TX|DKG) to our discriminated union. */
function mapZkoolEvent(raw: unknown): { kind: 'tx' | 'block'; [k: string]: unknown } | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const r = raw as { type?: string; txid?: string; height?: number; notes?: unknown };
  if (r.type === 'TX') {
    return { kind: 'tx', txid: String(r.txid ?? ''), notes: (r.notes as unknown[]) ?? [] };
  }
  if (r.type === 'BLOCK') {
    return { kind: 'block', height: Number(r.height ?? -1) };
  }
  return undefined;
}
