# Contratos entre Módulos — Elazull

**Versão:** 1.0
**Fase:** Fase 2 — Arquitetura e Modelagem de Ameaças
**Idioma:** Português do Brasil (código em inglês)

---

## Direção de dependências (sem ciclos)

```
apps/api ──────▶ packages/shared, packages/zkool-client, packages/settlement
apps/web ──────▶ packages/shared
packages/zkool-client ──▶ (nenhum pacote interno; só graphql-codegen + zod)
packages/settlement ────▶ packages/shared
packages/shared ────────▶ (nada)
```

## 1. Porta de carteira (`packages/zkool-client`)

A API não conhece GraphQL; conhece esta interface:

```ts
/** Porta de carteira. Implementação: zkool_graphql. */
export interface WalletPort {
  /** Health check do servidor GraphQL. */
  ping(): Promise<Result<void, WalletError>>;
  /** Deriva o próximo endereço recebedor (shielded) da conta. */
  newReceivingAddress(accountId: number): Promise<Result<ReceivingAddress, WalletError>>;
  /** Stream de eventos de pagamento (Tx) e blocos (Block) da conta. */
  streamAccountEvents(accountId: number): AsyncIterable<WalletEvent>;
  /** Envia ZEC (blindado) para um endereço — usado na liquidação para o deposit address. */
  pay(params: PayParams): Promise<Result<TxId, WalletError>>;
}

export type WalletEvent =
  | {
      kind: 'tx';
      txid: string;
      notes: Array<{ address: string; value: string; memo: string | null }>;
    }
  | { kind: 'block'; height: number };
```

- Tipos GraphQL gerados com graphql-codegen a partir do schema real (`POST /graphql` → introspection).
- Erros tipados com `Result<T, E>` — nunca throw de strings.

## 2. Porta de liquidação (`packages/settlement`)

Ver ADR-003 para o contrato completo. Pontos-chave:

```ts
export interface SettlementAdapter {
  quote(req: QuoteRequest): Promise<Result<Quote, SettlementError>>;
  createDeposit(quote: Quote, deadline: string): Promise<Result<DepositInfo, SettlementError>>;
  getStatus(deposit: DepositInfo): Promise<Result<SwapStatus, SettlementError>>;
  notifyDeposit(deposit: DepositInfo, txHash: string): Promise<Result<void, SettlementError>>;
}
```

## 3. Contrato interno da máquina de estados (`apps/api/src/invoice`)

```ts
/** Toda transição passa por aqui; valida origem→destino contra a tabela da Fase 1. */
export interface InvoiceStateMachine {
  apply(
    invoice: InvoiceRow,
    event: DomainEvent,
  ): Result<{ next: InvoiceStatus; effects: Effect[] }, TransitionError>;
}

export type DomainEvent =
  | { kind: 'addressAssigned'; address: string; diversifierIndex: string }
  | { kind: 'paymentDetected'; txid: string; amountZec: string }
  | { kind: 'confirmationProgress'; confirmations: number }
  | { kind: 'paid' }
  | { kind: 'expired' }
  | { kind: 'manualExpire' };

export type Effect =
  | { kind: 'persistPayment'; txid: string; amountZec: string }
  | { kind: 'emitEvent'; eventType: string; payload: Record<string, unknown> }
  | { kind: 'startSettlement' };
```

## 4. Barramento de notificação (`apps/api/src/notification`)

```ts
export interface NotificationBus {
  /** Publica evento: grava delivery rows e empurra via SSE; webhooks ficam a cargo do scheduler. */
  publish(event: {
    invoiceId: string;
    type: string;
    payload: Record<string, unknown>;
  }): Promise<void>;
  /** Stream SSE assinado (dashboard) ou público por invoice (checkout). */
  subscribe(
    filter: { merchantId?: string; invoiceId?: string },
    lastEventId?: bigint,
  ): AsyncIterable<StreamEvent>;
}
```

## 5. Regras de convivência

| Regra                                | Detalhe                                                                                      |
| ------------------------------------ | -------------------------------------------------------------------------------------------- |
| Zod na fronteira                     | Toda resposta do zkool_graphql e da 1Click é validada com Zod antes de virar tipo de domínio |
| Result, não throw                    | Falhas de domínio são `Result` tipado; exceções só para bugs de programação                  |
| Transação única                      | `apply()` + efeitos de persistência + event store em uma transação SQL                       |
| requestId                            | Todo efeito assíncrono carrega o `requestId`/`eventId` para correlação em logs               |
| Sem lógica de negócio em controllers | Controllers Fastify só validam entrada, chamam o módulo do domínio e mapeiam resposta HTTP   |
