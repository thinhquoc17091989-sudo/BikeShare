# bike-share/riding/dock-network.state

```mermaid
stateDiagram-v2
  %% id: free
  %% at: const slots = Array.from({ length: slotsPerDock }, () => ({ state: 'free', bikeId: null, failures: 0 }));
  %% req: R2
  Free
  %% id: bike
  %% at: s.state = 'bike';
  Bike
  %% id: out-of-order
  %% at: s.state = 'out_of_order';
  %% req: R1
  OutOfOrder

  [*] --> Free: dock created
  Free --> Bike: placeBike
  Free --> Bike: lock succeeds, failures reset to 0
  Free --> Free: lock fails, failures below 3
  Free --> OutOfOrder: lock fails, third failure
  Bike --> Free: release
  OutOfOrder --> Free: resetSlot, failures reset to 0
```
