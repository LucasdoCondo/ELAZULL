# Elazull

![CI](https://github.com/elazull/elazull/actions/workflows/ci.yml/badge.svg)
![Coverage](https://img.shields.io/badge/coverage-80%25%20min-blue)

**Checkout privado de ZEC (Zcash blindado) para comerciantes na BNB Smart Chain (BSC).**
O comprador paga em ZEC blindado; o comerciante recebe em stablecoin (USDC/USDT) ou BNB. Cada pagamento gera um recibo verificável on-chain, sem expor dados pessoais do comprador nem o restante da carteira.

> Submissão ao BNB Privacy Hackathon (HackQuest) — trilha Shielded Labs × NoirWallet ("Bringing ZEC to BNB Chain").

## Arquitetura

```mermaid
flowchart LR
    B[Comprador<br/>carteira Zcash] -- ZEC blindado --> ZK[(zkool_graphql<br/>Rust)]
    M[Comerciante] -- dashboard --> W[apps/web<br/>React+Vite]
    W -- REST + SSE --> A[apps/api<br/>Fastify]
    A -- GraphQL/WS --> ZK
    A -- swap ZEC->USDC/BNB --> OC[NEAR Intents/1Click]
    A -- recibo --> BSC[(BSC testnet<br/>contrato de recibo)]
    A -- webhook HMAC --> MB[Backend do comerciante]
    A -- SQL --> PG[(PostgreSQL)]
```

Documentos completos: [docs/fase2/arquitetura.md](docs/fase2/arquitetura.md) (C4), [docs/fase2/adrs](docs/fase2/adrs) (ADRs), [docs/fase2/modelagem_ameacas.md](docs/fase2/modelagem_ameacas.md) (STRIDE).

## Quick start

```bash
git clone https://github.com/elazull/elazull.git && cd elazull
cp .env.example .env            # preencha os valores
docker compose up               # sobe api + web + postgres + zkool_graphql (regtest)
```

Sem Docker:

```bash
pnpm install
pnpm build && pnpm test
pnpm --filter @elazull/api dev
```

## Estrutura do monorepo

| Caminho                 | Papel                                                                |
| ----------------------- | -------------------------------------------------------------------- |
| `apps/web`              | Checkout público + dashboard do comerciante (React, Vite)            |
| `apps/api`              | API Fastify, máquina de estados, webhooks, SSE                       |
| `packages/shared`       | Schemas Zod e tipos compartilhados                                   |
| `packages/zkool-client` | Cliente isolado do zkool_graphql (tipos gerados via graphql-codegen) |
| `packages/settlement`   | Interface `SettlementAdapter` + implementação NEAR Intents           |
| `contracts/`            | Contrato de recibo (Solidity, Foundry)                               |
| `infra/`                | Dockerfiles, compose                                                 |
| `docs/`                 | Requisitos, ADRs, modelagem de ameaças, roadmap                      |

## Segurança

- Testnet/regtest apenas durante o desenvolvimento (nenhum valor real).
- JWT ES256 no zkool_graphql em produção; regtest sem auth apenas em rede interna do compose.
- Webhooks assinados com HMAC-SHA256, timestamp e janela anti-replay de 5 minutos.
- Seeds e chaves privadas jamais entram no repositório (gitleaks no CI).
- Política de divulgação: [SECURITY.md](SECURITY.md).

## API Reference

### Endpoints

| Endpoint               | Método | Descrição                                 |
| ---------------------- | ------ | ----------------------------------------- |
| `/health`              | GET    | Health check do serviço                   |
| `/invoices`            | POST   | Criar novo invoice (RF-001)               |
| `/invoices`            | GET    | Listar invoices por merchant (RF-002)     |
| `/invoices/:id`        | GET    | Obter invoice por ID (RF-003)             |
| `/invoices/:id/expire` | POST   | Expirar invoice manualmente               |
| `/webhooks/zkool`      | POST   | Recepção de eventos do zkool-graphql      |
| `/swaps`               | POST   | Iniciar troca de pagamento ZEC → USDC/BNB |
| `/swaps/:id/status`    | GET    | Verificar status da troca                 |
| `/swaps/:id/notify`    | POST   | Notificar depósito recebido               |
| `/metrics`             | GET    | Métricas Prometheus (text/plain)          |
| `/metrics/json`        | GET    | Métricas em JSON                          |

### Schema do Invoice

```typescript
type CreateInvoiceInput = {
  amountZec: string; // Valor em ZEC (como string)
  currencyTarget: 'USDC' | 'USDT' | 'BNB';
  amountTarget: string; // Valor esperado na stablecoin
  expiresInSeconds?: number; // Default: 86400 (24h)
  confirmationsRequired?: number; // Default: 10
};
```

### Estados do Invoice

```mermaid
stateDiagram-v2
    [*] --> CREATED : POST /invoices
    CREATED --> AWAITING_PAYMENT
    AWAITING_PAYMENT --> PAYMENT_DETECTED : webhook/confirmations
    PAYMENT_DETECTED --> CONFIRMING
    CONFIRMING --> PAID : n confirmações
    PAID --> SETTLEMENT_PENDING : iniciar swap
    SETTLEMENT_PENDING --> SETTLED : Near Intents
    PAID --> EXPIRED : timeout
    AWAITING_PAYMENT --> EXPIRED : timeout
    PAYMENT_DETECTED --> UNDERPAID : valor insuficiente
    PAYMENT_DETECTED --> OVERPAID : valor excessivo
```

## Deploy em Produção

### Pré-requisitos

- Docker Engine 24+ ou Kubernetes
- Dominio apontando para o servidor
- Certificado SSL (auto-provisionado via Let's Encrypt pelo Caddy)

### Deploy rápido

```bash
# 1. Copiar e configurar .env
cd infra
cp .env.example.production .env
# Editar valores secretos

# 2. Build e deploy
docker compose -f docker-compose.production.yml up -d
```

### Variáveis de Ambiente

| Variável               | Descrição                | Exemplo                                 |
| ---------------------- | ------------------------ | --------------------------------------- |
| `DATABASE_PASSWORD`    | Senha do PostgreSQL      | `secure-password-123`                   |
| `JWT_SECRET`           | Chave JWT (64 chars hex) | `$(openssl rand -hex 32)`               |
| `ZKOOL_GRAPHQL_URL`    | URL do zkool-graphql     | `https://zkool.example.com/graphql`     |
| `ZKOOL_WS_URL`         | WebSocket URL            | `wss://zkool.example.com/subscriptions` |
| `NEAR_INTENTS_API_KEY` | API Key 1Click           | `your-api-key-here`                     |
| `REDIS_PASSWORD`       | Senha Redis              | `secure-redis-password`                 |

### Escalabilidade

O API pode ser replicado atrás do Caddy:

```yaml
# Em docker-compose.production.yml
api:
  deploy:
    replicas: 3 # Horizontal scaling
```

## Skills de Desenvolvimento

Este repositório contém skills de programação adaptadas do [Claude Code Skills](https://github.com/Michae2xl/claude-skills-michael) para uso no DeepSeek Harness.

### Skills Disponíveis

| Skill               | Descrição                  | Arquivo                            |
| ------------------- | -------------------------- | ---------------------------------- |
| `fastify`           | Padrões para APIs Fastify  | `docs/skills/fastify.md`           |
| `typescript`        | Boas práticas TypeScript   | `docs/skills/typescript.md`        |
| `zod`               | Validação com Zod          | `docs/skills/zod.md`               |
| `postgres-patterns` | Padrões de PostgreSQL      | `docs/skills/postgres-patterns.md` |
| `eslint`            | Configuração ESLint        | `docs/skills/eslint.md`            |
| `api-design`        | Design de API para Elazull | `docs/skills/api-design.md`        |

### Como Usar

```bash
# Ver uma skill específica
cat docs/skills/fastify.md

# Ou usar em prompts
# "Use the fastify skill to refactor this route handler..."
```

### Sincronizar Skills

Para baixar skills atualizadas do repositório original:

```bash
node scripts/sync-claude-skills.js
```

## Licença

MIT — [LICENSE](LICENSE).
