# ADR 0003 · Deployment with zero cost: GitHub Actions, ghcr.io, Container Apps, Cosmos DB and Cloudflare Pages

> English version of [docs/adr/0003-despliegue-coste-cero.md](../../docs/adr/0003-despliegue-coste-cero.md). If the two are different, the Spanish one is correct.

- **Status:** accepted (2026-12-21)
- **Context:** the architecture already says that we use Cloudflare Pages for the PWA, Docker in Azure
  Container Apps for the two containers of [ADR 0001](0001-two-containers.md), and the free tier of
  Cosmos DB. There is only one user, the goal is to pay nothing, and one person takes care of the
  deployment. We still had to decide how to build it, where to keep the images, and how each part signs in.

## Decisions

| Topic | Decision | What we did not choose |
|---|---|---|
| Images | One `backend/Dockerfile` with two targets (`api`, `motor`) on *chiseled* Ubuntu: no shell, and a user with no special permissions | One Dockerfile for each service (it repeats the package restore); publishing containers with the SDK (less visible) |
| Registry | GitHub Container Registry (`ghcr.io`) | Azure Container Registry Basic: about 5 USD a month |
| Pipeline | Only one GitHub Actions workflow: the images, the infrastructure and the PWA are published only if the tests pass | Cloudflare's Git integration: it would publish the PWA even if the tests failed |
| Access to Azure | OIDC with a managed identity in the resource group. It has the Contributor role only for that group, and only from the `PROD` environment | Secrets with the password of a *service principal* |
| Infrastructure | Bicep in `infra/main.bicep`, deployed on every push to `main` (we can run it many times with the same result) | Creating the resources by hand |
| Container Apps | Consumption plan, from 0 to 1 replica, 0.25 vCPU and 0.5 GiB; `motor` is internal only, over HTTP at `http://motor` | A replica that is always on (it uses more than the free amount) |
| Logs | No Log Analytics: we see them live with `az containerapp logs show --follow` | Log Analytics: we would pay for data over the free 5 GB |
| Cosmos DB | Free tier, with a limit of 1000 RU/s for the account and a database with 1000 shared RU/s | Serverless: we keep it as another option (`COSMOS_MODO=serverless`) if the free tier is already in use in the subscription |
| Access to Cosmos | No keys (`disableLocalAuth`): the identity of the gateway has the data role only for its own database | A connection string with a key in a secret |
| PWA | The pipeline uploads it directly to Cloudflare Pages, built with the URL that the Azure deployment returns | — |

## Consequences

- **Expected cost: 0.** Every month, Container Apps gives us 180,000 vCPU·s, 360,000 GiB·s and 2 million
  requests for free. With 0.25 vCPU, this is about 200 hours of running replicas, shared between the two
  containers. The free tier of Cosmos DB covers 1000 RU/s and 25 GB. Cloudflare Pages is free for
  static sites. It is still a good idea to create a budget alert of 1 USD in Azure.
- **The images should be public** in `ghcr.io`: they have no secrets (the configuration comes from
  environment variables, and Cosmos uses no keys). If we want them to be private, Azure needs a GitHub
  token to read them (`GHCR_TOKEN_LECTURA`), with the GitHub Packages limits of the plan.
- **Cold start:** if nobody plays for some time, the first request has taken up to 40 seconds. The PWA
  wakes up the two containers when it opens and when the child comes back to it, and waits for up to 90 seconds.
- **The gateway is public and has no authentication yet.** CORS only stops browsers. Today the gateway
  only creates problems. Before we save data (step 4), we must add authentication.
- **Request limit for each IP address** in the gateway: 120 requests at once, and 2 more per second. We can
  change it in `LimitePeticiones`. It protects the only replica from someone who uses it too much, but it
  does not protect the cost: rejected traffic also keeps the replica running. The budget alert is for that.
- **We create the Cosmos containers in Bicep, not in the code:** without keys, the data role does not
  allow us to create containers. We will choose their partition key in step 4.
- **We cannot change `modoCosmos`** after we create the account: we must decide before the first
  deployment.
