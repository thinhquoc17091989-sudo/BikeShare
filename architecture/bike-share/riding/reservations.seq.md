# bike-share/riding/reservations.seq

```mermaid
sequenceDiagram
  participant HttpApi
  participant RideService
  participant Reservations
  participant DockNetwork
  participant ReservationSettings

  HttpApi->>Reservations: reserve(memberId, dockId)
  Reservations->>Reservations: expire()
  loop each reservation past its expiry
    Reservations->>DockNetwork: releaseHold(bikeId)
  end
  Reservations->>DockNetwork: hasDock(dockId)
  alt unknown dock, member already holds one
    Reservations-->>HttpApi: refused, reason
  else dock known
    Reservations->>DockNetwork: findBike(dockId)
    Reservations->>DockNetwork: hold(dockId, bikeId)
    alt no bike or hold failed
      Reservations-->>HttpApi: refused, no bike available
    else held
      Reservations->>ReservationSettings: get(dockId)
      ReservationSettings-->>Reservations: minutes, or 15
      Reservations-->>HttpApi: ok + reservation (expires in the dock's minutes)
    end
  end

  RideService->>Reservations: consume(memberId, dockId, bikeId)
  Reservations->>Reservations: expire()
  loop each reservation past its expiry
    Reservations->>DockNetwork: releaseHold(bikeId)
  end
  alt member's own reservation at the dock
    Reservations->>DockNetwork: releaseHold(bikeId)
    Reservations-->>RideService: own + bikeId
  else bike reserved by another member
    Reservations-->>RideService: reserved-by-other
  else
    Reservations-->>RideService: none
  end
```
