Change request BIKE-2: dock terminals sign every request and use HTTPS.

Every request from a dock terminal (card unlock, return, technician reset, broken report) is signed
with the terminal's own key. The terminal link moves to HTTPS.

Why: terminals talk to the HTTP API over plain HTTP with no proof of who is sending. A forged
request could unlock a bike on another member's card.

New requirements: every terminal request is signed (HMAC-SHA256 over method, path, timestamp, nonce
and body); a missing, wrong, older than 60 seconds or replayed request is refused with 401. Terminal
traffic uses HTTPS only. Terminal keys come from the environment, never from the repository.

Scope: a new part Terminal auth verifies signatures and rejects replays; the HTTP API uses it on the
four terminal routes.

Propose the architecture change first, for review. Do not change the code yet.
