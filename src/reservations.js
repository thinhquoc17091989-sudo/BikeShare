import { DEFAULT_RESERVATION_MINUTES } from './reservation-settings.js';

// @doppel:begin block=reservations req=R3,R17 design=bike-share/riding
export const RESERVATION_MS = DEFAULT_RESERVATION_MINUTES * 60 * 1000;

export class Reservations {
  constructor({ dockNetwork, reservationSettings, now = () => Date.now() }) {
    this.dockNetwork = dockNetwork;
    this.reservationSettings = reservationSettings;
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

  // @doppel:req R17 -- minutes come from Reservation settings when the reservation is made
  holdMs(dockId) {
    const minutes = this.reservationSettings ? this.reservationSettings.get(dockId) : DEFAULT_RESERVATION_MINUTES;
    return minutes * 60 * 1000;
  }

  // @doppel:req R3,R17 -- reserve a bike at a dock for the dock's minutes (15 by default), read now
  reserve({ memberId, dockId }) {
    this.expire();
    if (!this.dockNetwork.hasDock(dockId)) return { ok: false, reason: 'unknown dock' };
    for (const r of this.byBike.values()) {
      if (r.memberId === memberId) return { ok: false, reason: 'member already has a reservation' };
    }
    const bikeId = this.dockNetwork.findBike(dockId);
    if (!bikeId || !this.dockNetwork.hold(dockId, bikeId)) return { ok: false, reason: 'no bike available' };
    const reservation = { memberId, dockId, bikeId, expiresAt: this.now() + this.holdMs(dockId) };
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
