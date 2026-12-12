# bike-share/riding/ride-service.seq

```mermaid
sequenceDiagram
  participant HttpApi
  participant RideService
  participant Reservations
  participant DockNetwork
  participant Billing

  HttpApi->>RideService: unlock(memberId, dockId, bikeId)
  RideService->>DockNetwork: hasDock(dockId)
  RideService->>Billing: hasCard(memberId)
  RideService->>Reservations: consume(memberId, dockId, bikeId)
  Reservations-->>RideService: own / reserved-by-other / none
  opt no bike chosen
    RideService->>DockNetwork: findBike(dockId)
  end
  RideService->>DockNetwork: release(dockId, bikeId)
  RideService-->>HttpApi: accepted + rideId, or refusal reason

  HttpApi->>RideService: end(rideId, dockId, lockOk, battery)
  RideService->>DockNetwork: hasDock(dockId)
  RideService->>DockNetwork: findFreeSlot(dockId)
  RideService->>DockNetwork: lock(dockId, slot, bikeId, lockOk, battery)
  alt lock succeeded
    RideService->>Billing: chargeRide(memberId, rideId, startedAt, endedAt)
    Billing-->>RideService: fareCents, charged
    RideService-->>HttpApi: accepted, slot, fareCents, charged
  else lock failed
    RideService-->>HttpApi: refused, try again or slot out of order
  end
```
