import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import crypto from 'crypto';
import { ZkoolClient } from '@elazull/zkool-client';
import { loadConfig } from './config.js';
import { invoiceRoutes } from './invoice/routes.js';
import { webhookRoutes } from './webhook/routes.js';
import { settlementRoutes } from './settlement/routes.js';
import { metricsRoutes } from './metrics/routes.js';
import { WebhookService } from './webhook/webhookService.js';

/// Module augmentation para Fastify conhecer nosso config
declare module 'fastify' {
  interface FastifyInstance {
    config: {
      databaseUrl: string;
      zkoolGraphqlUrl: string;
      zkoolWsUrl: string;
      zkoolAllowUnauthenticated: 'true' | 'false';
      jwtSecret: string;
      corsOrigins: string;
      apiKey: string | undefined;
      nearIntentsBaseUrl: string;
      nearIntentsApiKey: string | undefined;
      nearIntentsDryRun: boolean;
    };
  }
}

/**
 * Boot sequence (RNF-018): config validated first; the process refuses to
 * start on invalid configuration. requestId correlation comes from Fastify.
 */
export async function buildServer(env: NodeJS.ProcessEnv = process.env) {
  const config = loadConfig(env);

  const app = Fastify({
    logger: {
      level: 'info',
      redact: {
        paths: [
          'req.headers.authorization',
          '*["x-api-key"]',
          '*.secret',
          '*.apiKey',
          '*.seed',
          '*.privateKey',
        ],
        censor: '[REDACTED]',
      },
      genReqId: () => crypto.randomUUID(),
    },
    bodyLimit: 64 * 1024,
    trustProxy: true,
  });

  // Register plugins (helmet, cors, rate-limit)
  await app.register(helmet);
  await app.register(cors, { origin: config.CORS_ORIGINS.split(','), credentials: false });
  await app.register(rateLimit, { max: 100, timeWindow: '1 minute' });

  // Expose config para plugins via decorator
  app.decorate('config', {
    databaseUrl: config.DATABASE_URL,
    zkoolGraphqlUrl: config.ZKOOL_GRAPHQL_URL,
    zkoolWsUrl: config.ZKOOL_WS_URL,
    zkoolAllowUnauthenticated: config.ZKOOL_ALLOW_UNAUTHENTICATED,
    jwtSecret: config.JWT_SECRET,
    corsOrigins: config.CORS_ORIGINS,
    apiKey: undefined,
    nearIntentsBaseUrl: config.NEAR_INTENTS_BASE_URL,
    nearIntentsApiKey: config.NEAR_INTENTS_API_KEY,
    nearIntentsDryRun: config.NEAR_INTENTS_DRY_RUN,
  });

  // Health check — zkool + DB
  const zkool = new ZkoolClient(
    config.ZKOOL_GRAPHQL_URL,
    config.ZKOOL_WS_URL,
    config.ZKOOL_ALLOW_UNAUTHENTICATED === 'true' ? undefined : () => undefined,
  );

  app.get('/health', { logLevel: 'warn' }, async () => {
    const zkoolPing = await zkool.ping();
    return {
      status: zkoolPing.ok ? 'ok' : 'degraded',
      checks: {
        zkoolGraphql: zkoolPing.ok ? 'ok' : 'unreachable',
        database: 'pending', // will be verified by route
      },
      time: new Date().toISOString(),
    };
  });

  // Register invoice module routes (S1)
  await app.register(invoiceRoutes);

  // Register webhook routes (S3)
  const webhookRepo: {
    store: (event: {
      eventId: string;
      invoiceId: string;
      type: string;
      amountReceived: string;
      txid: string | undefined;
      timestamp: Date;
      chain: string | undefined;
    }) => Promise<void>;
    markDelivered: (eventId: string) => Promise<void>;
    findUndelivered: (limit: number) => Promise<
      {
        eventId: string;
        invoiceId: string;
        type: string;
        amountReceived: string;
        txid: string | undefined;
        timestamp: Date;
        chain: string | undefined;
      }[]
    >;
  } = {
    store: async (_event): Promise<void> => {
      void _event;
    },
    markDelivered: async (_eventId): Promise<void> => {
      void _eventId;
    },
    findUndelivered: async (_limit): Promise<never[]> => {
      void _limit;
      return [];
    },
  };
  const webhookService = new WebhookService(webhookRepo);
  await app.register(webhookRoutes, { webhookService });

  // Register settlement routes (S5)
  await app.register(settlementRoutes);

  // Register metrics routes (M-1)
  await app.register(metricsRoutes);

  return { app, config };
}

// Only executed when run directly (tsx dev / dist/server.js).
if (
  process.argv[1] !== undefined &&
  import.meta.url.endsWith(process.argv[1].split(/[\\/]/).pop() ?? '')
) {
  const { app, config } = await buildServer();
  await app.listen({ port: config.API_PORT, host: config.API_HOST });
}
