// @doppel:begin block=maintenance req=R1,R6,R7 design=bike-share
export class Maintenance {
  constructor() {
    this.reports = new Map();
    this.nextId = 1;
    this.riding = null;
  }

  /** Connects the Riding side that resets slots and acknowledges fixed bikes: {resetSlot, bikeFixed}. */
  attach(riding) {
    this.riding = riding;
  }

  // @doppel:req R6 -- record a broken slot or bike reported by a terminal
  report({ kind, dockId, slot, bikeId }) {
    if (kind === 'slot' && typeof dockId === 'string' && Number.isInteger(slot)) {
      return this.#add({ kind, dockId, slot });
    }
    if (kind === 'bike' && typeof bikeId === 'string' && bikeId) {
      return this.#add({ kind, bikeId, ...(dockId ? { dockId } : {}) });
    }
    return null;
  }

  // @doppel:req R1 -- a slot taken out of order after three failed locks is listed for the technician
  slotOutOfOrder(dockId, slot) {
    return this.#add({ kind: 'slot', dockId, slot, outOfOrder: true });
  }

  // @doppel:req R7 -- the list of reported slots and bikes
  list() {
    return [...this.reports.values()].filter((r) => !r.fixed).map((r) => ({ ...r }));
  }

  // @doppel:req R7 -- mark a report fixed; a slot is reset in the dock network
  markFixed(id) {
    const r = this.reports.get(id);
    if (!r || r.fixed) return false;
    if (r.kind === 'slot') this.riding?.resetSlot(r.dockId, r.slot);
    else this.riding?.bikeFixed(r.bikeId);
    r.fixed = true;
    return true;
  }

  // @doppel:req R6 -- technician reset request for a slot, from a terminal
  resetSlot(dockId, slot) {
    const open = this.list().find((r) => r.kind === 'slot' && r.dockId === dockId && r.slot === slot);
    if (open) return this.markFixed(open.id);
    return Boolean(this.riding?.resetSlot(dockId, slot));
  }

  #add(fields) {
    const same = this.list().find((r) =>
      Object.keys(fields).every((k) => k === 'outOfOrder' || r[k] === fields[k]));
    if (same) {
      if (fields.outOfOrder) this.reports.get(same.id).outOfOrder = true;
      return same.id;
    }
    const id = this.nextId++;
    this.reports.set(id, { id, ...fields, fixed: false });
    return id;
  }
}
// @doppel:end block=maintenance
