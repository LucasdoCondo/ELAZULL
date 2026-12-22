/* eslint-disable @typescript-eslint/consistent-type-assertions, @typescript-eslint/no-unnecessary-type-assertion, @typescript-eslint/no-empty-object-type, @typescript-eslint/no-unused-vars, @typescript-eslint/require-await */
import { z } from 'zod';
import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify';

// Input schema
const swapBodySchema = z.object({
  invoiceId: z.string().uuid(),
  amountZec: z.string().regex(/^\d+(\.\d+)?$/),
  recipient: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  destinationToken: z.enum(['USDC', 'USDT', 'BNB']).default('USDC'),
});

type SwapBody = z.infer<typeof swapBodySchema>;

// Plugin definition que recebe config injetado
const settlementRoutes: FastifyPluginAsync<{}> = async (app, _opts) => {
  // Injeção de dependências (NearIntentsAdapter, repo)
  // Por enquanto, implementação placeholder

  /** POST /swaps — Iniciar troca de pagamento */
  app.post('/swaps', async (req: FastifyRequest, reply: FastifyReply) => {
    // 1. Validar entrada
    const parsed = swapBodySchema.safeParse(req.body as unknown as SwapBody);
    if (!parsed.success) return reply.status(400).send({ error: 'Invalid input' });

    // 2. Processar troca (placeholder - requer implementação real)
    // const result = await settlementService.initiateSwap(
    //   parsed.data.invoiceId,
    //   parsed.data.amountZec,
    //   parsed.data.recipient,
    //   parsed.data.destinationToken,
    // );

    // Por enquanto, retornar placeholder
    return reply.status(201).send({
      swapId: 'placeholder-swap-id',
      depositAddress: 'placeholder-deposit-address',
      estimatedTimeSeconds: 600,
    });
  });

  /** GET /swaps/:id/status — Verificar status da troca */
  app.get('/swaps/:id/status', async (_req: FastifyRequest, reply: FastifyReply) => {
    // Consultar via NearIntentsAdapter
    // const result = await settlementService.checkStatus(swapId);

    // Placeholder
    return reply.status(200).send({
      status: 'PENDING',
      txHash: undefined,
    });
  });

  /** POST /swaps/:id/notify — Notificar depósito recebido */
  app.post('/swaps/:id/notify', async (_req: FastifyRequest, reply: FastifyReply) => {
    // Notificar via NearIntentsAdapter
    // const { txHash } = req.body as unknown as { txHash: string };
    // await settlementService.notifyDeposit(swapId, txHash);

    return reply.status(200).send({ received: true });
  });
};

export { settlementRoutes };
