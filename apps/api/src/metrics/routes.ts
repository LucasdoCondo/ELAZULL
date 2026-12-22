/* eslint-disable @typescript-eslint/consistent-type-assertions, @typescript-eslint/no-unnecessary-type-assertion, @typescript-eslint/no-unused-vars */
import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify';

// Plugin definition que recebe config injetado
const metricsRoutes: FastifyPluginAsync<{}> = async (app, _opts) => {
  // Injeção de dependências (MetricsService, repo)
  // Por enquanto, implementação placeholder

  /** GET /metrics — Métricas Prometheus */
  app.get('/metrics', async (_req: FastifyRequest, reply: FastifyReply) => {
    // Placeholder - em produção, usar prom-client
    const metrics = `
# HELP elazull_invoices_total Total de invoices
# TYPE elazull_invoices_total counter
elazull_invoices_total{status="created"} 0
elazull_invoices_total{status="paid"} 0
elazull_invoices_total{status="expired"} 0
elazull_invoices_total{status="failed"} 0
`;
    return reply.type('text/plain').send(metrics);
  });

  /** GET /metrics/json — Métricas em JSON */
  app.get('/metrics/json', async (_req: FastifyRequest, reply: FastifyReply) => {
    return reply.send({
      invoices: {
        created: 0,
        paid: 0,
        expired: 0,
        failed: 0,
      },
      swaps: {
        pending: 0,
        settled: 0,
        failed: 0,
      },
      volume: {
        zec: '0',
        usdc: '0',
      },
    });
  });
};

export { metricsRoutes };
