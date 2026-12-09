# Domain Model (backend)

The aggregates, value objects and domain services of the backend, as the code
in `src/domain/` has them (#103).

- Related: the
  [client domain model](https://github.com/PepeTza/hexablock-client/blob/main/docs/domain-model.md)
  (the whole game), [`data-model.md`](./data-model.md) (the tables behind
  each aggregate) and [`api-contracts.md`](./api-contracts.md).
- Status: **draft**.

## 1. What an aggregate is here

An **aggregate** is a group of domain objects that is loaded and saved as one
unit, through one entity, its **root**. Only the root is reached from outside,
so it can protect the group's invariants. Each aggregate therefore has one
repository port in `src/application/ports/`, and its Prisma adapter loads and
saves it whole, inside one transaction when the invariant needs it.

## 2. Aggregates

| Aggregate (root) | Inside | Invariants | Repository port |
|---|---|---|---|
| `User` (`src/domain/user/user.ts`) | `Username` (value object), `Role`, password hash | The name is unique and stored in lower case; the password is kept only as a hash, never in plain text (RNF-10) | `IUserRepository` |
| `PlayerProgress` (`src/domain/progress/player-progress.ts`) | `LevelResult`s | One per player and `gameId` (RN-33); it only improves: `merge` keeps the best of two progresses, so a retried sync changes nothing (RN-36) | `IProgressRepository` |
| `LeaderboardEntry` (`src/domain/leaderboard/leaderboard-entry.ts`) | The best result (score and `achievedAt`) | One per player and table; it only improves, and on an equal score the result that finished first keeps the place (RN-43, #46, #100) | `IScoreRepository` writes it in the same transaction and lock as the accepted submission; `ILeaderboardRepository` reads the rankings |
| `LevelDefinition` (`src/domain/level/level-definition.ts`) | The spec and its `SeedConfig` | Built only through `propose`: the game has levels, the seed config is there exactly for the games whose levels use a seed, a known schema version, a valid spec (#101). Immutable and appended at the end of the order (RN-37), which the catalog guarantees with its transaction | `ILevelCatalog` publishes and lists; `ILevelRepository` answers which levels exist |
| Seed config of a game or level | `SeedConfig` (value object) | `fixed` needs an integer from 0 to 2³²−1, `random` takes no value; one config per game, or per level in Hexa Sort (RN-05, #102) | `ISeedConfigStore` |
| `ScoreClaim` (`src/domain/score/score-claim.ts`) | — | The format the game expects (for example the seed rule); whether the score is plausible is decided by its game's policy (RN-39). It is stored as one row of the submission log, accepted or rejected | `IScoreRepository` |

`LeaderboardEntry` and `ScoreClaim` share `IScoreRepository` on purpose: an
accepted claim and the entry it improves must change together, under one lock,
so two scores of the same player never overwrite each other's best.

## 3. Domain services

These rules do not belong to the data of one aggregate: they decide something
from the rules of each game, so they are services or plain functions, not
entity methods.

| Service | What it decides | Why it is a service |
|---|---|---|
| `IPlausibilityPolicy` (Strategy, one per game, `src/domain/score/plausibility-policy.ts`) | Whether a claimed score could be reached (RN-39) | The limit depends on the game, not on the claim; a new game adds a policy without touching `ScoreClaim` (OCP) |
| `LevelSpecValidators` (`src/domain/level/level-spec-validator.ts`) | Whether a level spec is valid for its game and schema version | One validator per game and version; `LevelDefinition.propose` receives them instead of knowing every game |
| `ranksAbove` (`src/domain/leaderboard/leaderboard-entry.ts`) | Whether one result ranks above another (RN-43) | It compares two results, not one entry; `LeaderboardEntry` uses it to improve, and the ranking queries mirror it |
| `leaderboardTableOf`, `seedScopeOf` | Which leaderboard table a request reads; where a game keeps its seed config | They derive from the game's traits (`GAME_TRAITS`), never from its name |

## 4. Differences from the client domain model

The backend uses the client's names for the shared concepts. Where the shape
differs, this is why:

| Concept | Client | Backend | Why |
|---|---|---|---|
| `LevelDefinition` | Entity with identity `levelId` | Entity without `levelId` until it is published; the published level, with id and order, is read as `PublishedLevel` | The catalog gives the id and the order when it appends the level, inside its transaction (RN-37) |
| Score submission | `ScoreSubmission`, a value object | `ScoreClaim`, an entity checked by the server | The server validates the claim and logs it once per `sessionId`; the client only sends it |
| `SeedConfig` | Entity, one per variant and per Sort level | Value object held by the stored config of a game or level | The value itself has no identity; the stored row (game, level, `updatedAt`, `updatedBy`) is what is identified |
