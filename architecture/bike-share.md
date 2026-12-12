# bike-share

```mermaid
flowchart TD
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
| DockTerminals | Outside card readers and locks at the stations; send unlock, return, reset requests and broken reports | R2 R6 | approved |
| StatusPage | Shows operators each dock's free slots and bikes (public/index.html with its own stylesheet) | R8 | approved |
| TechnicianPage | Lists reported slots and bikes and lets a technician mark each fixed | R7 | approved |
| HttpApi | Receives HTTP requests with Node's http module, validates them and routes them to Riding and Maintenance; serves the static pages; builds all parts at start-up | R2 R3 R6 R7 R8 | approved |
| Maintenance | Keeps the in-memory list of reported slots and bikes, records reports and out-of-order slots, marks them fixed and triggers slot resets | R1 R6 R7 | approved |
| Riding | Subsystem that runs rides, reservations, docks, pricing and billing | R1 R2 R3 R4 R5 | approved |
| PaymentGateway | Outside gateway that charges the member's payment card | R5 | approved |

| Requirement | Statement |
|---|---|
| R1 | A dock has up to 20 slots; each slot is free, holding a bike, or out of order. A slot that fails to lock three times goes out of order until a technician resets it. |
| R2 | A member unlocks a bike at a dock with their card, rides, and returns it at any dock with a free slot. |
| R3 | A member can reserve a bike at a dock for 10 minutes; other members cannot unlock it, and an unused reservation expires. |
| R4 | Pricing: first 30 minutes included, then 0.15 EUR per started minute, capped at 12 EUR per day. |
| R5 | A ride is charged to the member's payment card when it ends, through the outside payment gateway. |
| R6 | Dock terminals send unlock, return and technician reset requests and report broken slots or bikes. |
| R7 | Technicians see the list of reported slots and bikes on a web page and mark each one fixed. |
| R8 | Operators see each dock's free slots and bikes on a status web page; a command-line script seeds the docks for testing. |
