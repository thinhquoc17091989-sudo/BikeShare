// @doppel:begin block=technician-auth req=R12,R13 design=bike-share/access
import test from 'node:test';
import assert from 'node:assert/strict';
import { TechnicianAuth, hashPassword } from '../src/technician-auth.js';

const env = { TECHNICIAN_anna: hashPassword('s3cret') };

// @doppel:req R12 -- login with the right password opens a session; others are refused
test('login accepts the right password and refuses the rest', () => {
  const auth = new TechnicianAuth({ env });
  const ok = auth.login('anna', 's3cret');
  assert.equal(ok.ok, true);
  assert.equal(ok.name, 'anna');
  assert.match(ok.session, /^[0-9a-f]{64}$/);
  assert.equal(auth.login('anna', 'wrong').ok, false);
  assert.equal(auth.login('bob', 's3cret').ok, false);
  assert.equal(auth.login('anna', undefined).ok, false);
  assert.equal(auth.login(undefined, 's3cret').ok, false);
});

// @doppel:req R12 -- passwords are stored only as salted hashes
test('stored value is a salted hash, not the password', () => {
  assert.doesNotMatch(env.TECHNICIAN_anna, /s3cret/);
  assert.notEqual(hashPassword('s3cret'), hashPassword('s3cret'));
});

// @doppel:req R13 -- a session says whose it is; unknown or missing ones are refused
test('check names the technician and refuses unknown sessions', () => {
  const auth = new TechnicianAuth({ env });
  const { session } = auth.login('anna', 's3cret');
  assert.deepEqual(auth.check(session), { ok: true, name: 'anna' });
  assert.equal(auth.check('nope').ok, false);
  assert.equal(auth.check(undefined).ok, false);
});

// @doppel:req R12,R13 -- a session lasts 8 hours
test('session expires after 8 hours', () => {
  let t = 1_000_000;
  const auth = new TechnicianAuth({ env, now: () => t });
  const { session } = auth.login('anna', 's3cret');
  t += 8 * 60 * 60 * 1000 - 1;
  assert.equal(auth.check(session).ok, true);
  t += 1;
  assert.equal(auth.check(session).ok, false);
  assert.equal(auth.check(session).ok, false);
});
// @doppel:end block=technician-auth
