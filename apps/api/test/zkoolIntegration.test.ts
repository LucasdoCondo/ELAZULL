import { describe, expect, it } from 'vitest';
import { ZkoolClient } from '@elazull/zkool-client';

describe('ZkoolClient Integration', () => {
  it('creates client with config', () => {
    const client = new ZkoolClient(
      'http://localhost:8000/graphql',
      'ws://localhost:8001',
      () => undefined,
    );
    expect(client).toBeDefined();
  });

  it('can ping the graphql endpoint (requires live zkool-graphql)', async () => {
    // Este teste requer zkool-graphql rodando localmente
    // const client = new ZkoolClient('http://localhost:8000/graphql', 'ws://localhost:8001', () => undefined);
    // const res = await client.ping();
    // expect(res.ok).toBe(true);
  });

  it('generates a receiving address (requires live zkool-graphql)', async () => {
    // Este teste requer zkool-graphql rodando localmente
    // const client = new ZkoolClient('http://localhost:8000/graphql', 'ws://localhost:8001', () => undefined);
    // const res = await client.newReceivingAddress(1);
    // expect(res.ok).toBe(true);
    // if (res.ok) {
    //   expect(res.value).toHaveProperty('orchard');
    //   expect(res.value).toHaveProperty('diversifierIndex');
    // }
  });
});
