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
| HttpApi |  |  | approved | - |
| TerminalAuth | Verifies the HMAC-SHA256 signature of a terminal request (method, path, timestamp, nonce, body) with that terminal's key read from the environment; refuses a missing or wrong signature, a timestamp older than 60 seconds and a nonce already seen within that window | R9 R10 R11 | approved | - |
| TechnicianAuth | Checks a technician's name and password against the accounts read from the environment (passwords stored only as salted hashes) and opens a session with a random token held in memory that expires after 8 hours; says whether a presented session is valid and whose it is; refuses an unknown name, a wrong password and a missing, unknown or expired session | R12 R13 | approved | src/technician-auth.js, test/technician-auth.test.js |
