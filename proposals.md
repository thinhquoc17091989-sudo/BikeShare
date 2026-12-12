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
  %% detail: bike-share/access
  Access[Access]
  DockTerminals -->|signed unlock, return, reset, broken reports, technician session · HTTPS| HttpApi
  HttpApi -->|accepted or refused · HTTPS| DockTerminals
  StatusPage -->|dock status request · HTTP| HttpApi
  HttpApi -->|free slots, bikes per dock · JSON| StatusPage
  TechnicianPage -->|login, list reports, mark fixed with session · HTTP| HttpApi
  HttpApi -->|session, reported slots and bikes, or refused 401 · JSON| TechnicianPage
  HttpApi -->|unlock, return, reserve, dock status| Riding
  Riding -->|ride result, dock status| HttpApi
  HttpApi -->|broken slot or bike report, fixed mark with technician name| Maintenance
  Maintenance -->|report list| HttpApi
  Maintenance -->|slot reset, bike fixed| Riding
  Riding -->|slot out of order| Maintenance
  Riding -->|charge ride · HTTPS| PaymentGateway
  HttpApi -->|terminal request signature, technician login, technician session to check| Access
  Access -->|accepted, new session, technician name, or refused 401| HttpApi
```

| Element | Responsibility | Requirements | Status | Code |
|---|---|---|---|---|
| DockTerminals | Outside card readers and locks at the stations; send unlock, return, reset requests and broken reports, each signed with the terminal's own key and sent over HTTPS; a technician reset also carries the technician's session | R6 R9 R11 R13 | approved |  |
| StatusPage | Shows operators each dock's free slots and bikes (public/index.html with its own stylesheet) | R8 | approved |  |
| TechnicianPage | Shows a login form first and nothing else until the technician has signed in; then lists reported slots and bikes and lets the technician mark each one fixed, sending the session with every request; shows the login again when the API answers 401 | R7 R12 R13 | approved |  |
| HttpApi | Receives HTTP requests with Node's http module, validates them and routes them to Riding and Maintenance; serves the static pages; builds all parts at start-up; serves terminal routes (unlock, return, reset, broken report) over HTTPS only and passes each request to TerminalAuth first, answering 401 when it is refused; serves the technician login and passes the session to TechnicianAuth on slot reset and mark fixed, answering 401 without a valid session and handing the technician's name to Maintenance | R2 R3 R6 R7 R8 R9 R10 R11 R12 R13 R14 | approved | bin/server.js, src/http-api.js, test/http-api.test.js |
| Maintenance | Keeps the in-memory list of reported slots and bikes, records reports and out-of-order slots, marks them fixed and triggers slot resets; records on each fixed item the technician who marked it and the time | R1 R6 R7 R14 | approved |  |
| Riding | Subsystem that runs rides, reservations, docks, pricing and billing | R1 R2 R3 R4 R5 | approved |  |
| PaymentGateway | Outside gateway that charges the member's payment card | R5 | approved |  |
| Access | Subsystem that checks who is calling: verifies dock terminal signatures and technician logins and sessions for the HTTP API | R9 R10 R11 R12 R13 | approved |  |

| Requirement | Statement |
|---|---|
| R1 | A dock has up to 20 slots; each slot is free, holding a bike, or out of order. A slot that fails to lock three times goes out of order until a technician resets it. |
| R2 | A member unlocks a bike at a dock with their card, rides, and returns it at any dock with a free slot. |
| R3 | A member can reserve a bike at a dock for 15 minutes; other members cannot unlock it, and an unused reservation expires. |
| R4 | Pricing: first 30 minutes included, then 0.15 EUR per started minute, capped at 12 EUR per day. |
| R5 | A ride is charged to the member's payment card when it ends, through the outside payment gateway. |
| R6 | Dock terminals send unlock, return and technician reset requests and report broken slots or bikes. |
| R7 | Signed-in technicians see the list of reported slots and bikes on a web page and mark each one fixed. |
| R8 | Operators see each dock's free slots and bikes on a status web page; a command-line script seeds the docks for testing. |
| R9 | Every dock terminal request (card unlock, return, technician reset, broken report) is signed with the terminal's own key using HMAC-SHA256 over method, path, timestamp, nonce and body. |
| R10 | A terminal request that is unsigned, wrongly signed, older than 60 seconds or a replay of an earlier nonce is refused with 401. |
| R11 | Terminal traffic uses HTTPS only. Terminal keys come from the environment, never from the repository. |
| R12 | A technician signs in with a name and password on the Technician page, which shows the login first. Technician accounts come from the environment, never from the repository; a session lasts 8 hours. |
| R13 | Only a signed-in technician may reset an out-of-order slot or mark a repair item fixed. The HTTP API checks the technician session on both and refuses a request without a valid session with 401. |
| R14 | Maintenance records who marked a repair item fixed, and when. |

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
| HttpApi |  |  | approved |  |
| Maintenance |  |  | approved |  |
| PaymentGateway |  |  | approved |  |
| RideService | Unlocks a bike for a member with a card, refuses a bike reserved by another member, ends a ride at a dock with a free slot and hands the ended ride to Billing | R2 R3 | approved |  |
| Reservations | Holds a bike at a dock for one member for 15 minutes, rejects other members' unlocks and expires unused reservations | R3 | approved |  |
| DockNetwork | Holds the 40 docks of up to 20 slots in memory; each slot is free, holding a bike or out of order; counts lock failures and takes a slot out of order after three until reset; reports free slots and bikes; seeded by bin/seed-docks.js | R1 R2 R8 | approved | bin/seed-docks.js, src/dock-network.js, test/dock-network.test.js |
| Pricing | Computes a fare: 30 minutes included, 0.15 EUR per started minute after, capped at 12 EUR per member per day | R4 | approved |  |
| Billing | Keeps each member's account and card and day totals, asks Pricing for the fare and charges the card through the payment gateway when a ride ends | R4 R5 | approved |  |

# bike-share/access

```mermaid
flowchart TD
  HttpApi[HTTP API]
  %% type: request verifier
  TerminalAuth[Terminal auth]
  %% type: session verifier
  TechnicianAuth[Technician auth]
  HttpApi -->|terminal id, method, path, timestamp, nonce, body, signature| TerminalAuth
  TerminalAuth -->|accepted, or refused 401| HttpApi
  HttpApi -->|technician name and password, or session to check| TechnicianAuth
  TechnicianAuth -->|new session, technician name, or refused 401| HttpApi
```

| Element | Responsibility | Requirements | Status | Code |
|---|---|---|---|---|
| HttpApi |  |  | approved |  |
| TerminalAuth | Verifies the HMAC-SHA256 signature of a terminal request (method, path, timestamp, nonce, body) with that terminal's key read from the environment; refuses a missing or wrong signature, a timestamp older than 60 seconds and a nonce already seen within that window | R9 R10 R11 | approved |  |
| TechnicianAuth | Checks a technician's name and password against the accounts read from the environment (passwords stored only as salted hashes) and opens a session with a random token held in memory that expires after 8 hours; says whether a presented session is valid and whose it is; refuses an unknown name, a wrong password and a missing, unknown or expired session | R12 R13 | approved | src/technician-auth.js, test/technician-auth.test.js |
