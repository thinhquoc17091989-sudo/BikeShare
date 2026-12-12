// @doppel:begin block=maintenance req=R1,R6,R7,R14 design=bike-share
import test from 'node:test';
import assert from 'node:assert/strict';
import { Maintenance } from '../src/maintenance.js';
import { buildApp } from '../src/http-api.js';

// @doppel:req R6 -- reports of broken slots and bikes are recorded
test('records slot and bike reports and rejects invalid ones', () => {
  const m = new Maintenance();
  assert.ok(m.report({ kind: 'slot', dockId: 'D1', slot: 2 }));
  assert.ok(m.report({ kind: 'bike', bikeId: 'B1' }));
  assert.equal(m.report({ kind: 'slot', dockId: 'D1' }), null);
  assert.equal(m.list().length, 2);
});

// @doppel:req R6 -- the same open report is not listed twice
test('duplicate open reports collapse', () => {
  const m = new Maintenance();
  const a = m.report({ kind: 'bike', bikeId: 'B1' });
  assert.equal(m.report({ kind: 'bike', bikeId: 'B1' }), a);
  assert.equal(m.list().length, 1);
});

// @doppel:req R1,R7 -- an out-of-order slot is listed and marking it fixed resets it
test('out-of-order slot is listed; marking it fixed resets the slot', () => {
  const { dockNetwork, maintenance } = buildApp();
  for (let i = 0; i < 3; i++) dockNetwork.lock('D1', 0, 'B1', false);
  const [report] = maintenance.list();
  assert.deepEqual([report.kind, report.dockId, report.slot, report.outOfOrder], ['slot', 'D1', 0, true]);
  assert.equal(maintenance.markFixed(report.id), true);
  assert.equal(maintenance.list().length, 0);
  assert.equal(dockNetwork.status('D1').outOfOrder, 0);
  assert.equal(maintenance.markFixed(report.id), false);
});

// @doppel:req R6 -- a terminal reset request clears the slot and its report
test('terminal reset request resets the slot and closes the report', () => {
  const { dockNetwork, maintenance } = buildApp();
  for (let i = 0; i < 3; i++) dockNetwork.lock('D1', 0, 'B1', false);
  assert.equal(maintenance.resetSlot('D1', 0), true);
  assert.equal(maintenance.list().length, 0);
  assert.equal(maintenance.resetSlot('D1', 0), false);
});
// @doppel:req R14 -- who marked an item fixed, and when, is recorded
test('marking fixed records the technician and the time', () => {
  const m = new Maintenance({ now: () => 1234 });
  const id = m.report({ kind: 'bike', bikeId: 'B1' });
  assert.equal(m.markFixed(id, 'anna'), true);
  const [fixed] = m.fixedList();
  assert.equal(fixed.fixedBy, 'anna');
  assert.equal(fixed.fixedAt, 1234);
});

// @doppel:req R14 -- a reset by a technician records the name on the closed report
test('reset records the technician on the closed report', () => {
  const { dockNetwork, maintenance } = buildApp();
  for (let i = 0; i < 3; i++) dockNetwork.lock('D1', 0, 'B1', false);
  assert.equal(maintenance.resetSlot('D1', 0, 'anna'), true);
  assert.equal(maintenance.fixedList()[0].fixedBy, 'anna');
});
// @doppel:end block=maintenance
