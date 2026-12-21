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
  ReservationSettings[(Reservation settings)]
  HttpApi -->|unlock, return with battery level| RideService
  RideService -->|ride result| HttpApi
  HttpApi -->|reserve bike| Reservations
  HttpApi -->|dock status request| DockNetwork
  DockNetwork -->|free slots, bikes, low-battery bikes, needs-van flag per dock| HttpApi
  Maintenance -->|slot reset, bike fixed| DockNetwork
  DockNetwork -->|slot out of order| Maintenance
  RideService -->|check and consume reservation| Reservations
  RideService -->|lock with battery level, release, find free slot| DockNetwork
  RideService -->|ended ride| Billing
  Reservations -->|hold, release bike| DockNetwork
  Billing -->|minutes, day total| Pricing
  Pricing -->|fare| Billing
  Billing -->|charge ride · HTTPS| PaymentGateway
  HttpApi -->|battery report| DockNetwork
  DockNetwork -->|battery stored, or bike not docked| HttpApi
  HttpApi -->|set, clear, read reservation minutes for a dock| ReservationSettings
  ReservationSettings -->|reservation minutes per dock, or refused| HttpApi
  Reservations -->|minutes for a dock| ReservationSettings
  ReservationSettings -->|minutes, or default 15| Reservations
```

| Element | Responsibility | Requirements | Status | Code |
|---|---|---|---|---|
| HttpApi |  |  | approved | - |
| Maintenance |  |  | approved | - |
| PaymentGateway |  |  | approved | - |
| RideService | Unlocks a bike for a member with a card, refuses a bike reserved by another member, ends a ride at a dock with a free slot, passing the battery level of the returned bike to Dock network when the lock succeeds, and hands the ended ride to Billing | R2 R3 R15 | approved | - |
| Reservations | Holds a bike at a dock for one member, rejects other members' unlocks and expires unused reservations; changed: the hold lasts the minutes Reservation settings gives for that dock (15 when the dock has no setting), read when the reservation is made, so a held reservation keeps its expiry when the setting changes | R3 R17 | approved | - |
| DockNetwork | Holds the 40 docks of up to 20 slots in memory; each slot is free, holding a bike or out of order; counts lock failures and takes a slot out of order after three until reset; stores the latest battery level (0 to 100) per bike, set when a lock succeeds with a level and by a battery report for a bike that is docked at that dock; reports free slots and bikes per dock as before, plus lowBattery, the count of docked bikes below 20 % (a bike with no level yet is not counted); new: also reports needsVan per dock, true when lowBattery is 3 or more, derived from that count at report time with no extra state; seeded by bin/seed-docks.js | R1 R2 R8 R15 R16 R19 | approved | bin/seed-docks.js, src/dock-network.js, test/dock-network.test.js |
| Pricing | Computes a fare: 30 minutes included, 0.15 EUR per started minute after, capped at 12 EUR per member per day | R4 | approved | - |
| Billing | Keeps each member's account and card and day totals, asks Pricing for the fare and charges the card through the payment gateway when a ride ends; unchanged: reserved minutes are not charged | R4 R5 R18 | approved | - |
| ReservationSettings | New: keeps in memory the reservation time in minutes per dock, as a whole number from 1 to 120; answers the default of 15 for a dock with no setting; refuses an unknown dock or an invalid value; lets ops set and clear a dock's value at run time; settings are lost on restart, like all state in this server | R3 R17 | approved | src/reservation-settings.js, test/reservation-settings.test.js |
