# Modelo de Dados — Elazull

**Versão:** 1.0
**Fase:** Fase 2 — Arquitetura e Modelagem de Ameaças
**Idioma:** Português do Brasil (identificadores em inglês)

---

## Diagrama Entidade-Relacionamento

```mermaid
erDiagram
    merchants ||--o{ invoices : "cria"
    merchants ||--o{ webhook_endpoints : "configura"
    invoices ||--o{ payments : "recebe"
    invoices ||--o{ invoice_events : "registra"
    invoices ||--o| settlements : "liquida"
    payments ||--o{ payment_observations : "observado"
    webhook_endpoints ||--o{ webhook_deliveries : "entrega"

    merchants {
        uuid id PK
        varchar name
        varchar api_key_hash
        uuid zkool_account_id
        timestamptz created_at
    }

    invoices {
        uuid id PK
        uuid merchant_id FK
        varchar status
        numeric amount_zec
        varchar currency_target
        numeric amount_target
        varchar zec_address
        varchar zec_address_diversifier_index
        int confirmations_required
        timestamptz expires_at
        timestamptz created_at
        timestamptz updated_at
    }

    payments {
        uuid id PK
        uuid invoice_id FK
        varchar txid
        numeric amount_zec
        varchar status
        timestamptz detected_at
        timestamptz confirmed_at
    }

    payment_observations {
        uuid id PK
        uuid payment_id FK
        varchar kind
        jsonb payload
        timestamptz observed_at
    }

    invoice_events {
        bigserial id PK
        uuid invoice_id FK
        varchar event_type
        jsonb payload
        timestamptz created_at
    }

    settlements {
        uuid id PK
        uuid invoice_id FK "unique"
        varchar swap_id
        varchar status
        varchar deposit_address
        varchar destination_asset
        numeric amount_in
        numeric amount_out
        varchar bsc_tx_hash
        jsonb provider_snapshot
        timestamptz created_at
        timestamptz completed_at
    }

    webhook_endpoints {
        uuid id PK
        uuid merchant_id FK
        varchar url
        varchar secret_hash
        boolean active
        timestamptz created_at
    }

    webhook_deliveries {
        bigserial id PK
        uuid webhook_endpoint_id FK
        uuid invoice_id FK
        varchar event_id
        int attempts
        varchar status
        timestamptz next_retry_at
        timestamptz created_at
    }

    idempotency_keys {
        varchar key PK
        uuid merchant_id FK
        varchar scope
        uuid resource_id
        timestamptz created_at
    }
```

---

## DDL (PostgreSQL)

