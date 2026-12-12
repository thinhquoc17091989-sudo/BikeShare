# bike-share/riding

```mermaid
flowchart TD
  HttpApi[HTTP API]
  Maintenance[Maintenance]
  PaymentGateway[[Payment gateway]]
  %% detail: bike-share/riding/ride-service.activity
  RideService[Ride service]
  %% detail: bike-share/riding/reservations.activity
  Reservations[Reservations]
  %% detail: bike-share/riding/dock-network.state
  DockNetwork[Dock network]
  Pricing[Pricing]
  Billing[Billing]
  HttpApi -->|unlock, return| RideService
  RideService -->|ride result| HttpApi
  HttpApi -->|reserve bike| Reservations
  HttpApi -->|dock status request| DockNetwork
  DockNetwork -->|free slots, bikes per dock| HttpApi
  Maintenance -->|slot reset, bike fixed| DockNetwork
  DockNetwork -->|slot out of order| Maintenance
  RideService -->|check and consume reservation| Reservations
  RideService -->|lock, release, find free slot| DockNetwork
  RideService -->|ended ride| Billing
  Reservations -->|hold, release bike| DockNetwork
  Billing -->|minutes, day total| Pricing
  Pricing -->|fare| Billing
  Billing -->|charge ride · HTTPS| PaymentGateway
```

| Element | Responsibility | Requirements | Status | Code |
|---|---|---|---|---|
| HttpApi |  |  | approved | - |
| Maintenance |  |  | approved | - |
| PaymentGateway |  |  | approved | - |
| RideService | Unlocks a bike for a member with a card, refuses a bike reserved by another member, ends a ride at a dock with a free slot and hands the ended ride to Billing | R2 R3 | approved | - |
| Reservations | Holds a bike at a dock for one member for 15 minutes, rejects other members' unlocks and expires unused reservations | R3 | approved | - |
| DockNetwork | Holds the 40 docks of up to 20 slots in memory; each slot is free, holding a bike or out of order; counts lock failures and takes a slot out of order after three until reset; reports free slots and bikes; seeded by bin/seed-docks.js | R1 R2 R8 | approved | bin/seed-docks.js, src/dock-network.js, test/dock-network.test.js |
| Pricing | Computes a fare: 30 minutes included, 0.15 EUR per started minute after, capped at 12 EUR per member per day | R4 | approved | - |
| Billing | Keeps each member's account and card and day totals, asks Pricing for the fare and charges the card through the payment gateway when a ride ends | R4 R5 | approved | - |
