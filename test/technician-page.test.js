// @doppel:begin block=technician-page req=R7,R12,R13 design=bike-share
import test from 'node:test';
import assert from 'node:assert/strict';

function fakeElement() {
  return {
    children: [],
    textContent: '',
    value: '',
    hidden: false,
    listeners: {},
    append(...c) { this.children.push(...c); },
    replaceChildren(...c) { this.children = c; },
    addEventListener(name, fn) { this.listeners[name] = fn; },
  };
}

const tick = () => new Promise((r) => setImmediate(r));

// The page module runs once on import, so one fake browser serves the whole flow.
const els = Object.fromEntries(['name', 'password', 'login-form'].map((id) => [id, fakeElement()]));
const tbody = fakeElement();
const calls = [];
let reports = [{ id: 4, kind: 'slot', dockId: 'D1', slot: 2, outOfOrder: true }];
let sessionValid = true;
globalThis.document = {
  querySelector: () => tbody,
  getElementById: (id) => (els[id] ??= fakeElement()),
  createElement: () => fakeElement(),
};
globalThis.fetch = async (url, opts = {}) => {
  calls.push([opts.method ?? 'GET', url, opts.headers?.authorization]);
  if (url === '/api/technician/login') {
    const { password } = JSON.parse(opts.body);
    return password === 's3cret' ? { ok: true, status: 200, json: async () => ({ session: 'tok' }) } : { ok: false, status: 401 };
  }
  if (!sessionValid) return { ok: false, status: 401 };
  if (opts.method === 'POST') reports = [];
  return { ok: true, status: 200, json: async () => reports };
};
globalThis.setInterval = () => 0;

const submit = async (name, password) => {
  els.name.value = name;
  els.password.value = password;
  els['login-form'].listeners.submit({ preventDefault() {} });
  await tick();
  await tick();
};

// @doppel:req R12 -- the login is shown first; the list is hidden and not requested
test('shows only the login before sign-in', async () => {
  await import('../public/technician-page.js');
  await tick();
  assert.equal(els.login.hidden, false);
  assert.equal(els['reports-section'].hidden, true);
  assert.equal(calls.length, 0);
});

// @doppel:req R12 -- a wrong password keeps the login on screen
test('wrong password stays on the login', async () => {
  await submit('anna', 'bad');
  assert.equal(els.login.hidden, false);
  assert.equal(els.message.textContent, 'Wrong name or password');
});

// @doppel:req R7,R12,R13 -- after sign-in the list is shown and mark fixed sends the session
test('signs in, lists reports and posts mark-fixed with the session', async () => {
  await submit('anna', 's3cret');
  assert.equal(els.login.hidden, true);
  assert.equal(els['reports-section'].hidden, false);
  assert.equal(tbody.children.length, 1);
  const row = tbody.children[0];
  assert.equal(row.children[1].textContent, 'Slot 2 (out of order)');
  assert.deepEqual(calls.at(-1), ['GET', '/api/reports', 'Bearer tok']);
  row.children[3].children[0].listeners.click();
  await tick();
  await tick();
  assert.ok(calls.some((c) => c[0] === 'POST' && c[1] === '/api/reports/4/fixed' && c[2] === 'Bearer tok'));
  assert.equal(tbody.children.length, 0);
});

// @doppel:req R13 -- a 401 shows the login again
test('a 401 answer returns to the login', async () => {
  reports = [{ id: 5, kind: 'bike', bikeId: 'B1' }];
  await submit('anna', 's3cret');
  sessionValid = false;
  tbody.children[0].children[3].children[0].listeners.click();
  await tick();
  await tick();
  assert.equal(els.login.hidden, false);
  assert.equal(els['reports-section'].hidden, true);
  assert.equal(tbody.children.length, 0);
});
// @doppel:end block=technician-page