```sql
CREATE TABLE merchants (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(120) NOT NULL,
    api_key_hash    CHAR(64) NOT NULL UNIQUE,          -- SHA-256 da api key; nunca a chave
    zkool_account_id INTEGER,                           -- id da conta no zkool_graphql
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE invoices (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    merchant_id         UUID NOT NULL REFERENCES merchants(id),
    status              VARCHAR(24) NOT NULL DEFAULT 'CREATED',
    amount_zec          NUMERIC(20,8) NOT NULL CHECK (amount_zec > 0),
    currency_target     VARCHAR(8) NOT NULL,            -- USDC | USDT | BNB
    amount_target       NUMERIC(24,8) NOT NULL CHECK (amount_target > 0),
    zec_address         VARCHAR(120),                   -- preenchido em AWAITING_PAYMENT
    diversifier_index   NUMERIC,                        -- rastreia qual endereço derivado
    confirmations_required INT NOT NULL DEFAULT 10,
    expires_at          TIMESTAMPTZ NOT NULL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT invoice_status_valid CHECK (status IN
        ('CREATED','AWAITING_PAYMENT','PAYMENT_DETECTED','CONFIRMING','PAID',
         'SETTLEMENT_PENDING','SETTLED','UNDERPAID','OVERPAID','EXPIRED','FAILED'))
);
CREATE INDEX idx_invoices_merchant   ON invoices(merchant_id, created_at DESC);
CREATE INDEX idx_invoices_status     ON invoices(status) WHERE status NOT IN ('EXPIRED','FAILED','SETTLED');
CREATE INDEX idx_invoices_expires    ON invoices(expires_at) WHERE status IN ('CREATED','AWAITING_PAYMENT');
CREATE INDEX idx_invoices_address    ON invoices(zec_address) WHERE zec_address IS NOT NULL;

CREATE TABLE payments (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id      UUID NOT NULL REFERENCES invoices(id),
    txid            VARCHAR(64) NOT NULL,
    amount_zec      NUMERIC(20,8) NOT NULL,
    status          VARCHAR(20) NOT NULL DEFAULT 'DETECTED',
    detected_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    confirmed_at    TIMESTAMPTZ,
    UNIQUE (invoice_id, txid)                           -- idempotência por txid
);

CREATE TABLE payment_observations (
    id          BIGSERIAL PRIMARY KEY,
    payment_id  UUID NOT NULL REFERENCES payments(id),
    kind        VARCHAR(20) NOT NULL,                   -- MEMPOOL | CONFIRMATION | BLOCK
    payload     JSONB NOT NULL,
    observed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE invoice_events (
    id          BIGSERIAL PRIMARY KEY,
    invoice_id  UUID NOT NULL REFERENCES invoices(id),
    event_type  VARCHAR(40) NOT NULL,                   -- ex: payment.paid
    payload     JSONB NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
    -- APPEND-ONLY: sem UPDATE/DELETE; revoked por revogação de permissão no banco
);
CREATE INDEX idx_events_invoice ON invoice_events(invoice_id, id);

CREATE TABLE settlements (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id         UUID NOT NULL UNIQUE REFERENCES invoices(id),
    swap_id            VARCHAR(64),
    status             VARCHAR(24) NOT NULL DEFAULT 'PENDING',
    deposit_address    VARCHAR(120),
    destination_asset  VARCHAR(40) NOT NULL,            -- nep141:zec.omft.near -> bsc usdc etc
    amount_in          NUMERIC(24,8),
    amount_out         NUMERIC(24,8),
    bsc_tx_hash        VARCHAR(80),
    provider_snapshot  JSONB,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at       TIMESTAMPTZ,
    CONSTRAINT settlement_status_valid CHECK (status IN
        ('PENDING','QUOTED','DEPOSITED','PROCESSING','SETTLED','REFUNDED','FAILED'))
);

CREATE TABLE webhook_endpoints (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    merchant_id UUID NOT NULL REFERENCES merchants(id),
    url         TEXT NOT NULL,
    secret_hash CHAR(64) NOT NULL,                      -- hash do segredo HMAC; segredo entregue uma vez
    active      BOOLEAN NOT NULL DEFAULT true,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE webhook_deliveries (
    id                   BIGSERIAL PRIMARY KEY,
    webhook_endpoint_id  UUID NOT NULL REFERENCES webhook_endpoints(id),
    invoice_id           UUID NOT NULL REFERENCES invoices(id),
    event_id             UUID NOT NULL,                 -- idempotência de entrega
    attempts             INT NOT NULL DEFAULT 0,
    status               VARCHAR(16) NOT NULL DEFAULT 'PENDING', -- PENDING|OK|DEAD
    next_retry_at        TIMESTAMPTZ,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (webhook_endpoint_id, event_id)
);

CREATE TABLE idempotency_keys (
    key         VARCHAR(80) PRIMARY KEY,
    merchant_id UUID NOT NULL REFERENCES merchants(id),
    scope       VARCHAR(40) NOT NULL,                   -- invoice.create | webhook.send | receipt.issue
    resource_id UUID,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

---

## Regras de integridade

| Regra                                         | Implementação                                                                                 |
| --------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Um invoice tem no máximo uma liquidação       | `settlements.invoice_id UNIQUE`                                                               |
| Idempotência de pagamento por (invoice, txid) | `UNIQUE (invoice_id, txid)` em `payments`                                                     |
| Idempotência de entrega de webhook            | `UNIQUE (webhook_endpoint_id, event_id)`                                                      |
| Estados válidos                               | `CHECK` constraints — a máquina de estados vive no código, o banco rejeita estados inválidos  |
| Event store append-only                       | Sem `UPDATE`/`DELETE`; usuário do banco da API tem apenas `INSERT/SELECT` em `invoice_events` |
| Transações multi-tabela                       | Mudança de estado + evento + payment sempre na mesma transação SQL                            |
| Sem dados sensíveis                           | `api_key_hash` e `secret_hash` armazenam apenas SHA-256; nada de seeds ou chaves privadas     |
