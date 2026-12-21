# ADR 0001 · Two containers instead of one microservice for each box in the diagram

> English version of [docs/adr/0001-dos-contenedores.md](../../docs/adr/0001-dos-contenedores.md). If the two are different, the Spanish one is correct.

- **Status:** accepted (2026-12-15)
- **Context:** the first diagram shows four services behind YARP (Authentication/Profiles,
  Progress/Achievements, Game Management and Generator). There is only one user, and the goal is a cost
  of $0 in Azure Container Apps, so the containers must scale to zero. Each stopped container has its own
  cold start. In a chain of services, these waiting times add up while a 6-year-old child is waiting.

## Decision

Two containers:

| Container | Content | State | Ingress |
|---|---|---|---|
| `api` | YARP gateway + Profiles, Sessions and Progress modules (Minimal APIs) | With state (Cosmos DB) | External |
| `motor` | Dynamic problem generator + adaptive difficulty | No state | Internal only (`http://motor`) |

The limits between the services in the diagram stay the same, but as modules inside `api`.

## Consequences

- There are two cold starts at most. When the PWA opens, it will call `/health` and `/api/motor/health`
  to wake up both containers before the child chooses a challenge.
- To move a module to its own container, we only need to add a route and a cluster in the
  `ReverseProxy` section of `appsettings.json`. The clients do not change.
- One replica that is always on (≈650,000 vCPU·s a month with 0.25 vCPU) would use more than the free
  amount of Container Apps (180,000 vCPU·s a month), so we do not do this.
