// @doppel:begin block=technician-page req=R7 design=bike-share
import test from 'node:test';
import assert from 'node:assert/strict';

function fakeElement() {
  return {
    children: [],
    textContent: '',
    listeners: {},
    append(...c) { this.children.push(...c); },
    replaceChildren(...c) { this.children = c; },
    addEventListener(name, fn) { this.listeners[name] = fn; },
  };
}

// @doppel:req R7 -- list reports and mark one fixed
test('technician page lists reports and posts mark-fixed', async () => {
  const tbody = fakeElement();
  const message = fakeElement();
  const calls = [];
  let reports = [{ id: 4, kind: 'slot', dockId: 'D1', slot: 2, outOfOrder: true }];
  globalThis.document = {
    querySelector: () => tbody,
    getElementById: () => message,
    createElement: () => fakeElement(),
  };
  globalThis.fetch = async (url, opts) => {
    calls.push([opts?.method ?? 'GET', url]);
    if (opts?.method === 'POST') reports = [];
    return { ok: true, json: async () => reports };
  };
  globalThis.setInterval = () => 0;
  await import('../public/technician-page.js');
  await new Promise((r) => setImmediate(r));
  assert.equal(tbody.children.length, 1);
  const row = tbody.children[0];
  assert.equal(row.children[1].textContent, 'Slot 2 (out of order)');
  row.children[3].children[0].listeners.click();
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(calls[1], ['POST', '/api/reports/4/fixed']);
  assert.equal(tbody.children.length, 0);
});
// @doppel:end block=technician-page
