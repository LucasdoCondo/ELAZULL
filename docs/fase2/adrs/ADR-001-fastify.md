# ADR-001 — Framework backend: Fastify

**Status:** Aceito
**Data:** 2026-12-19
**Fase:** 2

## Contexto

O backend precisa servir REST + SSE + webhooks de saída com boa ergonomia de TypeScript e suporte a validação de schema (Zod) e serialização rápida. Node.js LTS é obrigatório.

## Decisão

Usar **Fastify** como framework HTTP em `apps/api`.

## Justificativa

- Primeira opção do prompt mestre (stack obrigatória) — não requer justificativa de desvio.
- Suporte nativo a plugins: `@fastify/helmet`, `@fastify/cors`, `@fastify/rate-limit`, `@fastify/jwt`, `@fastify/sse` (ou SSE manual em rota GET).
- Serialização JSON rápida (schema-based), relevante para webhooks e SSE.
- Hooks de ciclo de vida permitem requestId/correlação e log estruturado por requisição.

## Alternativas consideradas

- **Express:** mais popular, mas serialização e typings inferiores; middlewares em estilo callback antigo.
- **NestJS:** estrutura rígida com decoradores; peso desproporcional ao MVP.
- **Hono:** excelente, porém ecossistema de plugins Node ainda menor para JWT/rate-limit prontos.

## Consequências

- Plugins de segurança (@fastify/helmet, rate-limit) entram na Fase 3.
- SSE implementado em rota GET nativa do Fastify (sem dependência extra).
