# Hoja de ruta de Numentia

**Numentia** es una aplicación de cálculo mental para niños.
Documento vivo: se actualiza al cerrar cada iteración.

## Hecho

- **Backend .NET 10:** gateway YARP + Minimal APIs (`api`) y servicio interno `motor` ([ADR 0001](adr/0001-dos-contenedores.md)).
- **Motor de problemas:** 6 retos × 5 niveles generados en memoria y dificultad adaptativa.
- **PWA (React + Vite):** menú de retos, partida de 10 problemas y resultado con estrellas. El progreso se guarda en la tablet.
- **Ayudas visuales** con marcos de 10 tras un fallo.
- **Números fugaces:** primer modo de juego nuevo, con su propio recurso en el motor ([ADR 0002](adr/0002-recurso-por-dinamica.md)).

## Siguiente, por orden

### 1. Ayudas visuales · ✅ *hecho*

### 2. Modo «Números fugaces» · ✅ *hecho*

### 3. Despliegue · 🛠️ *preparado, falta el primer despliegue*
Cosmos DB, los dos contenedores en Azure Container Apps y la PWA en Cloudflare Pages, para jugar instalada en la tablet.

- Imágenes Docker de `api` y `motor`, infraestructura en Bicep y un pipeline de GitHub Actions que
  prueba, construye y despliega en cada push a `main` ([ADR 0003](adr/0003-despliegue-coste-cero.md)).
- Falta la preparación que solo se puede hacer con tus cuentas: Cloudflare, Azure y la configuración
  de GitHub. Paso a paso en [despliegue.md](despliegue.md).

### 4. Perfil, sesiones y recompensas
- Guardar perfil y sesiones en Cosmos DB.
- Logros, pegatinas, racha de días y récords personales.
- Repaso de los cálculos que más le cuestan.

### 5. Más modos y panel para padres
- Nuevos modos de juego.
- Vista de evolución y de los cálculos en los que más falla.
