import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify';
import { WebhookService } from './webhookService.js';

type WebhookPluginOptions = {
  webhookService: WebhookService;
};

const webhookRoutes: FastifyPluginAsync<WebhookPluginOptions> = async (app, opts) => {
  const { webhookService } = opts;

  /** POST /webhooks/zkool — Recepção de eventos do zkool-graphql */
  app.post('/webhooks/zkool', async (req: FastifyRequest, reply: FastifyReply) => {
    const rawBody = req.body as string;
    const signature = (req.headers['x-signature'] as string | undefined) ?? '';

    const res = await webhookService.handleWebhook(rawBody, signature);
    if (!res.ok) return reply.status(401).send({ error: res.error });

    return reply.status(200).send({ received: true });
  });
};

export { webhookRoutes };
