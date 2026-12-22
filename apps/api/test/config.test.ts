import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';

const validEnv = {
  DATABASE_URL: 'postgresql://elazull:x@localhost:5432/elazull',
  JWT_SECRET: 'a'.repeat(64),
  ZKOOL_GRAPHQL_URL: 'http://localhost:8000/graphql',
  ZKOOL_WS_URL: 'ws://localhost:8000/subscriptions',
  ZKOOL_ALLOW_UNAUTHENTICATED: 'true',
  ZKOOL_MERCHANT_ACCOUNT_ID: '1',
};

describe('boot configuration', () => {
  it('rejects boot with missing required variables', () => {
    expect(() => loadConfig({})).toThrowError(/refusing to start/);
  });

  it('rejects short JWT secrets', () => {
    expect(() => loadConfig({ ...validEnv, JWT_SECRET: 'short' })).toThrowError(
      /refusing to start/,
    );
  });

  it('accepts a valid minimal configuration', () => {
    const cfg = loadConfig(validEnv);
    expect(cfg.API_PORT).toBe(3000);
    expect(cfg.NEAR_INTENTS_BASE_URL).toBe('https://1click.chaindefuser.com');
  });
});
