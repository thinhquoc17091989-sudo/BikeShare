# platform

```mermaid
flowchart TB
  browsers[/Operator and technician browsers · Plain HTML and CSS pages with browser JavaScript/]
  server[Bike share server · Node.js, ES modules, built-in http and https, node --test; state in memory]
  terminals[[Dock terminals]]
  gateway[[Payment gateway]]
  browsers -->|status, reports, technician login · HTTP| server
  terminals -->|signed unlock, return, reset, broken reports · HTTPS| server
  server -->|charge · HTTPS| gateway
```

| Box | Kind | Built with | Holds | Why | Source | Status |
|---|---|---|---|---|---|---|
| browsers | client | Plain HTML and CSS pages with browser JavaScript | StatusPage, TechnicianPage | Small pages, no framework | prompt | approved |
| server | runtime | Node.js, ES modules, built-in http and https, node --test; state in memory | HttpApi, TerminalAuth, TechnicianAuth, Maintenance, Riding | Terminal traffic must use HTTPS; Node's built-in https and crypto cover TLS and HMAC-SHA256 with no new dependency. Terminal keys and the TLS certificate come from the environment. Changed: also holds TechnicianAuth, which uses Node's crypto (scrypt, random tokens) with no new dependency; technician accounts come from the environment and sessions stay in memory | prompt | approved |
| terminals | external | Card readers and locks at the stations | DockTerminals | Not ours to build; each holds its own signing key | prompt | approved |
| gateway | external | Outside payment service | PaymentGateway | Not ours to build | prompt | approved |
