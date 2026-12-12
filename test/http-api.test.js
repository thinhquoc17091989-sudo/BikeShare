// @doppel:begin block=http-api req=R2,R3,R6,R7,R8,R9,R10,R11,R12,R13,R14,R15,R16,R17 design=bike-share
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildApp, createServer } from '../src/http-api.js';
import { TerminalAuth, sign } from '../src/terminal-auth.js';
import { TechnicianAuth, hashPassword } from '../src/technician-auth.js';

const KEY = 'test-key';
const authEnv = { TERMINAL_KEY_T1: KEY };
const techEnv = { TECHNICIAN_anna: hashPassword('s3cret') };

// Terminal routes need TLS; tests treat the socket as secure and sign each call.
async function withServer(fn, { secure = true } = {}) {
  const app = buildApp({ gateway: { async charge() {} } });
  app.dockNetwork.placeBike('D1', 'B1');
  app.billing.registerMember('M1', 'C1');
  const server = createServer(app, { auth: new TerminalAuth({ env: authEnv }), technicianAuth: new TechnicianAuth({ env: techEnv }), isSecure: () => secure });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  let n = 0;
  const login = async () => {
    const r = await call('POST', '/api/technician/login', { name: 'anna', password: 's3cret' });
    return { authorization: `Bearer ${r.body.session}` };
  };
  const call = async (method, path, body, { signed = true, headers = {} } = {}) => {
    const raw = body === undefined ? undefined : JSON.stringify(body);
    const h = { 'content-type': 'application/json' };
    if (signed && method === 'POST') {
      const p = { method, path, timestamp: String(Date.now()), nonce: 'n' + n++, body: raw ?? '' };
      Object.assign(h, { 'x-terminal-id': 'T1', 'x-timestamp': p.timestamp, 'x-nonce': p.nonce, 'x-signature': sign(KEY, p) });
    }
    const res = await fetch(base + path, { method, headers: { ...h, ...headers }, body: raw });
    return { status: res.status, body: res.headers.get('content-type').includes('json') ? await res.json() : await res.text() };
  };
  try {
    await fn(call, app, login);
  } finally {
    server.close();
  }
}

// @doppel:req R8 -- dock status and the static status page
test('serves dock status and the status page', () => withServer(async (call) => {
  const docks = await call('GET', '/api/docks');
  assert.equal(docks.body.length, 40);
  assert.equal((await call('GET', '/api/docks/D1')).body.bikes, 1);
  assert.equal((await call('GET', '/api/docks/D99')).status, 404);
  const page = await call('GET', '/');
  assert.equal(page.status, 200);
  assert.match(page.body, /Dock status/);
  assert.equal((await call('GET', '/../package.json')).status, 404);
}));

// @doppel:req R2 -- unlock and return over HTTP, with validation
test('unlock and return through the API', () => withServer(async (call) => {
  assert.equal((await call('POST', '/api/unlock', { dockId: 'D1' })).status, 400);
  const u = await call('POST', '/api/unlock', { memberId: 'M1', dockId: 'D1' });
  assert.equal(u.status, 200);
  const r = await call('POST', '/api/return', { rideId: u.body.rideId, dockId: 'D2' });
  assert.equal(r.status, 200);
  assert.equal(r.body.accepted, true);
}));

// @doppel:req R3 -- reservation over HTTP
test('reserve through the API refuses a second reservation of the last bike', () => withServer(async (call) => {
  assert.equal((await call('POST', '/api/reserve', { memberId: 'M1', dockId: 'D1' })).status, 200);
  const again = await call('POST', '/api/reserve', { memberId: 'M2', dockId: 'D1' });
  assert.equal(again.status, 409);
  assert.equal(again.body.accepted, false);
}));

