Change request BIKE-4: show each dock's bike battery level on the status page.

The status page shows, per dock, how many bikes have a low battery (below 20 %), so operators can
send a charging van. E-bikes are being added to the fleet; operators find flat bikes only when
members complain.

New requirement: each bike's battery level (0 to 100) is reported by the dock terminal on return,
and every 10 minutes while the bike is docked. A level outside 0 to 100 is rejected with 400.

Scope: Dock terminals send the battery level with each return and in a periodic report. The HTTP
API accepts the battery field and offers a new periodic report route (signed like the other
terminal routes). Dock network stores the battery level per bike and counts the low-battery bikes
per dock. The status page gets a new column "low battery". The existing status JSON fields stay
unchanged, so the technician page and other clients keep working.

Propose the architecture change first, for review. Do not change the code yet.
