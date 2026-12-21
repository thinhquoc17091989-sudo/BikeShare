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
  DockTerminals -->|signed unlock, return with battery level, battery report, reset, broken reports, technician session · HTTPS| HttpApi
  HttpApi -->|accepted or refused · HTTPS| DockTerminals
  StatusPage -->|dock status request · HTTP| HttpApi
  HttpApi -->|free slots, bikes, low-battery bikes, needs-van flag per dock · JSON| StatusPage
  TechnicianPage -->|login, list reports, mark fixed with session · HTTP| HttpApi
  HttpApi -->|session, reported slots and bikes, or refused 401 · JSON| TechnicianPage
  HttpApi -->|unlock, return with battery level, battery report, reserve, dock status, reservation minutes per dock set or cleared| Riding
  Riding -->|ride result, battery report result, dock status with needs-van flag, reservation minutes per dock| HttpApi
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
| DockTerminals | Outside card readers and locks at the stations; send unlock, return, reset requests and broken reports, each signed with the terminal's own key and sent over HTTPS; a technician reset also carries the technician's session; send each bike's battery level (0 to 100) with every return and in a signed battery report every 10 minutes while the bike is docked | R6 R9 R11 R13 R15 | approved | - |
| StatusPage | Shows operators each dock's free slots, bikes and low-battery bikes; the "low battery" column shows the lowBattery count and, for a dock whose needsVan flag is true, also the text "needs van"; the existing columns stay (public/index.html with its own stylesheet) | R8 R16 R19 | approved | - |
| TechnicianPage | Shows a login form first and nothing else until the technician has signed in; then lists reported slots and bikes and lets the technician mark each one fixed, sending the session with every request; shows the login again when the API answers 401 | R7 R12 R13 | approved | - |
| HttpApi | Receives HTTP requests with Node's http module, validates them and routes them to Riding and Maintenance; serves the static pages; builds all parts at start-up; serves terminal routes (unlock, return, reset, broken report, battery report) over HTTPS only and passes each request to TerminalAuth first, answering 401 when it is refused; accepts an optional battery field on return and a new signed route POST /api/battery (dockId, bikeId, battery) and answers 400 for a battery level that is not a number from 0 to 100; returns the existing status JSON fields unchanged plus a lowBattery count per dock and new: a needsVan boolean per dock, copied from Dock network's dock status without being recomputed, so the technician page and other clients keep working; serves the technician login and passes the session to TechnicianAuth on slot reset and mark fixed, answering 401 without a valid session and handing the technician's name to Maintenance; new: serves GET, PUT and DELETE /api/docks/:dockId/reservation-minutes so ops can read, set and clear a dock's reservation time, requires a valid technician session (checked by Access) on PUT and DELETE and answers 401 without one, and answers 400 for a value that is not a whole number of minutes from 1 to 120 | R2 R3 R6 R7 R8 R9 R10 R11 R12 R13 R14 R15 R16 R17 R19 | approved | bin/server.js, src/http-api.js, test/http-api.test.js |
| Maintenance | Keeps the in-memory list of reported slots and bikes, records reports and out-of-order slots, marks them fixed and triggers slot resets; records on each fixed item the technician who marked it and the time | R1 R6 R7 R14 | approved | - |
| Riding | Subsystem that runs rides, reservations, docks, pricing and billing, and keeps each bike's battery level; now also keeps the reservation time per dock | R1 R2 R3 R4 R5 R15 R16 R17 R18 | approved | - |
| PaymentGateway | Outside gateway that charges the member's payment card | R5 | approved | - |
| Access | Subsystem that checks who is calling: verifies dock terminal signatures and technician logins and sessions for the HTTP API | R9 R10 R11 R12 R13 | approved | - |

| Requirement | Statement |
|---|---|
| R1 | A dock has up to 20 slots; each slot is free, holding a bike, or out of order. A slot that fails to lock three times goes out of order until a technician resets it. |
| R2 | A member unlocks a bike at a dock with their card, rides, and returns it at any dock with a free slot. |
| R3 | A member can reserve a bike at a dock; the reservation lasts 15 minutes unless ops have set another time for that dock; other members cannot unlock it, and an unused reservation expires. |
| R4 | Pricing: first 30 minutes included, then 0.15 EUR per started minute, capped at 12 EUR per day. |
| R5 | A ride is charged to the member's payment card when it ends, through the outside payment gateway. |
| R6 | Dock terminals send unlock, return and technician reset requests and report broken slots or bikes. |
| R7 | Signed-in technicians see the list of reported slots and bikes on a web page and mark each one fixed. |
| R8 | Operators see each dock's free slots, bikes and low-battery bikes on a status web page; a command-line script seeds the docks for testing. |
| R9 | Every dock terminal request (card unlock, return, technician reset, broken report, battery report) is signed with the terminal's own key using HMAC-SHA256 over method, path, timestamp, nonce and body. |
| R10 | A terminal request that is unsigned, wrongly signed, older than 60 seconds or a replay of an earlier nonce is refused with 401. |
| R11 | Terminal traffic uses HTTPS only. Terminal keys come from the environment, never from the repository. |
| R12 | A technician signs in with a name and password on the Technician page, which shows the login first. Technician accounts come from the environment, never from the repository; a session lasts 8 hours. |
| R13 | Only a signed-in technician may reset an out-of-order slot or mark a repair item fixed. The HTTP API checks the technician session on both and refuses a request without a valid session with 401. |
| R14 | Maintenance records who marked a repair item fixed, and when. |
| R15 | Each bike's battery level (0 to 100) is reported by the dock terminal on return and every 10 minutes while the bike is docked. A level outside 0 to 100 is refused with 400. |
| R16 | Dock network stores the latest battery level per bike and counts, per dock, the docked bikes with a level below 20 %. The status page shows the count in a "low battery" column; the existing status JSON fields stay unchanged so the technician page and other clients keep working. |
| R17 | Ops can set, read and clear the reservation time (in minutes) per dock without a deploy. A dock with no setting keeps the default of 15 minutes. A change applies to reservations made after it; reservations already held keep their expiry. |
| R18 | Billing is unchanged: the reservation time is not charged, and the open question whether reserved minutes are billed stays out of this change. |
| R19 | A dock needs the charging van when 3 or more of its docked bikes have a low battery (below 20 %). Dock network decides this flag from the low-battery count it already keeps; the HTTP API adds it to the dock status JSON as needsVan, existing fields unchanged; the status page shows "needs van" in the low battery column. Dock terminals are unchanged. |
