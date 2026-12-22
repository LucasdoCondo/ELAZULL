# Arquitetura — Diagramas C4 — Elazull

**Versão:** 1.0
**Fase:** Fase 2 — Arquitetura e Modelagem de Ameaças
**Idioma:** Português do Brasil (código em inglês)

---

## Nível 1 — Contexto (System Context)

```mermaid
C4Context
    title Elazull — Contexto do Sistema

    Person(merchant, "Comerciante", "Recebe pagamentos em stablecoin/BNB via dashboard")
    Person(buyer, "Comprador", "Paga em ZEC blindado via carteira Zcash")

    System(elazull, "Elazull", "Checkout privado de ZEC blindado para BSC")

    System_Ext(zkool, "zkool_graphql", "Servidor GraphQL do motor de carteira Zkool (Rust)")
    System_Ext(oneclick, "NEAR Intents / 1Click", "Provedor de liquidação ZEC → stablecoin/BNB")
    System_Ext(bsc, "BSC Testnet", "Blockchain onde o contrato de recibo é deployado")
    System_Ext(merchantBackend, "Backend do Comerciante", "Recebe webhooks assinados")

    Rel(merchant, elazull, "Cria invoices, acompanha status (HTTPS + JWT)")
    Rel(buyer, elazull, "Visualiza checkout público e paga (HTTPS)")
    Rel(buyer, zkool, "Envia ZEC blindado (carteira Zcash)")
    Rel(elazull, zkool, "Cria conta, gera endereços, subscreve eventos (GraphQL/WS)")
    Rel(elazull, oneclick, "Cria cotações e acompanha swap (HTTPS + API key)")
    Rel(elazull, bsc, "Emite recibo on-chain (JSON-RPC)")
    Rel(elazull, merchantBackend, "Entrega webhooks assinados (HMAC-SHA256)")
```

---

## Nível 2 — Containers

```mermaid
C4Container
    title Elazull — Containers

    Person(merchant, "Comerciante")
    Person(buyer, "Comprador")

    Container_Boundary(c1, "Elazull (monorepo pnpm)") {
        Container(web, "apps/web", "React + Vite + TypeScript", "Checkout público e dashboard do comerciante")
        Container(api, "apps/api", "Fastify + TypeScript", "API REST, máquina de estados, webhooks, SSE, orquestração")
        ContainerDb(db, "PostgreSQL 16", "PostgreSQL", "merchants, invoices, payments, events, settlements, webhooks, idempotency_keys")
        Container(zkclient, "packages/zkool-client", "TypeScript + graphql-codegen", "Cliente isolado do zkool_graphql, com tipos gerados do schema")
        Container(settle, "packages/settlement", "TypeScript", "Interface SettlementAdapter + implementação NearIntentsAdapter")
        Container(shared, "packages/shared", "TypeScript + Zod", "Tipos e schemas de validação compartilhados")
        Container(contracts, "contracts/", "Solidity + Foundry", "Contrato de recibo na BSC testnet")
    }

    Container_Ext(zkool, "zkool_graphql", "Rust + Juniper + Warp", "GraphQL em :8000 (POST /graphql, WS /subscriptions)")
    Container_Ext(oneclick, "1Click API", "HTTPS", "https://1click.chaindefuser.com")
    Container_Ext(merchHook, "Backend do Comerciante", "HTTPS", "Webhook receptor")

    Rel(merchant, web, "Usa")
    Rel(buyer, web, "Usa (público)")
    Rel(web, api, "HTTPS REST + SSE")
    Rel(api, db, "SQL (pg)")
    Rel(api, zkclient, "Importa")
    Rel(zkclient, zkool, "GraphQL queries/mutations + WebSocket subscription")
    Rel(api, settle, "Importa")
    Rel(settle, oneclick, "HTTPS")
    Rel(api, contracts, "Emite recibo via RPC")
    Rel(api, merchHook, "Webhook HMAC")
    Rel(shared, api, "Schemas Zod")
    Rel(shared, web, "Schemas Zod")
```

---

## Nível 3 — Componentes (apps/api)

```mermaid
C4Component
    title apps/api — Componentes

    Container(api, "apps/api", "Fastify")

    Component(invoiceModule, "invoice/", "TS", "Criação, consulta, expiração de invoices; máquina de estados")
    Component(paymentModule, "payment/", "TS", "Detecção de pagamento, validação de valor, confirmações")
    Component(notificationModule, "notification/", "TS", "SSE para interface + webhooks HMAC com retry/backoff")
    Component(settlementModule, "settlement/", "TS", "Orquestra liquidação via SettlementAdapter")
    Component(receiptModule, "receipt/", "TS", "Emite recibo on-chain via contrato BSC")
    Component(merchantModule, "merchant/", "TS", "Autenticação JWT, autorização por recurso, webhooks config")
    Component(eventStore, "events/", "TS", "Event store append-only para auditoria")
    Component(scheduler, "scheduler/", "TS", "Expiração de invoices, retry de webhooks, polling de swap")

    ContainerDb(db, "PostgreSQL", "", "Persistência")
    Container(zkclient, "packages/zkool-client", "", "Cliente GraphQL")
    Container(settle, "packages/settlement", "", "Adapter de liquidação")

    Rel(invoiceModule, db, "Persiste invoices")
    Rel(paymentModule, zkclient, "Recebe eventos Tx/Block")
    Rel(paymentModule, db, "Persiste payments")
    Rel(paymentModule, invoiceModule, "Transições de estado")
    Rel(notificationModule, db, "Persiste deliveries")
    Rel(settlementModule, settle, "Chama adapter")
    Rel(receiptModule, db, "Registra recibo")
    Rel(merchantModule, db, "Persiste merchants/webhooks")
    Rel(scheduler, invoiceModule, "Expira invoices")
```

### Responsabilidade única por componente

| Componente      | Responsabilidade                                              | Não faz                                                               |
| --------------- | ------------------------------------------------------------- | --------------------------------------------------------------------- |
| `invoice/`      | Ciclo de vida do invoice e transições de estado               | Chamar zkool_graphql diretamente (recebe endereço via porta injetada) |
| `payment/`      | Interpretar eventos da subscription e validar valor/recebedor | Decidir liquidação                                                    |
| `notification/` | Entregar eventos aos canais (SSE, webhook)                    | Validar valor ou tocar banco de invoices além de marcar entregas      |
| `settlement/`   | Estado do swap e chamadas ao adapter                          | Assinar transações ZEC                                                |
| `receipt/`      | Escrever recibo no contrato BSC                               | Interpretar pagamento                                                 |
| `merchant/`     | Identidade, autorização, configuração de webhooks             | Conhecer invoices                                                     |
| `events/`       | Registro append-only                                          | Editar/deletar eventos                                                |
| `scheduler/`    | Trabalhos periódicos (expiração, retry, polling)              | Lógica de negócio                                                     |

---

## Regras arquiteturais

1. **O navegador nunca acessa zkool_graphql ou chaves.** Todo acesso passa por apps/api.
2. `packages/zkool-client` é o único pacote que conhece o schema GraphQL do zkool (troca futura isolada).
3. `packages/settlement` é o único pacote que conhece a API da 1Click (adapter interface).
4. Dependência sempre na direção: `apps/api` → `packages/*` → nada (sem ciclos).
5. Toda entrada externa passa por schema Zod antes de atingir lógica de negócio.
6. Toda transição de estado é registrada no event store (append-only) na mesma transação SQL.
