# Deployment of Numentia

> English version of [docs/despliegue.md](../docs/despliegue.md). If the two are different, the Spanish one is correct.

Every push to `main` runs the tests and, if everything is fine, publishes the whole application. Pull
requests are only tested. `main` is also only tested until you turn on the deployment (step 3). The decisions are in [ADR 0003](adr/0003-zero-cost-deployment.md).

```
push to main ─► .NET + PWA + Bicep tests ─► images in ghcr.io ─► Azure (Container Apps + Cosmos DB) ─► PWA in Cloudflare Pages
```

You do this preparation **only once**, and it takes about 20 minutes. Follow this order, because
each step gives you information that you need in the next one.

## What you need

- An Azure subscription where you can create resources, and Azure CLI (it is already installed on this computer).
  If you do not have one, create a [free account](https://azure.microsoft.com/pricing/purchase-options/azure-account).
  It asks for a phone number and a card to check who you are. After 30 days you must change it to
  *pay as you go*, or Azure turns off the services. You keep the free amounts that Numentia uses.
- A Cloudflare account. The free plan is enough.
- Administrator permissions in the GitHub repository.

## 1. Cloudflare Pages

This step is first because you need its address to configure CORS in the gateway.

1. Create the Cloudflare account with the **Free** plan.
2. Create the project with Wrangler, the Cloudflare tool. The first command opens the browser, and you
   allow the access there. The second command creates an empty project. The pipeline will fill it:
   ```powershell
   npx --yes wrangler@4.176.1 login
   ```
   ```powershell
   npx --yes wrangler@4.176.1 pages project create numentia --production-branch=main
   ```
   On the website it is easy to create a Worker by mistake, because Cloudflare recommends it for new
   sites. The address must end in `.pages.dev`, not in `.workers.dev`.
3. Write down the address that you get. It looks like `https://numentia.pages.dev`. If another
   person already uses that name, Cloudflare adds some extra characters: use the exact address that you see.
4. Write down your **Account ID**: `npx --yes wrangler@4.176.1 whoami` shows it. Then close the session
   with `npx --yes wrangler@4.176.1 logout`: the pipeline uses the token from the next point.
5. Create a token in *Manage account* → *Account API tokens* → *Create Token*. Start from scratch, and
   give it the permission **Pages · Edit** and nothing else. Keep it for step 3: you can see it only once.

## 2. Azure

In PowerShell, from the main folder of the repository:

```powershell
$env:AZURE_CONFIG_DIR = "$HOME\.azure-numentia"
```

```powershell
az login
```

The first line keeps the session in a separate folder. In this way, it does not mix with other Azure
accounts on the computer, for example your work account. It only works in that window: run it again if
you open a new one.

If you have more than one subscription, choose the one you want to use:

```powershell
az account set --subscription "<subscription name or id>"
```

Then run the preparation script with the name or the id of that subscription, and the region that is
nearest to you (`az account list-locations --output table` shows the list). If a different
subscription is active, the script stops and creates nothing:

```powershell
powershell -ExecutionPolicy Bypass -File infra/preparar-azure.ps1 -Suscripcion "<name or id>" -Ubicacion mexicocentral
```

The script registers the providers for Container Apps, Cosmos DB and identities. It creates the resource group
`rg-numentia` and an identity, so GitHub can deploy without passwords. At the end, it shows
four values for step 3.

- If the script says that **the free tier of Cosmos DB is already in use** in your subscription, create
  the variable `COSMOS_MODO` with the value `serverless` in step 3 (you pay for what you use: a few cents with only one child).
- Recommended: create a **budget alert** of 1 USD in the Azure portal
  (*Cost Management* → *Budgets*). It tells you if something is no longer free.

## 3. GitHub

In the repository: *Settings* → *Environments* → *New environment* → `PROD`.

**Variables** of the environment (*Environment variables*):

| Name | Value |
|---|---|
| `AZURE_CLIENT_ID` | The script in step 2 shows it |
| `AZURE_TENANT_ID` | The script in step 2 shows it |
| `AZURE_SUBSCRIPTION_ID` | The script in step 2 shows it |
| `AZURE_GRUPO_RECURSOS` | `rg-numentia` |
| `URL_PWA` | The Cloudflare Pages address, **with no slash at the end** |
| `CLOUDFLARE_ACCOUNT_ID` | The Account ID from step 1 |
| `CLOUDFLARE_PROYECTO_PAGES` | The name of the project, for example `numentia` |
| `COSMOS_MODO` | Only if the script told you about the free tier: `serverless` |

**Secrets** of the environment (*Environment secrets*):

| Name | Value |
|---|---|
| `CLOUDFLARE_API_TOKEN` | The token from step 1 |
| `GHCR_TOKEN_LECTURA` | Only if you want private images (see step 4) |

**Finally, turn on the deployment:** in *Settings* → *Secrets and variables* → *Actions* →
*Variables* tab, create the **repository** variable (not an environment variable) `DESPLIEGUE_ACTIVO` with
the value `true`. Without this variable, the workflow only runs the tests and publishes nothing.

Optional: in the environment, add your user to *Required reviewers*. Then each deployment waits for
your approval (two times: one for Azure and one for Cloudflare).

## 4. First deployment

Push to `main`, or start it by hand in *Actions* → *Integración y despliegue* → *Run workflow*.

The first time, the job **Imágenes Docker** (Docker images) creates two packages in your GitHub profile
(*Packages*): `numentia-api` and `numentia-motor`. GitHub creates them as **private**, and
Azure cannot download them, so the job **Azure Container Apps** will fail. Choose one of these two
options, and then run the failed jobs again (*Re-run failed jobs*):

- **Recommended:** make the two packages public (in each package: *Package settings* → *Change
  visibility* → *Public*). They have no secrets: the configuration comes from environment variables.
- Keep them private: create a classic GitHub token with the permission `read:packages` and save it
  as the secret `GHCR_TOKEN_LECTURA`. The downloads count towards the GitHub Packages limits of your plan.

At the end, the summary of the workflow shows the URL of the gateway, and the last step checks that
the gateway and the engine answer.

## 5. On the tablet

Open the Cloudflare Pages address in Chrome and, in the ⋮ menu, choose *Install app* (or
*Add to Home screen*). It opens in full screen and works in landscape and in portrait, also on a phone.
The updates arrive automatically the next time you open the app with an internet connection.

## Every day

- **Work with branches:** make each change in its own branch. It goes to `main` with a pull request, which
  runs the tests and publishes nothing.
- **Deploy:** when you merge into `main`, the app goes to production. If the tests fail, nothing is published.
- **See the logs live:**
  ```powershell
  az containerapp logs show --resource-group rg-numentia --name api --follow
  ```
- **Cold start:** after 5 minutes without use, the containers stop, and the first game can take about one
  minute. The app wakes them up when it opens, waits for up to 90 seconds, and explains it on the screen.
- **Delete everything** (including the database):
  ```powershell
  az group delete --name rg-numentia
  ```
