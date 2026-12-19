import { describe, expect, it } from 'vitest';
import { allowedTargets, nextStatus } from '../src/stateMachine.js';
import { INVOICE_STATUSES, TERMINAL_STATUSES } from '../src/schemas.js';

describe('invoice state machine', () => {
  it('allows the happy path CREATED -> ... -> SETTLED', () => {
    expect(nextStatus('CREATED', 'AWAITING_PAYMENT').ok).toBe(true);
    expect(nextStatus('AWAITING_PAYMENT', 'PAYMENT_DETECTED').ok).toBe(true);
    expect(nextStatus('PAYMENT_DETECTED', 'CONFIRMING').ok).toBe(true);
    expect(nextStatus('CONFIRMING', 'PAID').ok).toBe(true);
    expect(nextStatus('PAID', 'SETTLEMENT_PENDING').ok).toBe(true);
    expect(nextStatus('SETTLEMENT_PENDING', 'SETTLED').ok).toBe(true);
  });

  it('rejects transitions out of terminal states', () => {
    for (const terminal of TERMINAL_STATUSES) {
      for (const target of INVOICE_STATUSES) {
        const r = nextStatus(terminal, target);
        expect(r.ok).toBe(false);
      }
    }
  });

  it('rejects skipping states (no orphan shortcuts)', () => {
    expect(nextStatus('CREATED', 'PAID').ok).toBe(false);
    expect(nextStatus('AWAITING_PAYMENT', 'SETTLED').ok).toBe(false);
    expect(nextStatus('CONFIRMING', 'SETTLEMENT_PENDING').ok).toBe(false);
  });

  it('every non-terminal status has at least one outgoing transition', () => {
    for (const s of INVOICE_STATUSES) {
      if (TERMINAL_STATUSES.includes(s) || s === 'PAID') continue;
      expect(allowedTargets(s).length).toBeGreaterThan(0);
    }
  });
});
