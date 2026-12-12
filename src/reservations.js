// @doppel:begin block=reservations req=R3 design=bike-share/riding
export const RESERVATION_MS = 10 * 60 * 1000;

export class Reservations {
  constructor({ dockNetwork, now = () => Date.now() }) {
    this.dockNetwork = dockNetwork;
    this.now = now;
    this.byBike = new Map();
  }

  // @doppel:req R3 -- an unused reservation expires
  expire() {
    const t = this.now();
    for (const [bikeId, r] of this.byBike) {
      if (r.expiresAt <= t) {
        this.byBike.delete(bikeId);
        this.dockNetwork.releaseHold(bikeId);
      }
    }
  }

  // @doppel:req R3 -- reserve a bike at a dock for 10 minutes
  reserve({ memberId, dockId }) {
    this.expire();
    if (!this.dockNetwork.hasDock(dockId)) return { ok: false, reason: 'unknown dock' };
    for (const r of this.byBike.values()) {
      if (r.memberId === memberId) return { ok: false, reason: 'member already has a reservation' };
    }
    const bikeId = this.dockNetwork.findBike(dockId);
    if (!bikeId || !this.dockNetwork.hold(dockId, bikeId)) return { ok: false, reason: 'no bike available' };
    const reservation = { memberId, dockId, bikeId, expiresAt: this.now() + RESERVATION_MS };
    this.byBike.set(bikeId, reservation);
    return { ok: true, reservation: { ...reservation } };
  }

  /**
   * Checks an unlock against the reservations and consumes the member's own one.
   * Returns {status: 'own', bikeId}, {status: 'reserved-by-other'} or {status: 'none'}.
   */
  consume({ memberId, dockId, bikeId }) {
    this.expire();
    for (const r of this.byBike.values()) {
      if (r.memberId === memberId && r.dockId === dockId && (!bikeId || bikeId === r.bikeId)) {
        this.byBike.delete(r.bikeId);
        this.dockNetwork.releaseHold(r.bikeId);
        return { status: 'own', bikeId: r.bikeId };
      }
    }
    // @doppel:req R3 -- other members cannot unlock a reserved bike
    if (bikeId && this.byBike.has(bikeId)) return { status: 'reserved-by-other' };
    return { status: 'none' };
  }
}
// @doppel:end block=reservations
