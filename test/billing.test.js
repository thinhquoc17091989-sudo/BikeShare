// @doppel:begin block=billing req=R4,R5 design=bike-share/riding
import test from 'node:test';
import assert from 'node:assert/strict';
import { Billing } from '../src/billing.js';

const min = (n) => n * 60000;
const T0 = Date.UTC(2025, 0, 1, 10);

function setup(fail = false) {
  const charges = [];
  const gateway = {
    async charge(c) {
      if (fail) throw new Error('declined');
      charges.push(c);
    },
  };
  const billing = new Billing({ gateway });
  billing.registerMember('M1', 'CARD');
  return { billing, charges };
}

// @doppel:req R5 -- a ride is charged to the card through the gateway
test('charges the fare to the member card', async () => {
  const { billing, charges } = setup();
  const r = await billing.chargeRide({ memberId: 'M1', rideId: 'r1', startedAt: T0, endedAt: T0 + min(40) });
  assert.deepEqual(r, { charged: true, fareCents: 150 });
  assert.deepEqual(charges, [{ card: 'CARD', amountCents: 150, rideId: 'r1' }]);
});

// @doppel:req R4 -- rides within the included time cost nothing and are not sent to the gateway
test('free ride is not charged', async () => {
  const { billing, charges } = setup();
  const r = await billing.chargeRide({ memberId: 'M1', rideId: 'r1', startedAt: T0, endedAt: T0 + min(10) });
  assert.equal(r.fareCents, 0);
  assert.equal(charges.length, 0);
});

// @doppel:req R4 -- the day total counts toward the cap
test('day cap applies across rides of the same day', async () => {
  const { billing } = setup();
  await billing.chargeRide({ memberId: 'M1', rideId: 'r1', startedAt: T0, endedAt: T0 + min(500) });
  const r = await billing.chargeRide({ memberId: 'M1', rideId: 'r2', startedAt: T0, endedAt: T0 + min(100) });
  assert.equal(r.fareCents, 0);
});

// @doppel:req R5 -- a gateway failure is reported, not counted
test('gateway failure is reported and not added to the day total', async () => {
  const { billing } = setup(true);
  const r = await billing.chargeRide({ memberId: 'M1', rideId: 'r1', startedAt: T0, endedAt: T0 + min(40) });
  assert.equal(r.charged, false);
  assert.equal(billing.accounts.get('M1').dayTotals.size, 0);
});
// @doppel:end block=billing
