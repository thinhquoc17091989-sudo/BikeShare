// @doppel:begin block=dock-network req=R1,R2,R8,R15,R16 design=bike-share/riding
export const DOCK_COUNT = 40;
export const SLOTS_PER_DOCK = 20;
export const MAX_LOCK_FAILURES = 3;
export const LOW_BATTERY_PERCENT = 20;

export class DockNetwork {
  /** @param {{docks?: number, slotsPerDock?: number, onOutOfOrder?: (dockId: string, slot: number) => void}} options */
  constructor({ docks = DOCK_COUNT, slotsPerDock = SLOTS_PER_DOCK, onOutOfOrder = () => {} } = {}) {
    this.onOutOfOrder = onOutOfOrder;
    this.held = new Set();
    this.batteries = new Map();
    this.docks = new Map();
    for (let n = 1; n <= docks; n++) {
      const slots = Array.from({ length: slotsPerDock }, () => ({ state: 'free', bikeId: null, failures: 0 }));
      this.docks.set(`D${n}`, slots);
    }
  }

  hasDock(dockId) {
    return this.docks.has(dockId);
  }

  /** Puts a bike into the first free slot (seeding and tests). Returns the slot index or -1. */
  placeBike(dockId, bikeId) {
    const slot = this.findFreeSlot(dockId);
    if (slot < 0) return -1;
    const s = this.docks.get(dockId)[slot];
    s.state = 'bike';
    s.bikeId = bikeId;
    return slot;
  }

  /** A bike at the dock that nobody holds, or null. */
  findBike(dockId) {
    const slots = this.docks.get(dockId) ?? [];
    const s = slots.find((x) => x.state === 'bike' && !this.held.has(x.bikeId));
    return s ? s.bikeId : null;
  }

  hasBike(dockId, bikeId) {
    return (this.docks.get(dockId) ?? []).some((x) => x.state === 'bike' && x.bikeId === bikeId);
  }

  // @doppel:req R2 -- a return needs a free slot at the dock
  findFreeSlot(dockId) {
    const slots = this.docks.get(dockId);
    return slots ? slots.findIndex((x) => x.state === 'free') : -1;
  }

  /** Marks a bike as held for a reservation. */
  hold(dockId, bikeId) {
    if (!this.hasBike(dockId, bikeId) || this.held.has(bikeId)) return false;
    this.held.add(bikeId);
    return true;
  }

  releaseHold(bikeId) {
    this.held.delete(bikeId);
  }

  /** Takes a bike out of its slot for a ride; the slot becomes free. */
  release(dockId, bikeId) {
    const s = (this.docks.get(dockId) ?? []).find((x) => x.state === 'bike' && x.bikeId === bikeId);
    if (!s) return false;
    s.state = 'free';
    s.bikeId = null;
    this.held.delete(bikeId);
    return true;
  }

  /**
   * Locks a bike into a free slot. A failed lock is counted; the third failure
   * takes the slot out of order until it is reset.
   */
  lock(dockId, slot, bikeId, lockOk = true, battery = undefined) {
    const s = this.docks.get(dockId)?.[slot];
    if (!s || s.state !== 'free') return { locked: false, outOfOrder: false };
    if (lockOk) {
      s.state = 'bike';
      s.bikeId = bikeId;
      s.failures = 0;
      // @doppel:req R15 -- a successful lock stores the returned bike's battery level
      if (battery !== undefined) this.batteries.set(bikeId, battery);
      return { locked: true, outOfOrder: false };
    }
    s.failures += 1;
    // @doppel:req R1 -- three failed locks take the slot out of order
    if (s.failures >= MAX_LOCK_FAILURES) {
      s.state = 'out_of_order';
      this.onOutOfOrder(dockId, slot);
      return { locked: false, outOfOrder: true };
    }
    return { locked: false, outOfOrder: false };
  }

  // @doppel:req R1 -- a technician reset brings an out-of-order slot back
  resetSlot(dockId, slot) {
    const s = this.docks.get(dockId)?.[slot];
    if (!s || s.state !== 'out_of_order') return false;
    s.state = 'free';
    s.failures = 0;
    return true;
  }

  // @doppel:req R15 -- a battery report is stored only for a bike docked at that dock
  reportBattery(dockId, bikeId, battery) {
    if (!this.docks.has(dockId)) return { ok: false, reason: 'unknown dock' };
    if (!this.hasBike(dockId, bikeId)) return { ok: false, reason: 'bike not docked' };
    this.batteries.set(bikeId, battery);
    return { ok: true };
  }

  /** Bikes keep no state of their own in memory, so a fix only needs acknowledging. */
  bikeFixed(bikeId) {
    return typeof bikeId === 'string' && bikeId.length > 0;
  }

  // @doppel:req R8,R16 -- free slots, bikes and low-battery bikes (below 20 %) per dock
  status(dockId) {
    const one = (id, slots) => ({
      dockId: id,
      slots: slots.length,
      freeSlots: slots.filter((x) => x.state === 'free').length,
      bikes: slots.filter((x) => x.state === 'bike').length,
      outOfOrder: slots.filter((x) => x.state === 'out_of_order').length,
      lowBattery: slots.filter((x) => x.state === 'bike' && this.batteries.get(x.bikeId) < LOW_BATTERY_PERCENT).length,
    });
    if (dockId !== undefined) {
      const slots = this.docks.get(dockId);
      return slots ? one(dockId, slots) : null;
    }
    return [...this.docks].map(([id, slots]) => one(id, slots));
  }
}

/** Fills every dock with bikes for testing; used by bin/seed-docks.js. */
export function seedDocks(network, bikesPerDock = 10) {
  let n = 0;
  for (const dockId of network.docks.keys()) {
    for (let i = 0; i < bikesPerDock; i++) network.placeBike(dockId, `B${++n}`);
  }
  return n;
}
// @doppel:end block=dock-network
