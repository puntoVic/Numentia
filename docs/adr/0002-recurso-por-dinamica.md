# ADR 0002 · Un recurso del motor por dinámica, por ahora

- **Estado:** aceptada (2026-12-17)
- **Contexto:** la propuesta inicial era generalizar el lote del motor a `Ejercicio`
  polimórficos (`[JsonPolymorphic]` con un discriminador `tipo`) antes de añadir dinámicas nuevas.
  «Números fugaces» es la primera que llega, y su forma no se parece a la de un `Problema`:
  - no hay incógnita ni operador, sino una serie de 2 a 10 cifras y su suma;
  - el niño elige la dificultad (cantidad y velocidad), así que no hay nivel adaptativo;
  - la partida tiene 5 rondas conocidas de antemano, no una cola que se va rellenando por lotes.

## Decisión

Cada dinámica tiene **su propio recurso en el motor** y su propio contrato, en lugar de un lote
polimórfico común:

| Dinámica | Endpoint | Respuesta |
|---|---|---|
| Retos (sumas, restas, dobles, amigos del 10) | `POST /problemas/lote` | `RespuestaLote` con `Problema`s |
| Números fugaces | `POST /fugaces/partida` | `PartidaFugazDto`: 5 `SerieFugazDto` (`numeros`, `suma`) |

- El dominio sigue el mismo estilo: un valor que valida sus invariantes (`SerieFugaz`) y un
  generador sin estado que recibe el `Random` (`GeneradorSeriesFugaces`), probado con semilla fija.
- La regla de oro no cambia: el motor genera y la PWA solo dibuja y corrige.
- La partida entera se pide de una vez (son 5 rondas pequeñas), para no esperar a la red entre rondas.

## Por qué no el contrato polimórfico todavía

Con dos dinámicas, una jerarquía común sería una abstracción adivinada: no sabemos aún qué
tendrán en común las siguientes (¿nivel adaptativo?, ¿lotes o partida
cerrada?, ¿respuesta numérica o elección?). Un recurso por dinámica es aditivo: no toca el
contrato de los retos ni la PWA que ya funciona.

## Consecuencias

- Añadir una dinámica = un generador de dominio + un endpoint + un tipo en `api/contratos.ts`.
  Nada existente cambia.
- La PWA tiene un cliente por recurso (`pedirLote`, `pedirPartidaFugaz`).
- **Revisar esta decisión al añadir la tercera dinámica.** Con tres formas reales a la vista se
  podrá decidir con datos si compensa unificarlas en `Ejercicio` polimórficos y un único
  `POST /ejercicios/lote`.
