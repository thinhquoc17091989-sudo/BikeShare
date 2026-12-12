Our city runs a bike share: 40 docking stations, about 600 bikes.

A dock holds up to 20 bikes. Each slot has a lock that is free, holding a bike, or out of order,
and a slot that fails to lock three times is taken out of order until a technician resets it.
Members unlock a bike at a dock with their card, ride, and return it at any dock with a free slot.
A member can reserve a bike at a dock for 10 minutes; other members cannot unlock a reserved bike,
and an unused reservation expires.

Pricing: the first 30 minutes of a ride are included, then 0.15 EUR per started minute, and a
day cap of 12 EUR. Members have an account with a payment card; a ride is charged when it ends,
through an outside payment gateway.

The dock terminals at the stations (card readers and locks, not ours to build) send unlock,
return and technician reset requests, and report a broken slot or bike. Technicians see the list
of reported slots and bikes on a small technician web page and mark each one fixed.

Operators see each dock's free slots and bikes on a small status web page (public/index.html with
its own stylesheet), and there is a command-line script in bin/ that seeds the docks for testing.

The team names the parts like this: HTTP API, Status page, Technician page, Dock terminals,
Payment gateway, Maintenance, and a Riding subsystem holding Ride service, Reservations,
Dock network, Pricing and Billing.

Write it in plain Node.js (ES modules), no framework and no database: keep state in memory.
Tests use node --test.

Design the architecture for this.
