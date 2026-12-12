// @doppel:begin block=terminal-auth req=R9,R10,R11 design=bike-share
import test from 'node:test';
import assert from 'node:assert/strict';
import { TerminalAuth, sign } from '../src/terminal-auth.js';

const env = { TERMINAL_KEY_T1: 'secret-one' };
const T0 = 1_700_000_000_000;

function setup(clock = { t: T0 }) {
  const auth = new TerminalAuth({ env, now: () => clock.t });
  const req = (over = {}) => {
    const p = { method: 'POST', path: '/api/unlock', timestamp: String(clock.t), nonce: 'n1', body: '{"a":1}', ...over };
    return { terminalId: 'T1', signature: sign('secret-one', p), ...p, ...(over.signature ? { signature: over.signature } : {}) };
  };
  return { auth, req, clock };
}

// @doppel:req R9 -- a correctly signed request is accepted
test('accepts a correctly signed request', () => {
  const { auth, req } = setup();
  assert.equal(auth.verify(req()).ok, true);
});

// @doppel:req R9,R10 -- unsigned, wrongly signed or tampered requests are refused
test('refuses missing, wrong and tampered signatures and unknown terminals', () => {
  const { auth, req } = setup();
  assert.equal(auth.verify({ ...req(), signature: undefined }).ok, false);
  assert.equal(auth.verify(req({ signature: 'a'.repeat(64) })).ok, false);
  assert.equal(auth.verify({ ...req({ nonce: 'n2' }), body: '{"a":2}' }).ok, false);
  assert.equal(auth.verify({ ...req({ nonce: 'n3' }), path: '/api/return' }).ok, false);
  assert.equal(auth.verify({ ...req({ nonce: 'n4' }), terminalId: 'T9' }).ok, false);
});

// @doppel:req R10 -- timestamps older than 60 seconds are refused
test('refuses a timestamp older than 60 seconds', () => {
  const { auth, req } = setup();
  assert.equal(auth.verify(req({ timestamp: String(T0 - 61_000) })).ok, false);
  assert.equal(auth.verify(req({ timestamp: String(T0 - 59_000), nonce: 'n5' })).ok, true);
});

// @doppel:req R10 -- a replayed nonce is refused, and allowed again after the window
test('refuses a replayed nonce within the window', () => {
  const { auth, req, clock } = setup();
  assert.equal(auth.verify(req()).ok, true);
  assert.equal(auth.verify(req()).reason, 'replayed nonce');
  clock.t += 61_000;
  assert.equal(auth.verify(req({ timestamp: String(clock.t) })).ok, true);
});

// @doppel:req R11 -- keys come from the environment, none means refused
test('a terminal with no key in the environment is refused', () => {
  const auth = new TerminalAuth({ env: {}, now: () => T0 });
  const p = { method: 'POST', path: '/x', timestamp: String(T0), nonce: 'n', body: '' };
  assert.equal(auth.verify({ terminalId: 'T1', signature: sign('secret-one', p), ...p }).ok, false);
});
// @doppel:end block=terminal-auth
