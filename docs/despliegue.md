# Despliegue de Numentia

Cada push a `main` pasa las pruebas y, si todo va bien, publica la aplicación entera. Los pull
requests solo se prueban, y también `main` mientras el despliegue no esté activado (paso 3). Las decisiones están en el [ADR 0003](adr/0003-despliegue-coste-cero.md).

```
push a main ─► pruebas .NET + PWA + Bicep ─► imágenes en ghcr.io ─► Azure (Container Apps + Cosmos DB) ─► PWA en Cloudflare Pages
```

La preparación se hace **una sola vez** y lleva unos 20 minutos. Hay que hacerla en este orden,
porque cada paso da un dato que necesita el siguiente.

## Qué necesitas

- Una suscripción de Azure en la que puedas crear recursos, y Azure CLI (ya está instalado en este equipo).
  Si no tienes ninguna, crea una [cuenta gratuita](https://azure.microsoft.com/pricing/purchase-options/azure-account):
  pide teléfono y tarjeta para verificar la identidad. A los 30 días hay que pasarla a *pago por uso*, o
  Azure desactiva los servicios; las cantidades gratuitas que usa Numentia se mantienen.
- Una cuenta de Cloudflare. El plan gratuito basta.
- Permisos de administración en el repositorio de GitHub.

## 1. Cloudflare Pages

Va primero porque su dirección hace falta para configurar CORS en el gateway.

1. Crea la cuenta en Cloudflare con el plan **Free**.
2. Crea el proyecto con Wrangler, la herramienta de Cloudflare. El primer comando abre el navegador
   para que autorices el acceso; el segundo crea el proyecto vacío, y el pipeline lo llenará:
   ```powershell
   npx --yes wrangler@4.176.1 login
   ```
   ```powershell
   npx --yes wrangler@4.176.1 pages project create numentia --production-branch=main
   ```
   Desde la web es fácil crear un Worker por error, porque Cloudflare lo recomienda para sitios
   nuevos: la dirección tiene que terminar en `.pages.dev`, no en `.workers.dev`.
3. Apunta la dirección que te asigna, del tipo `https://numentia.pages.dev`. Si el nombre ya
   estaba cogido, Cloudflare añade un sufijo: usa la dirección exacta que te muestre.
4. Apunta tu **Account ID**: lo muestra `npx --yes wrangler@4.176.1 whoami`. Después cierra la
   sesión con `npx --yes wrangler@4.176.1 logout`: el pipeline usa el token del punto siguiente.
5. Crea un token en *Manage account* → *Account API tokens* → *Create Token*, empezando desde cero, con
   el permiso **Pages · Edit** y nada más. Guárdalo para el paso 3: solo se muestra una vez.

## 2. Azure

En PowerShell, desde la raíz del repositorio:

```powershell
$env:AZURE_CONFIG_DIR = "$HOME\.azure-numentia"
```

```powershell
az login
```

La primera línea guarda la sesión en una carpeta aparte. Así no se mezcla con otras cuentas de Azure
del equipo, por ejemplo la del trabajo. Vale solo para esa ventana: repítela si abres otra.

Si tienes varias suscripciones, elige la que vas a usar:

```powershell
az account set --subscription "<nombre o id de la suscripción>"
```

Después ejecuta el script de preparación con el nombre o el id de esa suscripción y la región más
cercana a ti (`az account list-locations --output table` las lista). Si la suscripción activa es
otra, el script se detiene sin crear nada:

```powershell
powershell -ExecutionPolicy Bypass -File infra/preparar-azure.ps1 -Suscripcion "<nombre o id>" -Ubicacion mexicocentral
```

El script registra los proveedores de Container Apps, Cosmos DB e identidades, crea el grupo de recursos
`rg-numentia` y una identidad para que GitHub despliegue sin contraseñas, y al final muestra
cuatro valores para el paso 3.

- Si avisa de que **el nivel gratuito de Cosmos DB ya está ocupado** en la suscripción, crea en el
  paso 3 la variable `COSMOS_MODO` con el valor `serverless` (pago por uso: céntimos con un solo niño).
- Recomendado: crea una **alerta de presupuesto** de 1 USD en el portal de Azure
  (*Cost Management* → *Budgets*), para enterarte si algo deja de ser gratis.

## 3. GitHub

En el repositorio: *Settings* → *Environments* → *New environment* → `PROD`.

**Variables** del entorno (*Environment variables*):

| Nombre | Valor |
|---|---|
| `AZURE_CLIENT_ID` | Lo muestra el script del paso 2 |
| `AZURE_TENANT_ID` | Lo muestra el script del paso 2 |
| `AZURE_SUBSCRIPTION_ID` | Lo muestra el script del paso 2 |
| `AZURE_GRUPO_RECURSOS` | `rg-numentia` |
| `URL_PWA` | La dirección de Cloudflare Pages, **sin barra final** |
| `CLOUDFLARE_ACCOUNT_ID` | El Account ID del paso 1 |
| `CLOUDFLARE_PROYECTO_PAGES` | El nombre del proyecto, por ejemplo `numentia` |
| `COSMOS_MODO` | Solo si el script avisó del nivel gratuito: `serverless` |

**Secretos** del entorno (*Environment secrets*):

| Nombre | Valor |
|---|---|
| `CLOUDFLARE_API_TOKEN` | El token del paso 1 |
| `GHCR_TOKEN_LECTURA` | Solo si quieres imágenes privadas (ver el paso 4) |

**Por último, activa el despliegue:** en *Settings* → *Secrets and variables* → *Actions* →
pestaña *Variables*, crea la variable **de repositorio** (no del entorno) `DESPLIEGUE_ACTIVO` con el
valor `true`. Mientras no exista, el flujo solo pasa las pruebas y no publica nada.

Opcional: en el entorno, *Required reviewers* con tu usuario hace que cada despliegue espere a que
lo apruebes (dos veces: una para Azure y otra para Cloudflare).

## 4. Primer despliegue

Haz push a `main`, o lánzalo a mano en *Actions* → *Integración y despliegue* → *Run workflow*.

La primera vez, el trabajo **Imágenes Docker** crea dos paquetes en tu perfil de GitHub
(*Packages*): `numentia-api` y `numentia-motor`. GitHub los crea **privados**, y Azure
no podrá descargarlos, así que el trabajo **Azure Container Apps** fallará. Elige una de estas dos
opciones y vuelve a lanzar los trabajos fallidos (*Re-run failed jobs*):

- **Recomendada:** haz públicos los dos paquetes (en cada paquete: *Package settings* → *Change
  visibility* → *Public*). No contienen secretos: la configuración llega por variables de entorno.
- Mantenerlos privados: crea un token clásico de GitHub con el permiso `read:packages` y guárdalo
  como secreto `GHCR_TOKEN_LECTURA`. Las descargas cuentan para los límites de GitHub Packages de tu plan.

Al terminar, el resumen del flujo muestra la URL del gateway, y el último paso comprueba que el
gateway y el motor responden.

## 5. En la tablet

Abre la dirección de Cloudflare Pages en Chrome y, en el menú ⋮, elige *Instalar aplicación* (o
*Añadir a pantalla de inicio*). Se abre a pantalla completa y funciona en horizontal y en vertical, también
en el móvil. Las actualizaciones llegan solas la siguiente vez que se abre con conexión.

## Día a día

- **Trabajar con ramas:** cada cambio se hace en su rama y llega a `main` con un pull request, que pasa las
  pruebas sin publicar nada.
- **Desplegar:** al fusionar en `main` se publica en producción. Si fallan las pruebas, no se publica nada.
- **Ver registros en directo:**
  ```powershell
  az containerapp logs show --resource-group rg-numentia --name api --follow
  ```
- **Arranque en frío:** tras 5 minutos sin uso los contenedores se apagan, y la primera partida puede tardar
  cerca de un minuto. La app los despierta al abrirse, espera hasta 90 segundos y lo explica en pantalla.
- **Borrarlo todo** (incluida la base de datos):
  ```powershell
  az group delete --name rg-numentia
  ```
