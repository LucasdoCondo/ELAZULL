# ADR-003 — Liquidação: interface SettlementAdapter com implementação NEAR Intents (1Click)

**Status:** Aceito
**Data:** 2026-12-19
**Fase:** 2

## Contexto

O comerciante paga em ZEC e recebe stablecoin/BNB. O provedor de swap deve ficar atrás de uma interface (adapter). Evidências da Fase 0: o zkool2 usa a API 1Click (`https://1click.chaindefuser.com`) com `ZEC_ASSET = "nep141:zec.omft.near"`, cotação via `POST /v0/quote`, status via `GET /v0/status` e notificação de depósito via `POST /v0/deposit/submit`.

## Decisão

Definir interface TypeScript `SettlementAdapter` em `packages/settlement` e implementar `NearIntentsAdapter`.

## Contrato (rascunho; versão final em `packages/settlement/src/types.ts`)

```ts
export interface SettlementAdapter {
  quote(req: QuoteRequest): Promise<Result<Quote, SettlementError>>;
  /** Returns the deposit address the buyer's merchant wallet must send ZEC to. */
  createDeposit(quote: Quote, deadline: string): Promise<Result<DepositInfo, SettlementError>>;
  getStatus(deposit: DepositInfo): Promise<Result<SwapStatus, SettlementError>>;
  notifyDeposit(deposit: DepositInfo, txHash: string): Promise<Result<void, SettlementError>>;
}
```

## Justificativa

- Fluxo confirmado no código do zkool2: quote → deposit address → enviar ZEC → submit → poll status (`PENDING_DEPOSIT → PROCESSING → SUCCESS | REFUNDED | FAILED`).
- Valores são strings inteiras em base units; slippage em bps (0–10000); deadline RFC 3339.
- `NEAR_INTENTS_API_KEY` via variável de ambiente.

## ASSUNÇÕES

1. **BNB como `destination_asset`:** o código confirma `usdt` como exemplo; suporte a BSC/BNB será verificado contra `GET /v0/tokens` na Fase 4 (S5). Plano B: liquidar para USDC/USDT (confirmado) e deixar BNB no roadmap.
2. **Quem envia o ZEC para o deposit address:** a carteira do merchant no zkool_graphql chama a mutation `pay`; o Elazull orquestra via GraphQL, nunca assina nada.

## Consequências

- Trocar de provedor = nova implementação de `SettlementAdapter`, zero mudança em `apps/api`.
- Polling de status no scheduler (a 1Click não oferece webhook público confirmado).
