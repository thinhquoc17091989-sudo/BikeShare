// @doppel:begin block=ride-service req=R2,R3,R15 design=bike-share/riding
import { randomUUID } from 'node:crypto';

export class RideService {
  constructor({ dockNetwork, reservations, billing, now = () => Date.now() }) {
    this.dockNetwork = dockNetwork;
    this.reservations = reservations;
    this.billing = billing;
    this.now = now;
    this.rides = new Map();
  }

  // @doppel:req R2,R3 -- unlock with a card; a bike reserved by another member is refused
  unlock({ memberId, dockId, bikeId }) {
    if (!this.dockNetwork.hasDock(dockId)) return { accepted: false, reason: 'unknown dock' };
    if (!this.billing.hasCard(memberId)) return { accepted: false, reason: 'no card on account' };
    for (const r of this.rides.values()) {
      if (r.memberId === memberId) return { accepted: false, reason: 'member already riding' };
    }
    const check = this.reservations.consume({ memberId, dockId, bikeId });
    if (check.status === 'reserved-by-other') return { accepted: false, reason: 'bike reserved by another member' };
    let chosen = check.status === 'own' ? check.bikeId : bikeId;
    if (!chosen) chosen = this.dockNetwork.findBike(dockId);
    if (!chosen || !this.dockNetwork.release(dockId, chosen)) return { accepted: false, reason: 'no bike available' };
    const ride = { rideId: randomUUID(), memberId, bikeId: chosen, startedAt: this.now() };
    this.rides.set(ride.rideId, ride);
    return { accepted: true, rideId: ride.rideId, bikeId: chosen };
  }

  // @doppel:req R2,R15 -- return at any dock with a free slot, pass the battery level on a successful lock, then hand the ride to Billing
  async end({ rideId, dockId, lockOk = true, battery }) {
    const ride = this.rides.get(rideId);
    if (!ride) return { accepted: false, reason: 'unknown ride' };
    if (!this.dockNetwork.hasDock(dockId)) return { accepted: false, reason: 'unknown dock' };
    const slot = this.dockNetwork.findFreeSlot(dockId);
    if (slot < 0) return { accepted: false, reason: 'no free slot' };
    const result = this.dockNetwork.lock(dockId, slot, ride.bikeId, lockOk, battery);
    if (!result.locked) {
      return { accepted: false, reason: result.outOfOrder ? 'lock failed, slot out of order' : 'lock failed, try again' };
    }
    this.rides.delete(rideId);
    const billing = await this.billing.chargeRide({
      memberId: ride.memberId,
      rideId,
      startedAt: ride.startedAt,
      endedAt: this.now(),
    });
    return { accepted: true, slot, fareCents: billing.fareCents, charged: billing.charged };
  }
}
// @doppel:end block=ride-service
