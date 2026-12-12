// @doppel:begin block=reservations req=R3 design=bike-share/riding
import test from 'node:test';
import assert from 'node:assert/strict';
import { DockNetwork } from '../src/dock-network.js';
import { Reservations, RESERVATION_MS } from '../src/reservations.js';

function setup() {
  const clock = { t: 0 };
  const dockNetwork = new DockNetwork({ docks: 1, slotsPerDock: 3 });
  dockNetwork.placeBike('D1', 'B1');
  const reservations = new Reservations({ dockNetwork, now: () => clock.t });
  return { clock, dockNetwork, reservations };
}

// @doppel:req R3 -- reserve a bike for 15 minutes
test('reserve holds a bike for 15 minutes', () => {
  const { reservations, dockNetwork } = setup();
  const r = reservations.reserve({ memberId: 'M1', dockId: 'D1' });
  assert.equal(r.ok, true);
  assert.equal(RESERVATION_MS, 15 * 60 * 1000);
  assert.equal(r.reservation.expiresAt, RESERVATION_MS);
  assert.equal(dockNetwork.findBike('D1'), null);
});

// @doppel:req R3 -- other members cannot unlock a reserved bike
test('another member is refused the reserved bike; the owner gets it', () => {
  const { reservations } = setup();
  reservations.reserve({ memberId: 'M1', dockId: 'D1' });
  assert.equal(reservations.consume({ memberId: 'M2', dockId: 'D1', bikeId: 'B1' }).status, 'reserved-by-other');
  assert.deepEqual(reservations.consume({ memberId: 'M1', dockId: 'D1' }), { status: 'own', bikeId: 'B1' });
  assert.equal(reservations.consume({ memberId: 'M1', dockId: 'D1' }).status, 'none');
});

// @doppel:req R3 -- an unused reservation expires
test('reservation expires after 15 minutes', () => {
  const { reservations, dockNetwork, clock } = setup();
  reservations.reserve({ memberId: 'M1', dockId: 'D1' });
  clock.t = RESERVATION_MS;
  assert.equal(reservations.consume({ memberId: 'M2', dockId: 'D1', bikeId: 'B1' }).status, 'none');
  assert.equal(dockNetwork.findBike('D1'), 'B1');
});

// @doppel:req R3 -- no bike, no reservation
test('reserve fails when no bike is free', () => {
  const { reservations } = setup();
  reservations.reserve({ memberId: 'M1', dockId: 'D1' });
  assert.equal(reservations.reserve({ memberId: 'M2', dockId: 'D1' }).ok, false);
});
// @doppel:end block=reservations
