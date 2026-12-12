# bike-share/riding/dock-network.seq

```mermaid
sequenceDiagram
  participant RideService
  participant DockNetwork
  participant Maintenance
  participant HttpApi

  RideService->>DockNetwork: lock(dockId, slot, bikeId, lockOk, battery)
  alt lock fails for the third time
    DockNetwork->>Maintenance: onOutOfOrder(dockId, slot)
    DockNetwork-->>RideService: locked false, outOfOrder true
  else lock fails earlier
    DockNetwork-->>RideService: locked false, outOfOrder false
  else lock succeeds
    Note over DockNetwork: stores the battery level of bikeId when one is given
    DockNetwork-->>RideService: locked true
  end

  Maintenance->>DockNetwork: resetSlot(dockId, slot)
  DockNetwork-->>Maintenance: true if the slot was out of order
  Maintenance->>DockNetwork: bikeFixed(bikeId)
  DockNetwork-->>Maintenance: true if bikeId is a non-empty string

  HttpApi->>DockNetwork: reportBattery(dockId, bikeId, battery)
  DockNetwork-->>HttpApi: ok, or refused for an unknown dock or a bike not docked there

  HttpApi->>DockNetwork: status(dockId)
  DockNetwork-->>HttpApi: slots, freeSlots, bikes, outOfOrder, lowBattery, or null for an unknown dock
```
