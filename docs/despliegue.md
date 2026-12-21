# Despliegue

Cada push a `main` pasa las pruebas y, si todo va bien, publica la aplicación entera. Los pull
requests solo se prueban, y también `main` mientras el despliegue no esté activado (paso 3). Las decisiones están en el [ADR 0003](adr/0003-despliegue-coste-cero.md).

```
push a main ─► pruebas .NET + PWA + Bicep ─► imágenes en ghcr.io ─► Azure (Container Apps + Cosmos DB) ─► PWA en Cloudflare Pages
```

La preparación se hace **una sola vez** y lleva unos 20 minutos. Hay que hacerla en este orden,
porque cada paso da un dato que necesita el siguiente.

## Qué necesitas

- Una suscripción de Azure en la que puedas crear recursos, y Azure CLI (ya está instalado en este equipo).
- Una cuenta de Cloudflare. El plan gratuito basta.
- Permisos de administración en el repositorio de GitHub.

## 1. Cloudflare Pages

Va primero porque su dirección hace falta para configurar CORS en el gateway.

1. Crea la cuenta en Cloudflare con el plan **Free**.
2. Crea el proyecto en *Workers & Pages* → *Create* → *Pages*, con la opción de **subir los
   archivos directamente** (*Direct Upload*), no la de conectar con Git. Llámalo, por ejemplo,
   `calculo-mental`. Para la primera subida vale el resultado de compilar en local:
   ```powershell
   npm --prefix frontend run build
   ```
   y sube la carpeta `frontend/dist`. El pipeline la reemplazará en el primer despliegue.
3. Apunta la dirección que te asigna, del tipo `https://calculo-mental.pages.dev`. Si el nombre ya
   estaba cogido, Cloudflare añade un sufijo: usa la dirección exacta que te muestre.
4. Apunta tu **Account ID**: aparece en la página de *Workers & Pages*, en la columna derecha.
5. Crea un token en *My Profile* → *API Tokens* → *Create Token* → *Custom token*, con el permiso
   **Account · Cloudflare Pages · Edit** y nada más. Guárdalo para el paso 3: solo se muestra una vez.

## 2. Azure

En PowerShell, desde la raíz del repositorio:

```powershell
az login
```

Si tienes varias suscripciones, elige la que vas a usar:

```powershell
az account set --subscription "<nombre o id de la suscripción>"
```

Después ejecuta el script de preparación, eligiendo la región más cercana a ti
(`az account list-locations --output table` las lista):

```powershell
powershell -ExecutionPolicy Bypass -File infra/preparar-azure.ps1 -Ubicacion westeurope
```

El script registra los proveedores de Container Apps y Cosmos DB, crea el grupo de recursos
`rg-calculo-mental` y una identidad para que GitHub despliegue sin contraseñas, y al final muestra
cuatro valores para el paso 3.

- Si avisa de que **el nivel gratuito de Cosmos DB ya está ocupado** en la suscripción, crea en el
  paso 3 la variable `COSMOS_MODO` con el valor `serverless` (pago por uso: céntimos con un solo niño).
- Recomendado: crea una **alerta de presupuesto** de 1 USD en el portal de Azure
  (*Cost Management* → *Budgets*), para enterarte si algo deja de ser gratis.

## 3. GitHub

En el repositorio: *Settings* → *Environments* → *New environment* → `produccion`.

**Variables** del entorno (*Environment variables*):

| Nombre | Valor |
|---|---|
| `AZURE_CLIENT_ID` | Lo muestra el script del paso 2 |
| `AZURE_TENANT_ID` | Lo muestra el script del paso 2 |
| `AZURE_SUBSCRIPTION_ID` | Lo muestra el script del paso 2 |
| `AZURE_GRUPO_RECURSOS` | `rg-calculo-mental` |
| `URL_PWA` | La dirección de Cloudflare Pages, **sin barra final** |
| `CLOUDFLARE_ACCOUNT_ID` | El Account ID del paso 1 |
| `CLOUDFLARE_PROYECTO_PAGES` | El nombre del proyecto, por ejemplo `calculo-mental` |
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
(*Packages*): `calculo-mental-api` y `calculo-mental-motor`. GitHub los crea **privados**, y Azure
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
*Añadir a pantalla de inicio*). Se abre a pantalla completa y en horizontal. Las actualizaciones
llegan solas la siguiente vez que se abre con conexión.

## Día a día

- **Desplegar:** push a `main`. Si fallan las pruebas, no se publica nada.
- **Ver registros en directo:**
  ```powershell
  az containerapp logs show --resource-group rg-calculo-mental --name api --follow
  ```
- **Arranque en frío:** tras un rato sin uso, la primera carga tarda unos segundos; es lo esperado.
- **Borrarlo todo** (incluida la base de datos):
  ```powershell
  az group delete --name rg-calculo-mental
  ```
