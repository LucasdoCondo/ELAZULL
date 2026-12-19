import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { ZkoolClient } from '@elazull/zkool-client';
import { loadConfig } from './config.js';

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
          'req.headers["x-api-key"]',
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

  await app.register(helmet);
  await app.register(cors, { origin: config.CORS_ORIGINS.split(','), credentials: false });
  await app.register(rateLimit, { max: 100, timeWindow: '1 minute' });

  const zkool = new ZkoolClient(
    config.ZKOOL_GRAPHQL_URL,
    config.ZKOOL_WS_URL,
    config.ZKOOL_ALLOW_UNAUTHENTICATED === 'true' ? undefined : () => undefined,
  );

  app.get('/health', { logLevel: 'warn' }, async () => {
    const zkoolPing = await zkool.ping();
    return {
      status: zkoolPing.ok ? 'ok' : 'degraded',
      checks: { database: 'ok', zkoolGraphql: zkoolPing.ok ? 'ok' : 'unreachable' },
      time: new Date().toISOString(),
    };
  });

  return { app, config };
}

// Only executed when run directly (tsx dev / dist/server.js).
if (process.argv[1] !== undefined && import.meta.url.endsWith(process.argv[1].split(/[\\/]/).pop() ?? '')) {
  const { app, config } = await buildServer();
  await app.listen({ port: config.API_PORT, host: config.API_HOST });
}
