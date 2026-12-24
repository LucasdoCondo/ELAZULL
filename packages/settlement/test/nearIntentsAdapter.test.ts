import { describe, expect, it } from 'vitest';
import type { FetchLike } from '../src/types.js';
import { NearIntentsAdapter } from '../src/nearIntentsAdapter.js';

const quoteJson = JSON.stringify({
  quote: {
    depositAddress: 'zk-deposit-addr',
    depositMemo: null,
    amountIn: '100000000',
    amountOut: '150000000',
    minAmountOut: '148000000',
    deadline: '2027-01-01T00:00:00Z',
    timeEstimate: 600,
  },
});

function makeAdapter(body: string, status = 200): NearIntentsAdapter {
  const fakeFetch: FetchLike = () =>
    Promise.resolve(
      new Response(body, { status, headers: { 'content-type': 'application/json' } }),
    );
  return new NearIntentsAdapter('https://1click.test', 'key', false, fakeFetch);
}

describe('NearIntentsAdapter', () => {
  it('parses a quote response', async () => {
    const adapter = makeAdapter(quoteJson);
    const res = await adapter.quote({
      originAsset: 'nep141:zec.omft.near',
      destinationAsset: 'bsc-usdc',
      amount: '100000000',
      slippageToleranceBps: 100,
      recipient: '0xabc',
      refundTo: 'zk-refund',
      deadline: '2027-01-01T00:00:00Z',
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.depositAddress).toBe('zk-deposit-addr');
      expect(res.value.amountOut).toBe('150000000');
    }
  });

  it('maps provider statuses to phases', async () => {
    const adapter = makeAdapter(JSON.stringify({ status: 'PROCESSING', swapDetails: {} }));
    const res = await adapter.getStatus({
      depositAddress: 'x',
      depositMemo: null,
      rawResponse: '{}',
    });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.value.phase).toBe('PROCESSING');
  });

  it('surfaces HTTP errors as typed failures', async () => {
    const adapter = makeAdapter('{"message":"Amount is too low"}', 400);
    const res = await adapter.quote({
      originAsset: 'nep141:zec.omft.near',
      destinationAsset: 'bsc-usdc',
      amount: '1',
      slippageToleranceBps: 100,
      recipient: '0xabc',
      refundTo: 'zk-refund',
      deadline: '2027-01-01T00:00:00Z',
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe('HTTP');
      expect(res.error.status).toBe(400);
    }
  });

  it('rejects dry quotes at createDeposit', async () => {
    const adapter = makeAdapter('{}');
    const res = await adapter.createDeposit({
      depositAddress: null,
      depositMemo: null,
      amountIn: '1',
      amountOut: '1',
      minAmountOut: null,
      deadline: null,
      timeEstimateSeconds: null,
    });
    expect(res.ok).toBe(false);
  });
});
