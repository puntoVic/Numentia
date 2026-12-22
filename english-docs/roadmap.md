# Numentia roadmap

> English version of [docs/hoja-de-ruta.md](../docs/hoja-de-ruta.md). If the two are different, the Spanish one is correct.

**Numentia** is a mental-math app for children.
This is a living document: we update it at the end of each iteration.

## Done

- **.NET 10 backend:** YARP gateway + Minimal APIs (`api`) and an internal service called `motor` ([ADR 0001](adr/0001-two-containers.md)).
- **Problem engine (`motor`):** 6 challenges × 5 levels. It creates the problems in memory and changes the difficulty to match the child.
- **PWA (React + Vite):** a menu with the challenges, games of 10 problems, and a result screen with stars. Progress is saved on the tablet.
- **Visual help** with ten-frames after a mistake.
- **Números fugaces ("Fleeting Numbers"):** the first new game mode, with its own resource in the engine ([ADR 0002](adr/0002-one-resource-per-game-mode.md)).

## Next, in order

### 1. Visual help · ✅ *done*

### 2. "Números fugaces" mode · ✅ *done*

### 3. Deployment · 🛠️ *ready, first deployment still to do*
Cosmos DB, the two containers in Azure Container Apps, and the PWA in Cloudflare Pages, so the child can play with the app installed on the tablet.

- Docker images for `api` and `motor`, infrastructure in Bicep, and a GitHub Actions pipeline that
  tests, builds and deploys on every push to `main` ([ADR 0003](adr/0003-zero-cost-deployment.md)).
- Some steps are still to do, and only you can do them with your accounts: Cloudflare, Azure and the
  GitHub settings. See the step-by-step guide in [deployment.md](deployment.md).

### 4. Profile, sessions and rewards
- Save the profile and the sessions in Cosmos DB.
- Achievements, stickers, day streaks and personal records.
- Review of the calculations that are most difficult for the child.

### 5. More modes and a panel for parents
- New game modes.
- A view of the child's progress and of the calculations with the most mistakes.
