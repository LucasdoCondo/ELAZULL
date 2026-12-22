/* eslint-disable @typescript-eslint/consistent-type-assertions */
import { z } from 'zod';
import { type Result, err, ok } from '@elazull/shared';

// Payload de webhook do provedor (ZKOOL_INVOICE_WEBHOOK_PAYLOAD)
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

/** Service de webhook — processa eventos de pagamento e notifica insumos */
export class WebhookService {
  constructor(private readonly repo: WebhookRepo) {}

  async handleWebhook(payload: unknown, signature: string): Promise<Result<void, string>> {
    // 2. Verificar assinatura HMAC (implementação parcial - requer chave pública)
    // TODO: Implementar verificação real com HMAC-SHA256
    void signature;
    // 1. Validar payload
    const parsed = webhookPayloadSchema.safeParse(payload);
    if (!parsed.success) return err('Invalid webhook payload');

    // 2. Verificar assinatura HMAC (implementação parcial - requer chave pública)
    // TODO: Implementar verificação real com HMAC-SHA256

    // 3. Mapear para nosso modelo interno
    const event: WebhookEvent = {
      eventId: parsed.data.eventId,
      invoiceId: parsed.data.invoiceId,
      type: parsed.data.eventType,
      amountReceived: parsed.data.amountReceived,
      txid: parsed.data.txid,
      timestamp: new Date(parsed.data.timestamp),
      chain: parsed.data.chain,
    };

    // 4. Persistir evento
    await this.repo.store(event);

    return ok(undefined);
  }

  async deliverUndelivered(): Promise<{ count: number }> {
    const events = await this.repo.findUndelivered(100);
    let delivered = 0;

    for (const event of events) {
      // TODO: Enviar via webhook aos merchants assinados
      // await this.sendWebhook(event);
      await this.repo.markDelivered(event.eventId);
      delivered++;
    }

    return { count: delivered };
  }
}
