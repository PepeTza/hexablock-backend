# Domain Model (backend)

The aggregates, value objects and domain services of the backend, as the code
in `src/domain/` has them (#103).

- Related: the
  [client domain model](https://github.com/PepeTza/hexablock-client/blob/main/docs/domain-model.md)
  (the whole game), [`data-model.md`](./data-model.md) (the tables behind
  each aggregate) and [`api-contracts.md`](./api-contracts.md).
- Status: describes the implemented code.

## 1. What an aggregate is here

An **aggregate** is a group of domain objects that is loaded and saved as one
unit, through one entity, its **root**. Only the root is reached from outside,
so it can protect the group's invariants. Each aggregate is therefore saved
through one repository port in `src/application/ports/`, whose Prisma adapter
saves it whole, inside one transaction when the invariant needs it. A port
that only reads may be split off from it (ISP), as the table shows.

## 2. Aggregates

| Aggregate (root) | Inside | Invariants | Repository port |
|---|---|---|---|
| `User` (`src/domain/user/user.ts`) | `Username` (value object), `Role`, password hash | The name is unique and stored in lower case; the password reaches the entity already hashed by `IPasswordHasher`, so it is never kept in plain text (RNF-10) | `IUserRepository` |
| `PlayerProgress` (`src/domain/progress/player-progress.ts`) | `LevelResult`s | One per player and `gameId` (RN-33); it only improves: `merge` keeps the best of two progresses, so a retried sync changes nothing (RN-36) | `IProgressRepository` |
| `LeaderboardEntry` (`src/domain/leaderboard/leaderboard-entry.ts`) | The best result (score and `achievedAt`) | One per player and table; it only improves, and on an equal score the result that finished first keeps the place (RN-43, #46, #100) | `IScoreRepository` writes it in the same transaction and lock as the accepted submission; `ILeaderboardRepository` reads the rankings |
| `LevelDefinition` (`src/domain/level/level-definition.ts`) | The spec and its `SeedConfig` | Built only through `propose`: the game has levels, the seed config is there exactly for the games whose levels use a seed, a known schema version, a valid spec (#101). Immutable and appended at the end of the order (RN-37), which the catalog guarantees with its transaction | `ILevelCatalog` publishes and lists; `ILevelRepository` answers which levels exist |
| Seed config of a game or level (no domain entity; the stored row is `StoredSeedConfig`, `src/application/ports/seed-config-store.ts`) | `SeedConfig` (value object) | `fixed` needs an integer from 0 to 2³²−1, `random` takes no value; one config per game, or per level in Hexa Sort (RN-05, #102) | `ISeedConfigStore` |
| `ScoreClaim` (`src/domain/score/score-claim.ts`) | — | The format the game expects (for example the seed rule); whether the score is plausible is decided by its game's policy (RN-39), and whether `finishedAt` is inside the time window by `finishedAtViolation` (#46). It is stored as one row of the submission log, accepted or rejected, whose identity is the `sessionId` the repository receives with it | `IScoreRepository` |

`LeaderboardEntry` and `ScoreClaim` share `IScoreRepository` on purpose: an
accepted claim and the entry it improves must change together, under one
advisory lock per player and table, so two scores of the same player never
overwrite each other's best.

## 3. Domain services

These rules do not belong to the data of one aggregate: they decide something
from the rules of each game, so they are services or plain functions, not
entity methods.

| Service | What it decides | Why it is a service |
|---|---|---|
| `IPlausibilityPolicy` (Strategy, one per game, `src/domain/score/plausibility-policy.ts`) | Whether a claimed score could be reached (RN-39) | The limit depends on the game, not on the claim; a new game adds a policy without touching `ScoreClaim` (OCP) |
| `LevelSpecValidators` (`src/domain/level/level-spec-validator.ts`) | Whether a level spec is valid for its game and schema version | One validator per game and version; `LevelDefinition.propose` receives them instead of knowing every game |
| `ranksAbove` (`src/domain/leaderboard/leaderboard-entry.ts`) | Whether one result ranks above another (RN-43) | It compares two results, not one entry; `LeaderboardEntry` uses it to improve, and the ranking queries mirror it |
| `finishedAtViolation` (`src/domain/score/score-time-window.ts`) | Whether a claimed `finishedAt` falls inside the window of api-contracts §5 (#46) | It needs the server's clock, which `SubmitScoreUseCase` passes in; the claim alone cannot know the time |
| `leaderboardTableOf`, `seedScopeOf` | Which leaderboard table a request reads; where a game keeps its seed config | They derive from the game's traits (`GAME_TRAITS`), never from its name |

## 4. Differences from the client domain model

The backend uses the client's names for the shared concepts. Where the shape
differs, this is why:

| Concept | Client | Backend | Why |
|---|---|---|---|
| `LevelDefinition` | Entity with identity `levelId` | Entity without `levelId` until it is published; the published level, with id and order, is read as `PublishedLevel` | The catalog gives the id and the order when it appends the level, inside its transaction (RN-37) |
| Score submission | `ScoreSubmission`, a value object | `ScoreClaim`, an entity checked by the server | The server validates the claim and logs it once per `sessionId`; the client only sends it |
| `SeedConfig` | Entity, one per variant and per Sort level | Value object held by the stored config of a game or level | The value itself has no identity; the stored row (game, level, `updatedAt`, `updatedBy`) is what is identified |
| `PasswordHash` | A value object | A plain `string` in `User`, produced by `IPasswordHasher` | The hash has no rule of its own to protect beyond not being blank (empty or only spaces), which `User` checks; a new user is a `NewUser`, built only by `User.register` and `User.createAdmin` (#125) |
| Level ports | `ILevelRepository`, `ISeedConfigRepository` | `ILevelCatalog` (publish, list), `ILevelRepository` (which levels exist), `ISeedConfigStore` | The catalog was split from the level reads that progress and scores need, and the seed configs from the level ports, so each use case depends only on what it uses (ISP) |
| Level validator | `ILevelValidator` | `ILevelSpecValidator`, grouped in `LevelSpecValidators` | The server only checks the spec's format; whether a level can be won is checked by the panel and the game (D-16) |
