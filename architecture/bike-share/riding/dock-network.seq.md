# bike-share/riding/dock-network.seq

```mermaid
sequenceDiagram
  participant RideService
  participant DockNetwork
  participant Maintenance
  participant HttpApi

  RideService->>DockNetwork: lock(dockId, slot, bikeId, lockOk)
  alt lock fails for the third time
    DockNetwork->>Maintenance: onOutOfOrder(dockId, slot)
    DockNetwork-->>RideService: locked false, outOfOrder true
  else lock fails earlier
    DockNetwork-->>RideService: locked false, outOfOrder false
  else lock succeeds
    DockNetwork-->>RideService: locked true
  end

  Maintenance->>DockNetwork: resetSlot(dockId, slot)
  DockNetwork-->>Maintenance: true if the slot was out of order
  Maintenance->>DockNetwork: bikeFixed(bikeId)
  DockNetwork-->>Maintenance: true if bikeId is a non-empty string

  HttpApi->>DockNetwork: status(dockId)
  DockNetwork-->>HttpApi: slots, freeSlots, bikes, outOfOrder, or null for an unknown dock
```
