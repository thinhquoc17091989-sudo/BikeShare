// @doppel:begin block=pricing req=R4 design=bike-share/riding
import test from 'node:test';
import assert from 'node:assert/strict';
import { computeFare } from '../src/pricing.js';

const min = (n) => n * 60000;

// @doppel:req R4 -- first 30 minutes included
test('30 minutes or less is free', () => {
  assert.equal(computeFare({ durationMs: min(30) }), 0);
  assert.equal(computeFare({ durationMs: 1000 }), 0);
});

// @doppel:req R4 -- 0.15 EUR per started minute after 30
test('each started minute after 30 costs 15 cents', () => {
  assert.equal(computeFare({ durationMs: min(30) + 1 }), 15);
  assert.equal(computeFare({ durationMs: min(40) }), 150);
});

// @doppel:req R4 -- day cap of 12 EUR
test('fare is capped at 12 EUR per day', () => {
  assert.equal(computeFare({ durationMs: min(500) }), 1200);
  assert.equal(computeFare({ durationMs: min(60), dayTotalCents: 1000 }), 200);
  assert.equal(computeFare({ durationMs: min(60), dayTotalCents: 1200 }), 0);
});
// @doppel:end block=pricing
