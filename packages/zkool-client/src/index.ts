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
  constructor(
    private readonly httpUrl: string,
    private readonly wsUrl: string,
    private readonly authToken?: () => string | undefined,
  ) {}

  private authHeaders(): Record<string, string> {
    const token = this.authToken?.();
    return token === undefined ? {} : { authorization: `Bearer ${token}` };
  }

  private client(): GraphQLClient {
    return new GraphQLClient(this.httpUrl);
  }

  /** Health check: a cheap unauthenticated query proves the server is alive. */
  async ping(): Promise<Result<void, WalletError>> {
    try {
      await this.client().request<{ apiVersion: string }>('{ apiVersion }', {}, this.authHeaders());
      return ok(undefined);
    } catch (cause) {
      return err({ code: 'UNREACHABLE', detail: String(cause) });
    }
  }

  /** Derive the next receiving address for the account (mutation newAddresses). */
  async newReceivingAddress(accountId: number): Promise<Result<ReceivingAddress, WalletError>> {
    try {
      const res = await this.client().request<{ newAddresses: Record<string, unknown> }>(
        `mutation ($idAccount: Int!) { newAddresses(idAccount: $idAccount) { ua orchard sapling diversifierIndex } }`,
        { idAccount: accountId },
        this.authHeaders(),
      );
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
    return {
      async *[Symbol.asyncIterator]() {
        for await (const payload of ws.iterate({ query, variables: { idAccount: accountId } })) {
          const envelope = wsEnvelopeSchema.safeParse(payload);
          if (!envelope.success) continue;
          const mapped = mapZkoolEvent(envelope.data.data?.events);
          if (mapped === undefined) continue;
          const parsed = walletEventSchema.safeParse(mapped);
          if (!parsed.success) {
            throw new Error(`invalid event payload: ${parsed.error.message}`);
          }
          yield parsed.data;
        }
      },
    };
  }
}

const wsEnvelopeSchema = z.object({
  data: z.object({ events: z.unknown() }).optional(),
});

const zkoolEventSchema = z.object({
  type: z.string(),
  height: z.number().optional(),
  txid: z.string().optional(),
  notes: z.array(z.unknown()).optional(),
});

/** Map the zkool Event shape (type: BLOCK|TX|DKG) to our discriminated union. */
function mapZkoolEvent(raw: unknown): WalletEvent | undefined {
  const parsed = zkoolEventSchema.safeParse(raw);
  if (!parsed.success) return undefined;
  const { type, txid, height, notes } = parsed.data;
  if (type === 'TX') {
    const noteList = (notes ?? []).flatMap((n) => {
      const p = unconfirmedNoteSchema.safeParse(n);
      return p.success ? [p.data] : [];
    });
    return { kind: 'tx', txid: txid ?? '', notes: noteList };
  }
  if (type === 'BLOCK' && height !== undefined) {
    return { kind: 'block', height };
  }
  return undefined;
}
