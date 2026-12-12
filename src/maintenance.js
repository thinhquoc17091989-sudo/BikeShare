// @doppel:begin block=maintenance req=R1,R6,R7,R14 design=bike-share
export class Maintenance {
  constructor({ now = () => Date.now() } = {}) {
    this.now = now;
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

  // @doppel:req R7,R14 -- mark a report fixed, recording the technician and the time; a slot is reset in the dock network
  markFixed(id, technician) {
    const r = this.reports.get(id);
    if (!r || r.fixed) return false;
    if (r.kind === 'slot') this.riding?.resetSlot(r.dockId, r.slot);
    else this.riding?.bikeFixed(r.bikeId);
    r.fixed = true;
    r.fixedBy = technician ?? null;
    r.fixedAt = this.now();
    return true;
  }

  // @doppel:req R14 -- reports already fixed, with who fixed them and when
  fixedList() {
    return [...this.reports.values()].filter((r) => r.fixed).map((r) => ({ ...r }));
  }

  // @doppel:req R6,R14 -- technician reset request for a slot, from a terminal
  resetSlot(dockId, slot, technician) {
    const open = this.list().find((r) => r.kind === 'slot' && r.dockId === dockId && r.slot === slot);
    if (open) return this.markFixed(open.id, technician);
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
