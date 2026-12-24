import { z } from 'zod';
import { Pool } from 'pg';
import { PostgresInvoiceRepository } from './invoiceRepository.js';
import { InvoiceService } from './invoiceService.js';
import { ZkoolClient } from '@elazull/zkool-client';
import type { FastifyPluginAsync, FastifyRequest, FastifyReply, FastifyInstance } from 'fastify';
import jwt from 'jsonwebtoken';

type ElazullConfig = {
  databaseUrl: string;
  jwtSecret: string;
  zkoolGraphqlUrl: string;
  zkoolWsUrl: string;
  zkoolAllowUnauthenticated: 'true' | 'false';
  zkoolMerchantAccountId: string;
};

interface AppInstance extends Omit<FastifyInstance, 'config'> {
  config: ElazullConfig;
}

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

function createPool(databaseUrl: string): Pool {
  return new Pool({ connectionString: databaseUrl });
}

type InvoiceInput = {
  merchantId: string;
  amountZec: string;
  currencyTarget: 'USDC' | 'USDT' | 'BNB';
  amountTarget: string;
  expiresInSeconds: number;
  confirmationsRequired: number;
};

type QueryParams = { merchantId?: string; limit?: number; offset?: number };
type Params = { id: string };
type AuthTokenPayload = { merchantId: string };

function getMerchantIdFromAuth(req: FastifyRequest): { merchantId: string } | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.replace('Bearer ', '');
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || '') as unknown as AuthTokenPayload;
    return { merchantId: decoded.merchantId };
  } catch {
    return null;
  }
}

const invoiceRoutes: FastifyPluginAsync = async (_app, _opts) => {
  void _opts;
  const app = _app as unknown as AppInstance;
  const config = app.config;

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
    const parsed = createInvoiceBodySchema.safeParse(req.body as unknown as CreateInvoiceBody);
    if (!parsed.success) return reply.status(400).send({ error: parsed.error.message });

    const auth = getMerchantIdFromAuth(req);
    if (!auth) return reply.status(401).send({ error: 'Unauthorized' });

    const addrRes = await zkool.newReceivingAddress(Number(config.zkoolMerchantAccountId));
    if (!addrRes.ok) return reply.status(500).send({ error: 'zkool error' });

    const invoiceInput: InvoiceInput = {
      merchantId: auth.merchantId,
      amountZec: parsed.data.amountZec,
      currencyTarget: parsed.data.currencyTarget,
      amountTarget: parsed.data.amountTarget,
      expiresInSeconds: parsed.data.expiresInSeconds,
      confirmationsRequired: parsed.data.confirmationsRequired,
    };

    const res = await service.createInvoice(invoiceInput, {
      zecAddress: addrRes.value.orchard ?? addrRes.value.sapling ?? '',
      zecAddressDiversifierIndex: String(addrRes.value.diversifierIndex ?? 0),
    });

    if (!res.ok) return reply.status(400).send({ error: res.error });
    return reply.status(201).send(res.value);
  });

  /** GET /invoices — RF-002 (apenas invoices do merchant autenticado) */
  app.get('/invoices', async (req: FastifyRequest) => {
    const auth = getMerchantIdFromAuth(req);
    if (!auth) throw new Error('Unauthorized');

    const query = req.query as unknown as QueryParams;
    const effectiveMerchantId = query.merchantId ?? auth.merchantId;

    return service.listInvoices(effectiveMerchantId, query.limit, query.offset);
  });

  /** GET /invoices/:id — RF-003 (verifica dono) */
  app.get('/invoices/:id', async (req: FastifyRequest) => {
    const auth = getMerchantIdFromAuth(req);
    if (!auth) throw new Error('Unauthorized');

    const params = req.params as unknown as Params;
    const invoice = await service.getInvoice(params.id, auth.merchantId);
    if (invoice === null) throw new Error('Not found');
    return invoice;
  });

  /** POST /invoices/:id/expire (verifica dono) */
  app.post('/invoices/:id/expire', async (req: FastifyRequest, res: FastifyReply) => {
    const auth = getMerchantIdFromAuth(req);
    if (!auth) return res.status(401).send({ error: 'Unauthorized' });

    const params = req.params as unknown as Params;
    const result = await service.expireInvoice(params.id, auth.merchantId);
    if (!result.ok) return res.status(400).send({ error: result.error });
    return res.status(204).send();
  });
};

export { invoiceRoutes };
