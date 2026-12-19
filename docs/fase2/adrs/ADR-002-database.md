# ADR-002 — Banco de dados: PostgreSQL

**Status:** Aceito
**Data:** 2026-12-19
**Fase:** 2

## Contexto

O prompt mestre permite PostgreSQL ou SQLite no MVP (com ADR). O zkool_graphql, internamente, usa SQLite para a própria carteira — isso é dele, não nosso. Nossa aplicação precisa de: event store append-only, índices parciais, `JSONB`, constraints fortes e transações multi-tabela.

## Decisão

Usar **PostgreSQL 16** em docker-compose, acessado com `pg` + SQL parametrizado (sem ORM pesado).

## Justificativa

- Índices parciais (`WHERE status NOT IN (...)`) e constraints `CHECK` mapeiam direto a máquina de estados.
- `JSONB` para payloads de eventos e snapshots do provedor, com validação Zod antes de gravar.
- Migração futura para produção sem trocar banco.
- Custo: um container a mais no compose — aceitável para o MVP.

## Alternativas consideradas

- **SQLite:** mais simples para demo, mas o event store append-only com permissões separadas por tabela é artificial no SQLite; concorrência de escrita (scheduler + API) traria `SQLITE_BUSY`.

## Consequências

- migrations com `node-pg-migrate` ou SQL puro versionado em `apps/api/migrations/`.
- Docker Compose com volume nomeado e healthcheck de readiness.
