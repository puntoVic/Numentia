# ADR 0003 · Despliegue a coste 0: GitHub Actions, ghcr.io, Container Apps, Cosmos DB y Cloudflare Pages

- **Estado:** aceptada (2026-12-21)
- **Contexto:** la arquitectura fija Cloudflare Pages para la PWA, Docker en Azure Container Apps para
  los dos contenedores del [ADR 0001](0001-dos-contenedores.md) y Cosmos DB en su nivel gratuito.
  Hay un único usuario, el objetivo es no pagar nada y el despliegue lo mantiene una sola persona.
  Quedaba por decidir cómo se construye, dónde viven las imágenes y cómo se autentica cada pieza.

## Decisiones

| Tema | Decisión | Descartado |
|---|---|---|
| Imágenes | Un `backend/Dockerfile` con dos objetivos (`api`, `motor`) y base Ubuntu *chiseled*: sin shell, usuario sin privilegios | Un Dockerfile por servicio (duplica la restauración); publicar contenedores con el SDK (menos visible) |
| Registro | GitHub Container Registry (`ghcr.io`) | Azure Container Registry Basic: unos 5 USD al mes |
| Pipeline | Un solo flujo de GitHub Actions: las pruebas condicionan la publicación de imágenes, la infraestructura y la PWA | Integración Git de Cloudflare: publicaría la PWA aunque fallaran las pruebas |
| Acceso a Azure | OIDC con una identidad administrada del grupo de recursos, rol Contributor solo sobre ese grupo y solo desde el entorno `PROD` | Secretos con contraseña de un *service principal* |
| Infraestructura | Bicep en `infra/main.bicep`, desplegado en cada push a `main` (idempotente) | Crear los recursos a mano |
| Container Apps | Plan Consumption, de 0 a 1 réplica, 0,25 vCPU y 0,5 GiB; `motor` solo interno, por HTTP en `http://motor` | Réplica siempre encendida (sale de la concesión gratuita) |
| Registros | Sin Log Analytics: `az containerapp logs show --follow` en directo | Log Analytics: ingesta de pago fuera de los 5 GB gratuitos |
| Cosmos DB | Nivel gratuito, tope de 1000 RU/s en la cuenta y base de datos con 1000 RU/s compartidas | Serverless: se deja como alternativa (`COSMOS_MODO=serverless`) si el nivel gratuito ya está ocupado en la suscripción |
| Acceso a Cosmos | Sin claves (`disableLocalAuth`): la identidad del gateway tiene el rol de datos solo sobre su base de datos | Cadena de conexión con clave en un secreto |
| PWA | Subida directa a Cloudflare Pages desde el pipeline, compilada con la URL que devuelve el despliegue de Azure | — |

## Consecuencias

- **Coste esperado: 0.** Container Apps regala cada mes 180 000 vCPU·s, 360 000 GiB·s y 2 millones
  de peticiones; con 0,25 vCPU son unas 200 horas de réplica encendida, a repartir entre los dos
  contenedores. Cosmos DB gratuito cubre 1000 RU/s y 25 GB. Cloudflare Pages es gratuito para
  sitios estáticos. Conviene crear igualmente una alerta de presupuesto de 1 USD en Azure.
- **Las imágenes deberían ser públicas** en `ghcr.io`: no contienen secretos (la configuración llega
  por variables de entorno y Cosmos no usa claves). Si se quieren privadas, Azure necesita un token
  de lectura de GitHub (`GHCR_TOKEN_LECTURA`), sujeto a los límites de GitHub Packages del plan.
- **Arranque en frío:** tras un rato sin jugar, la primera petición ha llegado a tardar 40 segundos.
  La PWA despierta los dos contenedores al abrirse y al volver a ella, y espera hasta 90 segundos.
- **El gateway es público y aún no tiene autenticación.** CORS solo frena a los navegadores. Hoy solo
  expone la generación de problemas; antes de guardar datos (paso 4) hay que añadir autenticación.
- **Límite de peticiones por dirección IP** en el gateway: 120 seguidas y 2 más por segundo, ajustables en
  `LimitePeticiones`. Protege la única réplica de quien la acapare, pero no el gasto: el tráfico rechazado
  también la mantiene encendida, y de eso avisa la alerta de presupuesto.
- **Los contenedores de Cosmos se crean en Bicep, no desde el código:** sin claves, el rol de datos
  no permite crear contenedores. Su clave de partición se decidirá en el paso 4.
- **`modoCosmos` no se puede cambiar** después de crear la cuenta: hay que decidirlo antes del primer
  despliegue.
