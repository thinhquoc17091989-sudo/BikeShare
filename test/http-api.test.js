// @doppel:begin block=http-api req=R2,R3,R6,R7,R8 design=bike-share
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildApp, createServer } from '../src/http-api.js';

async function withServer(fn) {
  const app = buildApp({ gateway: { async charge() {} } });
  app.dockNetwork.placeBike('D1', 'B1');
  app.billing.registerMember('M1', 'C1');
  const server = createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, path, body) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: res.headers.get('content-type').includes('json') ? await res.json() : await res.text() };
  };
  try {
    await fn(call, app);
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
test('reports are listed and marked fixed', () => withServer(async (call) => {
  assert.equal((await call('POST', '/api/reports', { kind: 'bike' })).status, 400);
  const created = await call('POST', '/api/reports', { kind: 'bike', bikeId: 'B1' });
  assert.equal(created.status, 200);
  assert.equal((await call('GET', '/api/reports')).body.length, 1);
  assert.equal((await call('POST', `/api/reports/${created.body.id}/fixed`)).status, 200);
  assert.equal((await call('GET', '/api/reports')).body.length, 0);
  assert.equal((await call('POST', `/api/reports/${created.body.id}/fixed`)).status, 404);
}));

// @doppel:req R6 -- terminal reset of an out-of-order slot
test('reset request resets an out-of-order slot', () => withServer(async (call, app) => {
  for (let i = 0; i < 3; i++) app.dockNetwork.lock('D2', 0, 'B9', false);
  assert.equal((await call('POST', '/api/reset', { dockId: 'D2', slot: 0 })).status, 200);
  assert.equal((await call('POST', '/api/reset', { dockId: 'D2', slot: 0 })).status, 409);
  assert.equal((await call('POST', '/api/reset', { dockId: 'D2' })).status, 400);
}));
// @doppel:end block=http-api
