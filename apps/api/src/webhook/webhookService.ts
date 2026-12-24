import crypto from 'crypto';
import { z } from 'zod';
import { type Result, err, ok } from '@elazull/shared';

const webhookPayloadSchema = z.object({
  eventId: z.string().uuid(),
  invoiceId: z.string().uuid(),
  eventType: z.enum([
    'INVOICE_CREATED',
    'PAYMENT_DETECTED',
    'CONFIRMED',
    'SETTLED',
    'FAILED',
    'EXPIRED',
  ]),
  amountReceived: z.string(),
  txid: z.string().optional(),
  timestamp: z.string().datetime(),
  chain: z.enum(['bitcoin', 'zcash']).optional(),
});

export type WebhookPayload = z.infer<typeof webhookPayloadSchema>;

export type WebhookEvent = {
  eventId: string;
  invoiceId: string;
  type: string;
  amountReceived: string;
  txid: string | undefined;
  timestamp: Date;
  chain: string | undefined;
};

type WebhookRepo = {
  store: (event: WebhookEvent) => Promise<void>;
  markDelivered: (eventId: string) => Promise<void>;
  findUndelivered: (limit: number) => Promise<WebhookEvent[]>;
};

const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET || '';
const ANTI_REPLAY_WINDOW_MS = 5 * 60 * 1000;

function verifyHmacSignature(payload: string, signature: string): boolean {
  if (!signature) return false;

  const [algorithm, hexSig] = signature.split('=');
  if (algorithm !== 'sha256' || !hexSig) return false;

  const expectedSig = crypto.createHmac('sha256', WEBHOOK_SECRET).update(payload).digest('hex');

  return crypto.timingSafeEqual(Buffer.from(hexSig), Buffer.from(expectedSig));
}

function verifyTimestamp(timestampMs: number): boolean {
  const now = Date.now();
  return Math.abs(now - timestampMs) <= ANTI_REPLAY_WINDOW_MS;
}

export class WebhookService {
  constructor(private readonly repo: WebhookRepo) {}

  async handleWebhook(
    rawPayload: string | Buffer,
    signature: string,
  ): Promise<Result<void, string>> {
    const payloadStr = typeof rawPayload === 'string' ? rawPayload : rawPayload.toString();

    if (!verifyHmacSignature(payloadStr, signature)) {
      return err('Invalid HMAC signature');
    }

    const parsed = webhookPayloadSchema.safeParse(JSON.parse(payloadStr));
    if (!parsed.success) return err('Invalid webhook payload');

    const timestampMs = new Date(parsed.data.timestamp).getTime();
    if (!verifyTimestamp(timestampMs)) {
      return err('Timestamp outside anti-replay window');
    }

    const event: WebhookEvent = {
      eventId: parsed.data.eventId,
      invoiceId: parsed.data.invoiceId,
      type: parsed.data.eventType,
      amountReceived: parsed.data.amountReceived,
      txid: parsed.data.txid,
      timestamp: new Date(parsed.data.timestamp),
      chain: parsed.data.chain,
    };

    await this.repo.store(event);

    return ok(undefined);
  }

  async deliverUndelivered(): Promise<{ count: number }> {
    const events = await this.repo.findUndelivered(100);
    let delivered = 0;

    for (const event of events) {
      try {
        void event;
        await this.repo.markDelivered(event.eventId);
        delivered++;
      } catch {
        // Não marca como entregue se falhar
      }
    }

    return { count: delivered };
  }
}
