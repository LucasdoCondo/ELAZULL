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

| Caminho | Papel |
|---------|-------|
| `apps/web` | Checkout público + dashboard do comerciante (React, Vite) |
| `apps/api` | API Fastify, máquina de estados, webhooks, SSE |
| `packages/shared` | Schemas Zod e tipos compartilhados |
| `packages/zkool-client` | Cliente isolado do zkool_graphql (tipos gerados via graphql-codegen) |
| `packages/settlement` | Interface `SettlementAdapter` + implementação NEAR Intents |
| `contracts/` | Contrato de recibo (Solidity, Foundry) |
| `infra/` | Dockerfiles, compose |
| `docs/` | Requisitos, ADRs, modelagem de ameaças, roadmap |

## Segurança

- Testnet/regtest apenas durante o desenvolvimento (nenhum valor real).
- JWT ES256 no zkool_graphql em produção; regtest sem auth apenas em rede interna do compose.
- Webhooks assinados com HMAC-SHA256, timestamp e janela anti-replay de 5 minutos.
- Seeds e chaves privadas jamais entram no repositório (gitleaks no CI).
- Política de divulgação: [SECURITY.md](SECURITY.md).

## Licença

MIT — [LICENSE](LICENSE).
