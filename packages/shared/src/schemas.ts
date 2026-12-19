import { z } from 'zod';

/** Valid invoice statuses — mirrors the state machine in docs/fase1/maquina_estados.md. */
export const INVOICE_STATUSES = [
  'CREATED',
  'AWAITING_PAYMENT',
  'PAYMENT_DETECTED',
  'CONFIRMING',
  'PAID',
  'SETTLEMENT_PENDING',
  'SETTLED',
  'UNDERPAID',
  'OVERPAID',
  'EXPIRED',
  'FAILED',
] as const;

export const invoiceStatusSchema = z.enum(INVOICE_STATUSES);
export type InvoiceStatus = z.infer<typeof invoiceStatusSchema>;

/** Terminal statuses accept no outgoing transitions. */
export const TERMINAL_STATUSES: readonly InvoiceStatus[] = ['SETTLED', 'EXPIRED', 'FAILED'];

export const createInvoiceInputSchema = z.object({
  amountZec: z.number().positive().max(21000000),
  currencyTarget: z.enum(['USDC', 'USDT', 'BNB']),
  amountTarget: z.number().positive(),
  /** Hours; business rule BN-001: 1h..720h. */
  expiresInSeconds: z.number().int().min(3600).max(30 * 24 * 3600).default(24 * 3600),
  confirmationsRequired: z.number().int().min(1).max(100).default(10),
});
export type CreateInvoiceInput = z.infer<typeof createInvoiceInputSchema>;

/** Amount tolerance, business rule BN-002: ±1%. */
export const VALUE_TOLERANCE_BPS = 100;

export const amountDivergenceSchema = z.object({
  expected: z.string(),
  received: z.string(),
  /** 'UNDERPAID' | 'OVERPAID' | 'OK' */
  verdict: z.enum(['UNDERPAID', 'OVERPAID', 'OK']),
});

/** Webhook payload envelope (docs/fase1/catalogo_eventos.md). */
export const webhookEnvelopeSchema = z.object({
  eventId: z.string().uuid(),
  invoiceId: z.string().uuid(),
  type: z.string(),
  createdAt: z.string().datetime(),
  payload: z.record(z.unknown()),
});
export type WebhookEnvelope = z.infer<typeof webhookEnvelopeSchema>;
