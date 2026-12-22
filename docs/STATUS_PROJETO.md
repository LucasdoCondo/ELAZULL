# STATUS DO PROJETO ELAZULL — Bilíngue (PT-BR / EN)

**Versão:** 1.0  
**Data:** 19/12/2026  
**Hackathon:** BNB Privacy Hackathon (HackQuest) — Trilha Shielded Labs × NoirWallet  
**Período de submissão:** 15/12/2026 a 15/01/2027, 23:59 UTC

---

## Português do Brasil

### Visão Geral

O **Elazull** é um checkout privado de ZEC (Zcash blindado) para comerciantes na BNB Smart Chain (BSC). O comprador paga em ZEC blindado; o comerciante recebe em stablecoin ou BNB. Cada pagamento gera um recibo verificável on-chain, sem expor dados pessoais do comprador nem o restante da carteira.

### Fases Concluídas

#### Fase 0 — Descoberta e Validação de Premissas ✅ CONCLUÍDA

Spikes executados com leitura direta do código-fonte do [hhanh00/zkool2](https://github.com/hhanh00/zkool2):

| Premissa                                                   | Status                   | Fonte                                        |
| ---------------------------------------------------------- | ------------------------ | -------------------------------------------- |
| zkool_graphql expõe mutation `createAccount`               | CONFIRMADA               | `rust/src/graphql/mutation.rs`               |
| zkool_graphql expõe mutation `newAddresses`                | CONFIRMADA               | `rust/src/graphql/mutation.rs`               |
| zkool_graphql expõe query `addressByAccount`               | CONFIRMADA               | `rust/src/graphql/query.rs`                  |
| zkool_graphql expõe query `balanceByAccount`               | CONFIRMADA               | `rust/src/graphql/query.rs`                  |
| zkool_graphql expõe query `transactionsByAccount`          | CONFIRMADA               | `rust/src/graphql/query.rs`                  |
| zkool_graphql expõe query `unconfirmedByAccount`           | CONFIRMADA               | `rust/src/graphql/query.rs`                  |
| zkool_graphql expõe query `currentHeight`                  | CONFIRMADA               | `rust/src/graphql/query.rs`                  |
| Subscription `events(idAccount)` com BLOCK e TX            | CONFIRMADA               | `rust/src/graphql/subs.rs`, `data.rs`        |
| Evento Tx inclui `address` e `memo`                        | CONFIRMADA               | `rust/src/graphql/data.rs` (UnconfirmedNote) |
| NEAR Intents / 1Click suporta ZEC (`nep141:zec.omft.near`) | CONFIRMADA (parcial)     | `rust/src/near_intents.rs`                   |
| Noir API/SDK público                                       | ASSUNÇÃO (sem evidência) | Nenhuma evidência no repositório             |

**Decisões da Fase 0:**

- `zkool_graphql` existe como binário opcional (feature flag `graphql`, Juniper + Warp).
- Porta padrão 8000, bind `127.0.0.1`.
- Autenticação JWT ES256 obrigatória por padrão; `--allow-unauthenticated` para regtest local.
- Banco: SQLite (sqlx), criptografável.
- Network: `--coin 2` para regtest.
- NEAR Intents via `https://1click.chaindefuser.com`; ZEC como NEP-141 na NEAR.

#### Fase 1 — Especificação e Requisitos ✅ CONCLUÍDA

Documentos criados em `docs/fase1/`:

| Documento              | Conteúdo                                                                |
| ---------------------- | ----------------------------------------------------------------------- |
| `requisitos.md`        | 21 RFs, 11 RNFs, 12 regras de negócio com IDs e critérios de aceite     |
| `historias_usuario.md` | 8 histórias (comerciante, comprador, operador)                          |
| `maquina_estados.md`   | 10 estados, 15 transições, diagrama Mermaid                             |
| `catalogo_eventos.md`  | 11 tipos de evento com payload, canal e regra de entrega                |
| `regras_negocio.md`    | 12 regras (expiração, tolerância ±1%, confirmações, idempotência, etc.) |
| `escopo_mvp.md`        | Incluído no MVP e fora do escopo (roadmap)                              |

**Máquina de estados do invoice:**
CREATED → AWAITING_PAYMENT → PAYMENT_DETECTED → CONFIRMING → PAID → SETTLEMENT_PENDING → SETTLED  
Ramais: UNDERPAID, OVERPAID, EXPIRED, FAILED

### Fase Atual

**FASE 2 — Arquitetura e Modelagem de Ameaças** (aguardando aprovação para iniciar)

### Próximos Passos (Fase 2)

- Diagrama C4 (contexto, containers, componentes) em Mermaid
- Estrutura de monorepo pnpm workspaces (apps/web, apps/api, packages/shared, packages/zkool-client, packages/settlement, contracts/, infra/)
- Contratos entre módulos (interfaces TypeScript)
- Modelo de dados (merchants, invoices, payments, events, settlements, webhooks, idempotency_keys)
- ADRs iniciais (Fastify, PostgreSQL/SQLite, adapter de liquidação, vínculo pagamento-invoice, SSE vs WebSocket)
- Modelagem de ameaças STRIDE

---

## English

### Overview

**Elazull** is a private ZEC (Zcash shielded) checkout for merchants on BNB Smart Chain (BSC). The buyer pays in shielded ZEC; the merchant receives stablecoin or BNB. Each payment generates an on-chain verifiable receipt, without exposing the buyer's personal data or the rest of the wallet.

### Completed Phases

#### Phase 0 — Discovery and Premise Validation ✅ COMPLETED

Spikes executed by reading the source code of [hhanh00/zkool2](https://github.com/hhanh00/zkool2) directly:

| Premise                                                     | Status                   | Source                                       |
| ----------------------------------------------------------- | ------------------------ | -------------------------------------------- |
| zkool_graphql exposes mutation `createAccount`              | CONFIRMED                | `rust/src/graphql/mutation.rs`               |
| zkool_graphql exposes mutation `newAddresses`               | CONFIRMED                | `rust/src/graphql/mutation.rs`               |
| zkool_graphql exposes query `addressByAccount`              | CONFIRMED                | `rust/src/graphql/query.rs`                  |
| zkool_graphql exposes query `balanceByAccount`              | CONFIRMED                | `rust/src/graphql/query.rs`                  |
| zkool_graphql exposes query `transactionsByAccount`         | CONFIRMED                | `rust/src/graphql/query.rs`                  |
| zkool_graphql exposes query `unconfirmedByAccount`          | CONFIRMED                | `rust/src/graphql/query.rs`                  |
| zkool_graphql exposes query `currentHeight`                 | CONFIRMED                | `rust/src/graphql/query.rs`                  |
| Subscription `events(idAccount)` with BLOCK and TX          | CONFIRMED                | `rust/src/graphql/subs.rs`, `data.rs`        |
| Tx event includes `address` and `memo`                      | CONFIRMED                | `rust/src/graphql/data.rs` (UnconfirmedNote) |
| NEAR Intents / 1Click supports ZEC (`nep141:zec.omft.near`) | CONFIRMED (partial)      | `rust/src/near_intents.rs`                   |
| Noir public API/SDK                                         | ASSUMPTION (no evidence) | No evidence in repository                    |

**Phase 0 decisions:**

- `zkool_graphql` exists as optional binary (feature flag `graphql`, Juniper + Warp).
- Default port 8000, bind `127.0.0.1`.
- JWT ES256 authentication required by default; `--allow-unauthenticated` for local regtest.
- Database: SQLite (sqlx), optionally encrypted.
- Network: `--coin 2` for regtest.
- NEAR Intents via `https://1click.chaindefuser.com`; ZEC as NEP-141 on NEAR.

#### Phase 1 — Specification and Requirements ✅ COMPLETED

Documents created in `docs/fase1/`:

| Document               | Content                                                                |
| ---------------------- | ---------------------------------------------------------------------- |
| `requisitos.md`        | 21 RFs, 11 RNFs, 12 business rules with IDs and acceptance criteria    |
| `historias_usuario.md` | 8 user stories (merchant, buyer, operator)                             |
| `maquina_estados.md`   | 10 states, 15 transitions, Mermaid diagram                             |
| `catalogo_eventos.md`  | 11 event types with payload, channel, delivery rule                    |
| `regras_negocio.md`    | 12 rules (expiration, ±1% tolerance, confirmations, idempotency, etc.) |
| `escopo_mvp.md`        | MVP scope and out-of-scope (roadmap)                                   |

**Invoice state machine:**
CREATED → AWAITING_PAYMENT → PAYMENT_DETECTED → CONFIRMING → PAID → SETTLEMENT_PENDING → SETTLED  
Branches: UNDERPAID, OVERPAID, EXPIRED, FAILED

### Current Phase

**PHASE 2 — Architecture and Threat Modeling** (awaiting approval to start)

### Next Steps (Phase 2)

- C4 diagram (context, containers, components) in Mermaid
- pnpm workspaces monorepo structure (apps/web, apps/api, packages/shared, packages/zkool-client, packages/settlement, contracts/, infra/)
- Module contracts (TypeScript interfaces)
- Data model (merchants, invoices, payments, events, settlements, webhooks, idempotency_keys)
- Initial ADRs (Fastify, PostgreSQL/SQLite, liquidation adapter, payment-invoice link, SSE vs WebSocket)
- STRIDE threat modeling

---

### Tecnologias Obrigatórias / Required Stack

- Frontend: TypeScript strict, React, Vite
- Backend: TypeScript, Node.js LTS, Fastify
- ZEC Integration: zkool_graphql (GraphQL, types generated via graphql-codegen)
- Contracts: Solidity, Hardhat or Foundry, BSC testnet
- Settlement: NEAR Intents (adapter interface), preferably
- Database: PostgreSQL (or SQLite for MVP, ADR decision)
- Tests: Vitest (unit/integration), Playwright (E2E), contract tests
- Infra: Docker, Docker Compose (single command), GitHub Actions

### Idioma / Language

- **Documentos (README, ADRs, issues, roadmap):** Português do Brasil
- **Código, variáveis, commits, logs:** Inglês