// @doppel:req R6,R7 -- reports, technician list and mark fixed
test('reports are listed and marked fixed', () => withServer(async (call, app, login) => {
  const tech = { headers: await login() };
  assert.equal((await call('POST', '/api/reports', { kind: 'bike' })).status, 400);
  const created = await call('POST', '/api/reports', { kind: 'bike', bikeId: 'B1' });
  assert.equal(created.status, 200);
  assert.equal((await call('GET', '/api/reports')).body.length, 1);
  assert.equal((await call('POST', `/api/reports/${created.body.id}/fixed`, undefined, tech)).status, 200);
  assert.equal((await call('GET', '/api/reports')).body.length, 0);
  assert.equal((await call('POST', `/api/reports/${created.body.id}/fixed`, undefined, tech)).status, 404);
}));

// @doppel:req R6 -- terminal reset of an out-of-order slot
test('reset request resets an out-of-order slot', () => withServer(async (call, app, login) => {
  const tech = { headers: await login() };
  for (let i = 0; i < 3; i++) app.dockNetwork.lock('D2', 0, 'B9', false);
  assert.equal((await call('POST', '/api/reset', { dockId: 'D2', slot: 0 }, tech)).status, 200);
  assert.equal((await call('POST', '/api/reset', { dockId: 'D2', slot: 0 }, tech)).status, 409);
  assert.equal((await call('POST', '/api/reset', { dockId: 'D2' }, tech)).status, 400);
}));

// @doppel:req R9,R10 -- unsigned, wrongly signed and replayed terminal requests get 401
test('terminal routes answer 401 without a valid signature', () => withServer(async (call) => {
  const body = { memberId: 'M1', dockId: 'D1' };
  assert.equal((await call('POST', '/api/unlock', body, { signed: false })).status, 401);
  assert.equal((await call('POST', '/api/unlock', body, { headers: { 'x-signature': 'a'.repeat(64) } })).status, 401);
  assert.equal((await call('POST', '/api/reset', { dockId: 'D2', slot: 0 }, { signed: false })).status, 401);
  assert.equal((await call('POST', '/api/reports', { kind: 'bike', bikeId: 'B1' }, { signed: false })).status, 401);
  const replay = { 'x-terminal-id': 'T1', 'x-nonce': 'fixed' };
  const raw = JSON.stringify(body);
  const p = { method: 'POST', path: '/api/unlock', timestamp: String(Date.now()), nonce: 'fixed', body: raw };
  const h = { ...replay, 'x-timestamp': p.timestamp, 'x-signature': sign(KEY, p) };
  assert.equal((await call('POST', '/api/unlock', body, { signed: false, headers: h })).status, 200);
  assert.equal((await call('POST', '/api/unlock', body, { signed: false, headers: h })).status, 401);
}));

// @doppel:req R11 -- terminal routes are refused over plain HTTP
test('terminal routes are refused when the request is not over TLS', () => withServer(async (call) => {
  const r = await call('POST', '/api/unlock', { memberId: 'M1', dockId: 'D1' });
  assert.equal(r.status, 403);
  assert.equal((await call('GET', '/api/docks')).status, 200);
}, { secure: false }));
// @doppel:req R12 -- technician login answers a session or 401
test('technician login', () => withServer(async (call) => {
  const ok = await call('POST', '/api/technician/login', { name: 'anna', password: 's3cret' });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.name, 'anna');
  assert.ok(ok.body.session);
  assert.equal((await call('POST', '/api/technician/login', { name: 'anna', password: 'bad' })).status, 401);
  assert.equal((await call('POST', '/api/technician/login', {})).status, 401);
}));

// @doppel:req R13 -- reset and mark fixed need a technician session
test('reset and mark fixed answer 401 without a valid session', () => withServer(async (call, app) => {
  for (let i = 0; i < 3; i++) app.dockNetwork.lock('D2', 0, 'B9', false);
  assert.equal((await call('POST', '/api/reset', { dockId: 'D2', slot: 0 })).status, 401);
  const bad = { headers: { authorization: 'Bearer nope' } };
  assert.equal((await call('POST', '/api/reset', { dockId: 'D2', slot: 0 }, bad)).status, 401);
  const id = app.maintenance.list()[0].id;
  assert.equal((await call('POST', `/api/reports/${id}/fixed`)).status, 401);
  assert.equal((await call('POST', `/api/reports/${id}/fixed`, undefined, bad)).status, 401);
  assert.equal(app.maintenance.list().length, 1);
}));

