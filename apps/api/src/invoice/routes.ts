/* eslint-disable @typescript-eslint/consistent-type-assertions, @typescript-eslint/no-unnecessary-type-assertion, @typescript-eslint/no-empty-object-type, @typescript-eslint/no-unused-vars, @typescript-eslint/require-await, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access */
import { z } from 'zod';
import { Pool } from 'pg';
import { PostgresInvoiceRepository } from './invoiceRepository.js';
import { InvoiceService } from './invoiceService.js';
import { ZkoolClient } from '@elazull/zkool-client';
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
const createInvoiceBodySchema = z.object({
  amountZec: z.string().regex(/^\d+(\.\d+)?$/),
  currencyTarget: z.enum(['USDC', 'USDT', 'BNB']),
  amountTarget: z.string().regex(/^\d+(\.\d+)?$/),
  expiresInSeconds: z
    .number()
    .int()
    .min(3600)
    .default(24 * 3600),
  confirmationsRequired: z.number().int().min(1).default(10),
});

type CreateInvoiceBody = z.infer<typeof createInvoiceBodySchema>;

// Helper para criar pool com config
function createPool(databaseUrl: string): Pool {
  return new Pool({ connectionString: databaseUrl });
}

// Tipo para input do invoice
type InvoiceInput = {
  merchantId: string;
  amountZec: string;
  currencyTarget: 'USDC' | 'USDT' | 'BNB';
  amountTarget: string;
  expiresInSeconds: number;
  confirmationsRequired: number;
};

type QueryParams = { merchantId: string; limit?: number; offset?: number };
type Params = { id: string };

// Plugin definition que recebe config injetado
const invoiceRoutes: FastifyPluginAsync<{}> = async (app, _opts) => {
  const config = (app as AppInstance).config;

  const db = createPool(config.databaseUrl);
  const repo = new PostgresInvoiceRepository(db);
  const service = new InvoiceService(repo);

  const zkool = new ZkoolClient(
    config.zkoolGraphqlUrl,
    config.zkoolWsUrl,
    config.zkoolAllowUnauthenticated === 'true' ? undefined : () => undefined,
  );

  /** POST /invoices — RF-001 */
  app.post('/invoices', async (req: FastifyRequest, reply: FastifyReply) => {
    // 1. Validar entrada
    const parsed = createInvoiceBodySchema.safeParse(req.body as unknown as CreateInvoiceBody);
    if (!parsed.success) return reply.status(400).send({ error: parsed.error.message });

    // 2. Determinar merchant (JWT via header Authorization)
    const authHeader = req.headers.authorization?.replace('Bearer ', '') ?? '';
    const merchantId = authHeader; // simplificado; na prod usar JWT verdadeiro

    // 3. Gerar endereço ZEC via zkool_graphql
    const addrRes = await zkool.newReceivingAddress(1);
    if (!addrRes.ok) return reply.status(500).send({ error: 'zkool error' });

    const invoiceInput = {
      merchantId,
      amountZec: parsed.data.amountZec,
      currencyTarget: parsed.data.currencyTarget,
      amountTarget: parsed.data.amountTarget,
      expiresInSeconds: parsed.data.expiresInSeconds,
      confirmationsRequired: parsed.data.confirmationsRequired,
    } as unknown as InvoiceInput;

    const res = await service.createInvoice(invoiceInput, {
      zecAddress: addrRes.value.orchard ?? addrRes.value.sapling ?? '',
      zecAddressDiversifierIndex: addrRes.value.diversifierIndex,
    });

    if (!res.ok) return reply.status(400).send({ error: res.error });
    return reply.status(201).send(res.value);
  });

  /** GET /invoices — RF-002 */
  app.get('/invoices', async (req: FastifyRequest) => {
    const query = req.query as unknown as QueryParams;
    const invoices = await service.listInvoices(query.merchantId, query.limit, query.offset);
    return invoices;
  });

  /** GET /invoices/:id — RF-003 */
  app.get('/invoices/:id', async (req: FastifyRequest) => {
    const params = req.params as unknown as Params;
    const invoice = await service.getInvoice(params.id);
    if (invoice === null) throw new Error('Not found');
    return invoice;
  });

  /** POST /invoices/:id/expire — cancelamento manual */
  app.post('/invoices/:id/expire', async (req: FastifyRequest, res: FastifyReply) => {
    const params = req.params as unknown as Params;
    const result = await service.expireInvoice(params.id);
    if (!result.ok) return res.status(400).send({ error: result.error });
    return res.status(204).send();
  });
};

export { invoiceRoutes };
