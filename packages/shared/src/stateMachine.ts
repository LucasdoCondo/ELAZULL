import { type InvoiceStatus, TERMINAL_STATUSES } from './schemas.js';
import { type Result, err, ok } from './result.js';

/**
 * State machine — single source of truth for invoice transitions.
 * The table matches docs/fase1/maquina_estados.md exactly; the database CHECK
 * constraint is the second line of defense, never the first.
 */
export type DomainEvent =
  | { kind: 'addressAssigned' }
  | { kind: 'paymentDetected' }
  | { kind: 'confirmationProgress' }
  | { kind: 'paid' }
  | { kind: 'expired' }
  | { kind: 'manualExpire' };

const TRANSITIONS: ReadonlyMap<InvoiceStatus, readonly InvoiceStatus[]> = new Map([
  ['CREATED', ['AWAITING_PAYMENT', 'EXPIRED']],
  ['AWAITING_PAYMENT', ['PAYMENT_DETECTED', 'UNDERPAID', 'OVERPAID', 'EXPIRED']],
  ['PAYMENT_DETECTED', ['CONFIRMING', 'UNDERPAID', 'OVERPAID', 'EXPIRED']],
  ['CONFIRMING', ['PAID', 'UNDERPAID', 'EXPIRED']],
  ['UNDERPAID', ['PAID', 'EXPIRED']],
  ['OVERPAID', ['PAID', 'EXPIRED']],
  ['PAID', ['SETTLEMENT_PENDING', 'FAILED']],
  ['SETTLEMENT_PENDING', ['SETTLED', 'FAILED']],
]);

export type TransitionError =
  | { code: 'TERMINAL_STATE'; from: InvoiceStatus }
  | { code: 'INVALID_TRANSITION'; from: InvoiceStatus; to: InvoiceStatus };

export function nextStatus(
  from: InvoiceStatus,
  to: InvoiceStatus,
): Result<InvoiceStatus, TransitionError> {
  if (TERMINAL_STATUSES.includes(from)) {
    return err({ code: 'TERMINAL_STATE', from });
  }
  const allowed = TRANSITIONS.get(from);
  if (allowed === undefined) {
    return err({ code: 'TERMINAL_STATE', from });
  }
  if (!allowed.includes(to)) {
    return err({ code: 'INVALID_TRANSITION', from, to });
  }
  return ok(to);
}

export function allowedTargets(from: InvoiceStatus): readonly InvoiceStatus[] {
  return TRANSITIONS.get(from) ?? [];
}
