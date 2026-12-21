# Deployment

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
- A Cloudflare account. The free plan is enough.
- Administrator permissions in the GitHub repository.

## 1. Cloudflare Pages

This step is first because you need its address to configure CORS in the gateway.

1. Create the Cloudflare account with the **Free** plan.
2. Create the project in *Workers & Pages* → *Create* → *Pages*. Choose the option to **upload the
   files directly** (*Direct Upload*), not the option to connect with Git. You can call it, for
   example, `calculo-mental`. For the first upload, you can use a local build:
   ```powershell
   npm --prefix frontend run build
   ```
   Then upload the `frontend/dist` folder. The pipeline will replace it in the first deployment.
3. Write down the address that you get. It looks like `https://calculo-mental.pages.dev`. If another
   person already uses that name, Cloudflare adds some extra characters: use the exact address that you see.
4. Write down your **Account ID**: it is on the *Workers & Pages* page, in the right column.
5. Create a token in *My Profile* → *API Tokens* → *Create Token* → *Custom token*, with the permission
   **Account · Cloudflare Pages · Edit** and nothing else. Keep it for step 3: you can see it only once.

## 2. Azure

In PowerShell, from the main folder of the repository:

```powershell
az login
```

If you have more than one subscription, choose the one you want to use:

```powershell
az account set --subscription "<subscription name or id>"
```

Then run the preparation script. Choose the region that is nearest to you
(`az account list-locations --output table` shows the list):

```powershell
powershell -ExecutionPolicy Bypass -File infra/preparar-azure.ps1 -Ubicacion westeurope
```

The script registers the providers for Container Apps and Cosmos DB. It creates the resource group
`rg-calculo-mental` and an identity, so GitHub can deploy without passwords. At the end, it shows
four values for step 3.

- If the script says that **the free tier of Cosmos DB is already in use** in your subscription, create
  the variable `COSMOS_MODO` with the value `serverless` in step 3 (you pay for what you use: a few cents with only one child).
- Recommended: create a **budget alert** of 1 USD in the Azure portal
  (*Cost Management* → *Budgets*). It tells you if something is no longer free.

## 3. GitHub

In the repository: *Settings* → *Environments* → *New environment* → `produccion`.

**Variables** of the environment (*Environment variables*):

| Name | Value |
|---|---|
| `AZURE_CLIENT_ID` | The script in step 2 shows it |
| `AZURE_TENANT_ID` | The script in step 2 shows it |
| `AZURE_SUBSCRIPTION_ID` | The script in step 2 shows it |
| `AZURE_GRUPO_RECURSOS` | `rg-calculo-mental` |
| `URL_PWA` | The Cloudflare Pages address, **with no slash at the end** |
| `CLOUDFLARE_ACCOUNT_ID` | The Account ID from step 1 |
| `CLOUDFLARE_PROYECTO_PAGES` | The name of the project, for example `calculo-mental` |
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
(*Packages*): `calculo-mental-api` and `calculo-mental-motor`. GitHub creates them as **private**, and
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
*Add to Home screen*). It opens in full screen and in landscape. The updates arrive automatically the
next time you open the app with an internet connection.

## Every day

- **Deploy:** push to `main`. If the tests fail, nothing is published.
- **See the logs live:**
  ```powershell
  az containerapp logs show --resource-group rg-calculo-mental --name api --follow
  ```
- **Cold start:** if nobody uses the app for some time, the first load takes a few seconds. This is normal.
- **Delete everything** (including the database):
  ```powershell
  az group delete --name rg-calculo-mental
  ```
