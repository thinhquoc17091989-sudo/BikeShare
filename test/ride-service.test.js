// @doppel:begin block=ride-service req=R2,R3,R15 design=bike-share/riding
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from '../src/http-api.js';

function setup() {
  const clock = { t: Date.UTC(2025, 0, 1, 10) };
  const charges = [];
  const app = buildApp({ now: () => clock.t, gateway: { async charge(c) { charges.push(c); } } });
  app.dockNetwork.placeBike('D1', 'B1');
  app.dockNetwork.placeBike('D1', 'B2');
  app.billing.registerMember('M1', 'C1');
  app.billing.registerMember('M2', 'C2');
  return { ...app, clock, charges };
}

// @doppel:req R2 -- unlock, ride, return at another dock, and be charged
test('unlock, ride and return charges the ride', async () => {
  const { rideService, dockNetwork, clock, charges } = setup();
  const u = rideService.unlock({ memberId: 'M1', dockId: 'D1' });
  assert.equal(u.accepted, true);
  assert.equal(dockNetwork.status('D1').bikes, 1);
  clock.t += 40 * 60000;
  const r = await rideService.end({ rideId: u.rideId, dockId: 'D2' });
  assert.equal(r.accepted, true);
  assert.equal(r.fareCents, 150);
  assert.equal(charges.length, 1);
  assert.equal(dockNetwork.status('D2').bikes, 1);
});

// @doppel:req R2 -- a card is needed to unlock
test('unlock needs a member with a card', () => {
  const { rideService } = setup();
  assert.equal(rideService.unlock({ memberId: 'nobody', dockId: 'D1' }).accepted, false);
});

// @doppel:req R2 -- a return needs a free slot
test('return is refused at a full dock', async () => {
  const { rideService, dockNetwork } = setup();
  const u = rideService.unlock({ memberId: 'M1', dockId: 'D1' });
  for (let i = 0; i < 20; i++) dockNetwork.placeBike('D3', `X${i}`);
  const r = await rideService.end({ rideId: u.rideId, dockId: 'D3' });
  assert.equal(r.accepted, false);
  assert.equal(r.reason, 'no free slot');
});

// @doppel:req R2 -- a failed lock keeps the ride open
test('failed lock keeps the ride open; retry succeeds', async () => {
  const { rideService } = setup();
  const u = rideService.unlock({ memberId: 'M1', dockId: 'D1' });
  assert.equal((await rideService.end({ rideId: u.rideId, dockId: 'D2', lockOk: false })).accepted, false);
  assert.equal((await rideService.end({ rideId: u.rideId, dockId: 'D2' })).accepted, true);
});

// @doppel:req R3 -- a bike reserved by another member is refused
test('reserved bike is refused to others and given to the reserver', () => {
  const { rideService, reservations } = setup();
  reservations.reserve({ memberId: 'M1', dockId: 'D1' });
  const other = rideService.unlock({ memberId: 'M2', dockId: 'D1', bikeId: 'B1' });
  assert.equal(other.accepted, false);
  const own = rideService.unlock({ memberId: 'M1', dockId: 'D1' });
  assert.equal(own.accepted, true);
  assert.equal(own.bikeId, 'B1');
});
// @doppel:req R15 -- the battery level of a returned bike reaches Dock network when the lock succeeds
test('return passes the battery level to Dock network', async () => {
  const { rideService, dockNetwork } = setup();
  const u = rideService.unlock({ memberId: 'M1', dockId: 'D1' });
  await rideService.end({ rideId: u.rideId, dockId: 'D2', lockOk: false, battery: 10 });
  assert.equal(dockNetwork.status('D2').lowBattery, 0);
  const r = await rideService.end({ rideId: u.rideId, dockId: 'D2', battery: 10 });
  assert.equal(r.accepted, true);
  assert.equal(dockNetwork.status('D2').lowBattery, 1);
});
// @doppel:end block=ride-service
