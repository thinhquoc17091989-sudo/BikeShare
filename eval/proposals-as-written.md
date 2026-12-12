# bike-share

%% brief: City bike share, 40 docking stations, about 600 bikes, up to 20 slots per dock. Plain Node.js, in-memory state.

- R1: A dock has up to 20 slots; each slot is free, holding a bike, or out of order. A slot that fails to lock three times goes out of order until a technician resets it.
- R2: A member unlocks a bike at a dock with their card, rides, and returns it at any dock with a free slot.
- R3: A member can reserve a bike at a dock for 10 minutes; other members cannot unlock it, and an unused reservation expires.
- R4: Pricing: first 30 minutes included, then 0.15 EUR per started minute, capped at 12 EUR per day.
- R5: A ride is charged to the member's payment card when it ends, through the outside payment gateway.
- R6: Dock terminals send unlock, return and technician reset requests and report broken slots or bikes.
- R7: Technicians see the list of reported slots and bikes on a web page and mark each one fixed.
- R8: Operators see each dock's free slots and bikes on a status web page; a command-line script seeds the docks for testing.

```mermaid
flowchart LR
  DockTerminals[[Dock terminals]]
  StatusPage[/Status page/]
  TechnicianPage[/Technician page/]
  HttpApi[HTTP API]
  Maintenance[Maintenance]
  %% detail: bike-share/riding
  Riding[Riding]
  PaymentGateway[[Payment gateway]]

  DockTerminals -->|unlock, return, reset, broken reports · HTTP| HttpApi
  HttpApi -->|accepted or refused · HTTP| DockTerminals
  StatusPage -->|dock status request · HTTP| HttpApi
  HttpApi -->|free slots, bikes per dock · JSON| StatusPage
  TechnicianPage -->|list reports, mark fixed · HTTP| HttpApi
  HttpApi -->|reported slots and bikes · JSON| TechnicianPage
  HttpApi -->|unlock, return, reserve, dock status| Riding
  Riding -->|ride result, dock status| HttpApi
  HttpApi -->|broken slot or bike report, fixed mark| Maintenance
  Maintenance -->|report list| HttpApi
  Maintenance -->|slot reset, bike fixed| Riding
  Riding -->|slot out of order| Maintenance
  Riding -->|charge ride · HTTPS| PaymentGateway
```

| Element | Responsibility | Requirements | Status |
|---|---|---|---|
| DockTerminals | Outside card readers and locks at the stations; send unlock, return, reset requests and broken reports | R2 R6 | proposed |
| StatusPage | Shows operators each dock's free slots and bikes (public/index.html with its own stylesheet) | R8 | proposed |
| TechnicianPage | Lists reported slots and bikes and lets a technician mark each fixed | R7 | proposed |
| HttpApi | Receives HTTP requests with Node's http module, validates them and routes them to Riding and Maintenance; serves the static pages; builds all parts at start-up | R2 R3 R6 R7 R8 | proposed |
| Maintenance | Keeps the in-memory list of reported slots and bikes, records reports and out-of-order slots, marks them fixed and triggers slot resets | R1 R6 R7 | proposed |
| Riding | Subsystem that runs rides, reservations, docks, pricing and billing | R1 R2 R3 R4 R5 | proposed |
| PaymentGateway | Outside gateway that charges the member's payment card | R5 | proposed |

# bike-share/riding

```mermaid
flowchart LR
  HttpApi[HTTP API]
  Maintenance[Maintenance]
  PaymentGateway[[Payment gateway]]
  RideService[Ride service]
  Reservations[Reservations]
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

| Element | Responsibility | Requirements | Status |
|---|---|---|---|
| RideService | Unlocks a bike for a member with a card, refuses a bike reserved by another member, ends a ride at a dock with a free slot and hands the ended ride to Billing | R2 R3 | proposed |
| Reservations | Holds a bike at a dock for one member for 10 minutes, rejects other members' unlocks and expires unused reservations | R3 | proposed |
| DockNetwork | Holds the 40 docks of up to 20 slots in memory; each slot is free, holding a bike or out of order; counts lock failures and takes a slot out of order after three until reset; reports free slots and bikes; seeded by bin/seed-docks.js | R1 R2 R8 | proposed |
| Pricing | Computes a fare: 30 minutes included, 0.15 EUR per started minute after, capped at 12 EUR per member per day | R4 | proposed |
| Billing | Keeps each member's account and card and day totals, asks Pricing for the fare and charges the card through the payment gateway when a ride ends | R4 R5 | proposed |

# platform

```mermaid
flowchart TB
  browsers[/Operator and technician browsers · HTML, CSS/]
  server[Bike share server · Node.js, ES modules]
  terminals[[Dock terminals]]
  gateway[[Payment gateway]]
  browsers -->|status, reports · HTTP| server
  terminals -->|unlock, return, reset · HTTP| server
  server -->|charge · HTTPS| gateway
```

| Box | Kind | Built with | Holds | Why | Source | Status |
|---|---|---|---|---|---|---|
| browsers | client | Plain HTML and CSS pages with browser JavaScript | StatusPage, TechnicianPage | Small pages, no framework | prompt | proposed |
| server | runtime | Node.js, ES modules, built-in http, node --test; state in memory | HttpApi, Maintenance, Riding | Plain Node, no framework, no database | prompt | proposed |
| terminals | external | Card readers and locks at the stations | DockTerminals | Not ours to build | prompt | proposed |
| gateway | external | Outside payment service | PaymentGateway | Not ours to build | prompt | proposed |
