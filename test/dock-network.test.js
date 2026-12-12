// @doppel:begin block=dock-network req=R1,R2,R8 design=bike-share/riding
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
  assert.deepEqual(n.status('D2'), { dockId: 'D2', slots: 5, freeSlots: 2, bikes: 3, outOfOrder: 0 });
  assert.equal(n.status('nope'), null);
});
// @doppel:end block=dock-network