// @doppel:req R14 -- the technician's name is recorded when marking fixed
test('mark fixed records the technician name', () => withServer(async (call, app, login) => {
  const { body } = await call('POST', '/api/reports', { kind: 'bike', bikeId: 'B1' });
  await call('POST', `/api/reports/${body.id}/fixed`, undefined, { headers: await login() });
  assert.equal(app.maintenance.fixedList()[0].fixedBy, 'anna');
}));
// @doppel:req R15 -- a battery level outside 0 to 100 is refused with 400, on return and on the battery route
test('refuses a battery level that is not a number from 0 to 100', () => withServer(async (call) => {
  for (const battery of [-1, 101, '50', null, NaN]) {
    const r = await call('POST', '/api/battery', { dockId: 'D1', bikeId: 'B1', battery });
    assert.equal(r.status, 400);
  }
  const u = await call('POST', '/api/unlock', { memberId: 'M1', dockId: 'D1' });
  const bad = await call('POST', '/api/return', { rideId: u.body.rideId, dockId: 'D2', battery: 150 });
  assert.equal(bad.status, 400);
  assert.equal((await call('POST', '/api/return', { rideId: u.body.rideId, dockId: 'D2' })).status, 200);
}));

// @doppel:req R9,R10,R15 -- the battery route is signed like every terminal route
test('battery report must be signed and goes to Dock network', () => withServer(async (call, app) => {
  const seen = [];
  app.dockNetwork.reportBattery = (d, b, level) => { seen.push([d, b, level]); return { ok: true }; };
  const body = { dockId: 'D1', bikeId: 'B1', battery: 15 };
  assert.equal((await call('POST', '/api/battery', body, { signed: false })).status, 401);
  assert.equal((await call('POST', '/api/battery', body)).status, 200);
  assert.deepEqual(seen, [['D1', 'B1', 15]]);
  app.dockNetwork.reportBattery = () => ({ ok: false, reason: 'bike not docked' });
  assert.equal((await call('POST', '/api/battery', body)).status, 409);
}));
// @doppel:req R17 -- read, set and clear reservation minutes per dock; writes need a technician session
test('reservation minutes per dock', () => withServer(async (call, app, login) => {
  const path = '/api/docks/D1/reservation-minutes';
  assert.deepEqual((await call('GET', path)).body, { dockId: 'D1', minutes: 15 });
  assert.equal((await call('GET', '/api/docks/D99/reservation-minutes')).status, 404);
  assert.equal((await call('PUT', path, { minutes: 30 })).status, 401);
  assert.equal((await call('DELETE', path)).status, 401);
  const auth = await login();
  assert.equal((await call('PUT', path, { minutes: 0 }, { headers: auth })).status, 400);
  assert.equal((await call('PUT', path, { minutes: 121 }, { headers: auth })).status, 400);
  assert.equal((await call('PUT', path, { minutes: 2.5 }, { headers: auth })).status, 400);
  assert.equal((await call('PUT', path, { minutes: '10' }, { headers: auth })).status, 400);
  assert.equal((await call('PUT', '/api/docks/D99/reservation-minutes', { minutes: 10 }, { headers: auth })).status, 404);
  assert.equal((await call('PUT', path, { minutes: 30 }, { headers: auth })).status, 200);
  assert.equal((await call('GET', path)).body.minutes, 30);
  assert.equal((await call('DELETE', path, undefined, { headers: auth })).status, 200);
  assert.equal((await call('GET', path)).body.minutes, 15);
}));
// @doppel:end block=http-api
