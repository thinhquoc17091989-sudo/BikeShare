Change request BIKE-3: reservations last 15 minutes instead of 10.

A reservation holds a bike for 15 minutes instead of 10. Other members still cannot unlock a reserved
bike, and an unused reservation still expires (now after 15 minutes).

Scope: Reservations changes the hold time. Ride service: no change expected; check the
reserved-by-another-member check.

Propose the architecture change first, for review, including the behaviour views that show the hold
time. Do not change the code yet.
