// @doppel:begin block=reservation-settings req=R3,R17 design=bike-share/riding
import test from 'node:test';
import assert from 'node:assert/strict';
import { ReservationSettings } from '../src/reservation-settings.js';

const make = () => new ReservationSettings({ dockNetwork: { hasDock: (d) => d === 'D1' || d === 'D2' } });

// @doppel:req R17 -- a dock with no setting keeps 15 minutes
test('default is 15 minutes', () => {
  assert.equal(make().get('D1'), 15);
});

// @doppel:req R17 -- set a value per dock, then clear it
test('set and clear a dock value', () => {
  const s = make();
  assert.deepEqual(s.set('D1', 30), { ok: true, minutes: 30 });
  assert.equal(s.get('D1'), 30);
  assert.equal(s.get('D2'), 15);
  assert.deepEqual(s.clear('D1'), { ok: true, minutes: 15 });
  assert.equal(s.get('D1'), 15);
});

// @doppel:req R17 -- unknown docks and invalid values are refused
test('refuses unknown dock and invalid values', () => {
  const s = make();
  assert.equal(s.set('D9', 10).ok, false);
  assert.equal(s.clear('D9').ok, false);
  for (const v of [0, 121, 1.5, '10', NaN, null, undefined]) assert.equal(s.set('D1', v).ok, false, String(v));
  assert.equal(s.set('D1', 1).ok, true);
  assert.equal(s.set('D1', 120).ok, true);
});
// @doppel:end block=reservation-settings
