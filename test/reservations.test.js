// @doppel:begin block=reservations req=R3,R17 design=bike-share/riding
import test from 'node:test';
import assert from 'node:assert/strict';
import { DockNetwork } from '../src/dock-network.js';
import { ReservationSettings } from '../src/reservation-settings.js';
import { Reservations, RESERVATION_MS } from '../src/reservations.js';

function setup() {
  const clock = { t: 0 };
  const dockNetwork = new DockNetwork({ docks: 1, slotsPerDock: 3 });
  dockNetwork.placeBike('D1', 'B1');
  const reservationSettings = new ReservationSettings({ dockNetwork });
  const reservations = new Reservations({ dockNetwork, reservationSettings, now: () => clock.t });
  return { clock, dockNetwork, reservations, reservationSettings };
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
// @doppel:req R17 -- hold lasts the dock's minutes, read when the reservation is made
test('hold uses the dock setting and keeps its expiry when the setting changes', () => {
  const { reservations, reservationSettings, clock } = setup();
  reservationSettings.set('D1', 5);
  const r = reservations.reserve({ memberId: 'M1', dockId: 'D1' });
  assert.equal(r.reservation.expiresAt, 5 * 60 * 1000);
  reservationSettings.set('D1', 60);
  clock.t = 5 * 60 * 1000;
  assert.equal(reservations.consume({ memberId: 'M1', dockId: 'D1' }).status, 'none');
});

// @doppel:end block=reservations
