// @doppel:begin block=status-page req=R8 design=bike-share
import test from 'node:test';
import assert from 'node:assert/strict';

function fakeElement() {
  return {
    children: [],
    textContent: '',
    className: '',
    append(...c) { this.children.push(...c); },
    replaceChildren(...c) { this.children = c; },
  };
}

// @doppel:req R8 -- the page lists each dock's free slots and bikes
test('status page renders one row per dock', async () => {
  const tbody = fakeElement();
  const updated = fakeElement();
  globalThis.document = {
    querySelector: () => tbody,
    getElementById: () => updated,
    createElement: () => fakeElement(),
  };
  globalThis.fetch = async () => ({ json: async () => [
    { dockId: 'D1', freeSlots: 0, bikes: 20, outOfOrder: 0 },
    { dockId: 'D2', freeSlots: 5, bikes: 15, outOfOrder: 0 },
  ] });
  const realSetInterval = globalThis.setInterval;
  globalThis.setInterval = () => 0;
  await import('../public/status-page.js');
  await new Promise((r) => setImmediate(r));
  globalThis.setInterval = realSetInterval;
  assert.equal(tbody.children.length, 2);
  const [dock, free, bikes] = tbody.children[0].children;
  assert.deepEqual([dock.textContent, free.textContent, bikes.textContent], ['D1', '0', '20']);
  assert.equal(free.className, 'none-free');
  assert.match(updated.textContent, /^Updated /);
});
// @doppel:end block=status-page
