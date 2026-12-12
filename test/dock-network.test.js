// @doppel:begin block=dock-network req=R1,R2,R8,R15,R16 design=bike-share/riding
import test from 'node:test';
import assert from 'node:assert/strict';
import { DockNetwork, seedDocks } from '../src/dock-network.js';

// @doppel:req R1 -- up to 20 slots per dock, 40 docks
test('has 40 docks of 20 slots', () => {
  const n = new DockNetwork();
  assert.equal(n.status().length, 40);
  assert.equal(n.status('D1').slots, 20);
  assert.equal(n.status('D1').freeSlots, 20);
});

// @doppel:req R1 -- three failed locks take a slot out of order until reset
test('three lock failures take the slot out of order until reset', () => {
  const calls = [];
  const n = new DockNetwork({ onOutOfOrder: (d, s) => calls.push([d, s]) });
  assert.equal(n.lock('D1', 0, 'B1', false).outOfOrder, false);
  assert.equal(n.lock('D1', 0, 'B1', false).outOfOrder, false);
  assert.equal(n.lock('D1', 0, 'B1', false).outOfOrder, true);
  assert.deepEqual(calls, [['D1', 0]]);
  assert.equal(n.status('D1').outOfOrder, 1);
  assert.equal(n.lock('D1', 0, 'B1').locked, false);
  assert.equal(n.resetSlot('D1', 0), true);
  assert.equal(n.lock('D1', 0, 'B1').locked, true);
});

// @doppel:req R1 -- a successful lock clears the failure count
test('a good lock resets the failure count', () => {
  const n = new DockNetwork();
  n.lock('D1', 0, 'B1', false);
  n.lock('D1', 0, 'B1', false);
  n.lock('D1', 0, 'B1', true);
  n.release('D1', 'B1');
  assert.equal(n.lock('D1', 0, 'B1', false).outOfOrder, false);
});

// @doppel:req R2 -- release a bike and find a free slot
test('release frees the slot and findFreeSlot skips taken slots', () => {
  const n = new DockNetwork({ docks: 1, slotsPerDock: 2 });
  n.placeBike('D1', 'B1');
  assert.equal(n.findFreeSlot('D1'), 1);
  n.placeBike('D1', 'B2');
  assert.equal(n.findFreeSlot('D1'), -1);
  assert.equal(n.release('D1', 'B1'), true);
  assert.equal(n.findFreeSlot('D1'), 0);
});

// @doppel:req R8 -- free slots and bikes per dock
test('status counts free slots and bikes; seeding fills docks', () => {
  const n = new DockNetwork({ docks: 2, slotsPerDock: 5 });
  assert.equal(seedDocks(n, 3), 6);
  assert.deepEqual(n.status('D2'), { dockId: 'D2', slots: 5, freeSlots: 2, bikes: 3, outOfOrder: 0, lowBattery: 0 });
  assert.equal(n.status('nope'), null);
});

// @doppel:req R15,R16 -- latest level per bike; docked bikes below 20 % are counted per dock
test('stores battery levels and counts low-battery bikes', () => {
  const n = new DockNetwork({ docks: 2, slotsPerDock: 4 });
  n.placeBike('D1', 'B1');
  n.placeBike('D1', 'B2');
  n.placeBike('D1', 'B3');
  assert.deepEqual(n.reportBattery('D1', 'B1', 19), { ok: true });
  assert.deepEqual(n.reportBattery('D1', 'B2', 20), { ok: true });
  assert.equal(n.status('D1').lowBattery, 1);
  n.reportBattery('D1', 'B2', 5);
  assert.equal(n.status('D1').lowBattery, 2);
  assert.equal(n.reportBattery('D1', 'B9', 5).ok, false);
  assert.equal(n.reportBattery('D2', 'B1', 5).ok, false);
  assert.equal(n.reportBattery('D9', 'B1', 5).ok, false);
});

// @doppel:req R15,R16 -- a successful lock stores the level, a failed one does not
test('lock stores the battery level only when it succeeds', () => {
  const n = new DockNetwork({ docks: 1, slotsPerDock: 2 });
  n.lock('D1', 0, 'B1', false, 10);
  assert.equal(n.status('D1').lowBattery, 0);
  n.lock('D1', 0, 'B1', true, 10);
  assert.equal(n.status('D1').lowBattery, 1);
});
// @doppel:end block=dock-network
