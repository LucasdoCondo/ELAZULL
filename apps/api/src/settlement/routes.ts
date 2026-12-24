import { z } from 'zod';
import type { FastifyPluginAsync, FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import {
  SettlementService,
  type SettlementConfig,
  type SettlementRepo,
} from './settlementService.js';
import type { PendingSwap } from './settlementService.js';

const swapBodySchema = z.object({
  invoiceId: z.string().uuid(),
  amountZec: z.string().regex(/^\d+(\.\d+)?$/),
  recipient: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  destinationToken: z.enum(['USDC', 'USDT', 'BNB']).default('USDC'),
});

type SwapBody = z.infer<typeof swapBodySchema>;

interface AppInstance extends Omit<FastifyInstance, 'config'> {
  config: SettlementConfig & {
    databaseUrl: string;
    jwtSecret: string;
    nearIntentsBaseUrl: string;
    nearIntentsApiKey?: string;
    nearIntentsDryRun: boolean;
  };
}

const settlementRoutes: FastifyPluginAsync = async (_app, _opts) => {
  void _opts;
  const app = _app as unknown as AppInstance;
  const config = app.config;

  const settlementConfig: SettlementConfig = {
    baseUrl: config.nearIntentsBaseUrl,
    apiKey: config.nearIntentsApiKey ?? undefined,
    dryRun: config.nearIntentsDryRun ? undefined : false,
  } as unknown as SettlementConfig;

  const repo: SettlementRepo = {
    getPendingSwaps: async (): Promise<PendingSwap[]> => {
      return [];
    },
    updateSwap: async (_id: string, _data: Partial<PendingSwap>): Promise<void> => {
      void _id;
      void _data;
      return;
    },
  };

  const settlementService = new SettlementService(settlementConfig, repo);

  /** POST /swaps — Iniciar troca de pagamento */
  app.post('/swaps', async (req: FastifyRequest, reply: FastifyReply) => {
    const parsed = swapBodySchema.safeParse(req.body as unknown as SwapBody);
    if (!parsed.success) return reply.status(400).send({ error: 'Invalid input' });

    const res = await settlementService.initiateSwap(
      parsed.data.invoiceId,
      parsed.data.amountZec,
      parsed.data.destinationToken,
    );

    if (!res.ok) return reply.status(400).send({ error: res.error });
    return reply.status(201).send(res.value);
  });

  /** GET /swaps/:id/status — Verificar status da troca */
  app.get('/swaps/:id/status', async (req: FastifyRequest, reply: FastifyReply) => {
    const params = req.params as unknown as { id: string };
    const res = await settlementService.checkStatus(params.id);

    if (!res.ok) return reply.status(404).send({ error: res.error });
    return reply.status(200).send(res.value);
  });

  /** POST /swaps/:id/notify — Notificar depósito recebido */
  app.post('/swaps/:id/notify', async (req: FastifyRequest, reply: FastifyReply) => {
    const params = req.params as unknown as { id: string };
    const body = req.body as unknown as { txHash: string };

    if (!body?.txHash) return reply.status(400).send({ error: 'txHash required' });

    const res = await settlementService.notifyDeposit(params.id, body.txHash);

    if (!res.ok) return reply.status(400).send({ error: res.error });
    return reply.status(200).send({ received: true });
  });
};

export { settlementRoutes };
