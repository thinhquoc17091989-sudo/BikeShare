Change request BIKE-1: technician login for slot reset and repair fixes.

Only signed-in technicians may reset an out-of-order slot and mark a repair item fixed.

Why: today anyone who can reach the server can reset slots and close repair items.

Scope: the Technician page adds a login and shows it first. The HTTP API checks the technician
session on slot reset and mark fixed, and rejects a request without a valid session with 401.
Maintenance records who marked an item fixed, and when.

Propose the architecture change first, for review. Do not change the code yet.
