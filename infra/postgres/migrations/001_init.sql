-- FASE 4 - S1: Schema inicial para invoices (sem foreign keys para simplificação inicial)
-- Em produção, usar migrations com versionamento (node-pg-migrate ou flyway)

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE merchants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    api_key_hash TEXT NOT NULL UNIQUE,
    zkool_account_id INTEGER,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE invoices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    merchant_id UUID NOT NULL REFERENCES merchants(id),
    status TEXT NOT NULL DEFAULT 'CREATED',
    amount_zec NUMERIC(20,8) NOT NULL CHECK (amount_zec > 0),
    currency_target TEXT NOT NULL,
    amount_target NUMERIC(24,8) NOT NULL CHECK (amount_target > 0),
    zec_address TEXT,
    diversifier_index INTEGER,
    confirmations_required INTEGER NOT NULL DEFAULT 10,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (status IN ('CREATED','AWAITING_PAYMENT','PAYMENT_DETECTED','CONFIRMING','PAID','SETTLEMENT_PENDING','SETTLED','UNDERPAID','OVERPAID','EXPIRED','FAILED'))
);

CREATE INDEX idx_invoices_merchant ON invoices(merchant_id, created_at DESC);
CREATE INDEX idx_invoices_expires ON invoices(expires_at) WHERE status IN ('CREATED','AWAITING_PAYMENT');
CREATE INDEX idx_invoices_address ON invoices(zec_address) WHERE zec_address IS NOT NULL;

CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_id UUID NOT NULL REFERENCES invoices(id),
    txid TEXT NOT NULL,
    amount_zec NUMERIC(20,8) NOT NULL,
    status TEXT NOT NULL DEFAULT 'DETECTED',
    detected_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    confirmed_at TIMESTAMPTZ,
    UNIQUE(invoice_id, txid)
);

CREATE TABLE invoice_events (
    id BIGSERIAL PRIMARY KEY,
    invoice_id UUID NOT NULL REFERENCES invoices(id),
    event_type TEXT NOT NULL,
    payload JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_events_invoice ON invoice_events(invoice_id, id);

CREATE TABLE webhooks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    merchant_id UUID NOT NULL REFERENCES merchants(id),
    url TEXT NOT NULL,
    secret_hash TEXT NOT NULL,
    active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE webhook_deliveries (
    id BIGSERIAL PRIMARY KEY,
    webhook_id UUID NOT NULL REFERENCES webhooks(id),
    event_id UUID NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'PENDING',
    next_retry_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(webhook_id, event_id)
);