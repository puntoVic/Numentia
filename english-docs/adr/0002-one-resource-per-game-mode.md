# ADR 0002 · One engine resource for each game mode, for now

> English version of [docs/adr/0002-recurso-por-dinamica.md](../../docs/adr/0002-recurso-por-dinamica.md). If the two are different, the Spanish one is correct.

- **Status:** accepted (2026-12-17)
- **Context:** the first proposal was a more general batch in the engine, with
  polymorphic `Ejercicio` objects (`[JsonPolymorphic]` with a `tipo` field), before adding new game modes.
  "Números fugaces" (Fleeting Numbers) is the first new mode, and its shape is not like a `Problema`:
  - there is no unknown number and no operator, only a series of 2 to 10 digits and its total;
  - the child chooses the difficulty (quantity and speed), so there is no adaptive level;
  - the game has 5 rounds that we know from the start, not a queue that we fill in batches.

## Decision

Each game mode has **its own resource in the engine** and its own contract. We do not use one common
polymorphic batch:

| Game mode | Endpoint | Response |
|---|---|---|
| Challenges (additions, subtractions, doubles, pairs that make 10) | `POST /problemas/lote` | `RespuestaLote` with `Problema` objects |
| Números fugaces | `POST /fugaces/partida` | `PartidaFugazDto`: 5 `SerieFugazDto` (`numeros`, `suma`) |

- The domain keeps the same style: a value that checks its own rules (`SerieFugaz`), and a generator
  with no state that receives the `Random` (`GeneradorSeriesFugaces`). We test it with a fixed seed.
- The golden rule does not change: the engine creates, and the PWA only draws and checks.
- The PWA asks for the whole game at once (5 small rounds), so it does not wait for the network between rounds.

## Why we do not use the polymorphic contract yet

With only two game modes, a common structure would be a guess. We do not know yet what the
next ones will have in common (adaptive level? batches or a complete game?
a number as the answer, or a choice?). One resource for each mode only adds things: it does not change
the contract of the challenges or the PWA, which already work.

## Consequences

- To add a game mode, we add a domain generator + an endpoint + a type in `api/contratos.ts`.
  Nothing that exists changes.
- The PWA has one client function for each resource (`pedirLote`, `pedirPartidaFugaz`).
- **Look at this decision again when we add the third game mode.** With three real shapes, we will have
  facts to decide if it is worth joining them as polymorphic `Ejercicio` objects with only one
  `POST /ejercicios/lote`.
