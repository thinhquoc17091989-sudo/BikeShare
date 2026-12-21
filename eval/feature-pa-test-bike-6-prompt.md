Change request BIKE-6 (scenario test): the status page also flags each dock that needs the charging van.

Follow-up to the battery level on the status page: operators want one clear flag per dock instead of
reading the low-battery count. A dock needs the van when 3 or more of its bikes have a low battery.

Scope: Dock network decides the flag from the low-battery count it already keeps. The HTTP API adds
the flag to the dock status JSON (existing fields unchanged). The status page shows "needs van" in
the low battery column. No change to the dock terminals.

Propose the architecture change first, for review. Do not change the code yet.
