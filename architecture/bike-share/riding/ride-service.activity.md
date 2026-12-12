# bike-share/riding/ride-service.activity

```mermaid
flowchart TD
  start((start))
  %% id: known-dock
  %% at: if (!this.dockNetwork.hasDock(dockId)) return { accepted: false, reason: 'unknown dock' };
  KnownDock{Dock exists?}
  %% id: has-card
  %% at: if (!this.billing.hasCard(memberId)) return { accepted: false, reason: 'no card on account' };
  HasCard{Member has a card?}
  %% id: already-riding
  %% at: if (r.memberId === memberId) return { accepted: false, reason: 'member already riding' };
  AlreadyRiding{Member already riding?}
  %% id: consume-reservation
  %% at: const check = this.reservations.consume({ memberId, dockId, bikeId });
  Consume[Check and consume reservation]
  %% id: reserved-by-other
  %% at: if (check.status === 'reserved-by-other') return { accepted: false, reason: 'bike reserved by another member' };
  ReservedByOther{Reserved by another member?}
  %% id: choose-bike
  %% at: let chosen = check.status === 'own' ? check.bikeId : bikeId;
  Choose[Pick own reserved bike or requested bike]
  %% id: need-bike
  %% at: if (!chosen) chosen = this.dockNetwork.findBike(dockId);
  NeedBike{No bike chosen?}
  FindBike[Find a bike at the dock]
  %% id: release-bike
  %% at: if (!chosen || !this.dockNetwork.release(dockId, chosen)) return { accepted: false, reason: 'no bike available' };
  Release{Bike found and released?}
  %% id: start-ride
  %% at: this.rides.set(ride.rideId, ride);
  StartRide[Record the ride]
  refused[Refuse with reason]
  accepted[Accept with rideId and bikeId]
  finish((end))

  start --> KnownDock
  KnownDock -->|no| refused
  KnownDock -->|yes| HasCard
  HasCard -->|no| refused
  HasCard -->|yes| AlreadyRiding
  AlreadyRiding -->|yes| refused
  AlreadyRiding -->|no| Consume
  Consume --> ReservedByOther
  ReservedByOther -->|yes| refused
  ReservedByOther -->|no| Choose
  Choose --> NeedBike
  NeedBike -->|yes| FindBike
  NeedBike -->|no| Release
  FindBike --> Release
  Release -->|no| refused
  Release -->|yes| StartRide
  StartRide --> accepted
  accepted --> finish
  refused --> finish
```
