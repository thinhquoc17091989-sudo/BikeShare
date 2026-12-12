# bike-share/riding/reservations.activity

```mermaid
flowchart TD
  start((start))
  %% id: expire-stale
  %% at: reserve | this.expire();
  ExpireStale[Release holds of expired reservations]
  %% id: dock-known
  %% at: if (!this.dockNetwork.hasDock(dockId)) return { ok: false, reason: 'unknown dock' };
  DockKnown{Dock known?}
  %% id: member-has-one
  %% at: if (r.memberId === memberId) return { ok: false, reason: 'member already has a reservation' };
  MemberHasOne{Member already has a reservation?}
  %% id: find-and-hold
  %% at: const bikeId = this.dockNetwork.findBike(dockId);
  FindBike[Find a bike at the dock]
  %% id: bike-held
  %% at: if (!bikeId || !this.dockNetwork.hold(dockId, bikeId)) return { ok: false, reason: 'no bike available' };
  BikeHeld{Bike found and held?}
  %% id: store-reservation
  %% at: const reservation = { memberId, dockId, bikeId, expiresAt: this.now() + this.holdMs(dockId) };
  Store[Store reservation, expires in the dock's minutes, 15 by default]
  %% id: refuse-dock
  %% at: if (!this.dockNetwork.hasDock(dockId)) return { ok: false, reason: 'unknown dock' };
  RefuseDock[Refuse: unknown dock]
  %% id: refuse-member
  %% at: if (r.memberId === memberId) return { ok: false, reason: 'member already has a reservation' };
  RefuseMember[Refuse: member already has a reservation]
  %% id: refuse-bike
  %% at: if (!bikeId || !this.dockNetwork.hold(dockId, bikeId)) return { ok: false, reason: 'no bike available' };
  RefuseBike[Refuse: no bike available]
  %% id: accept
  %% at: return { ok: true, reservation: { ...reservation } };
  Accept[Return ok and reservation]
  finish((end))

  start --> ExpireStale --> DockKnown
  DockKnown -->|no| RefuseDock --> finish
  DockKnown -->|yes| MemberHasOne
  MemberHasOne -->|yes| RefuseMember --> finish
  MemberHasOne -->|no| FindBike --> BikeHeld
  BikeHeld -->|no| RefuseBike --> finish
  BikeHeld -->|yes| Store --> Accept --> finish
```
