# platform

```mermaid
flowchart TB
  browsers[/Operator and technician browsers · Plain HTML and CSS pages with browser JavaScript/]
  server[Bike share server · Node.js, ES modules, built-in http, node --test; state in memory]
  terminals[[Dock terminals]]
  gateway[[Payment gateway]]
  browsers -->|status, reports · HTTP| server
  terminals -->|unlock, return, reset · HTTP| server
  server -->|charge · HTTPS| gateway
```

| Box | Kind | Built with | Holds | Why | Source | Status |
|---|---|---|---|---|---|---|
| browsers | client | Plain HTML and CSS pages with browser JavaScript | StatusPage, TechnicianPage | Small pages, no framework | prompt | approved |
| server | runtime | Node.js, ES modules, built-in http, node --test; state in memory | HttpApi, Maintenance, Riding | Plain Node, no framework, no database | prompt | approved |
| terminals | external | Card readers and locks at the stations | DockTerminals | Not ours to build | prompt | approved |
| gateway | external | Outside payment service | PaymentGateway | Not ours to build | prompt | approved |
