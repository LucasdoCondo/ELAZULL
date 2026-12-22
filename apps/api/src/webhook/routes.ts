/* eslint-disable @typescript-eslint/consistent-type-assertions, @typescript-eslint/no-unnecessary-type-assertion, @typescript-eslint/no-empty-object-type, @typescript-eslint/no-unused-vars, @typescript-eslint/require-await */
import { z } from 'zod';
import type { FastifyPluginAsync, FastifyRequest, FastifyReply, FastifyInstance } from 'fastify';

type ElazullConfig = {
  databaseUrl: string;
  zkoolGraphqlUrl: string;
  zkoolWsUrl: string;
  zkoolAllowUnauthenticated: 'true' | 'false';
};

// Extended FastifyInstance com nosso config
interface AppInstance extends Omit<FastifyInstance, 'config'> {
  config: ElazullConfig;
}

// Input schema
const webhookBodySchema = z.object({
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

type WebhookBody = z.infer<typeof webhookBodySchema>;

// Plugin definition que recebe config injetado
const webhookRoutes: FastifyPluginAsync<{}> = async (app, _opts) => {
  // config unused for now - available for future features
  void (app as AppInstance).config;

  /** POST /webhooks/zkool — Recepção de eventos do zkool-graphql */
  app.post('/webhooks/zkool', async (req: FastifyRequest, _reply: FastifyReply) => {
    // 1. Validar payload
    const parsed = webhookBodySchema.safeParse(req.body as unknown as WebhookBody);
    if (!parsed.success) return _reply.status(400).send({ error: 'Invalid payload' });

    // 2. Verificar assinatura HMAC do header X-Signature
    const signature = req.headers['x-signature'] as string | undefined;
    if (!signature) return _reply.status(401).send({ error: 'Missing signature' });

    // TODO: Implementar verificação real HMAC

    // 3. Persistir evento (via database ou filer)
    // Por enquanto, placeholder

    return _reply.status(200).send({ received: true });
  });
};

export { webhookRoutes };
