# Data Model

PostgreSQL schema of the HexaBlock Suite backend (hosted on Supabase).

- Related: [`api-contracts.md`](./api-contracts.md) (what the API exposes),
  and the
  [domain model](https://github.com/PepeTza/hexablock-client/blob/main/docs/domain-model.md)
  and
  [business rules](https://github.com/PepeTza/hexablock-client/blob/main/docs/business-rules.md)
  in the client repo.
- Status: describes the implemented schema (`prisma/schema.prisma` and its
  migrations).

## 1. Principles

- **The database stores data; it does not hold business rules.** Rules such as
  "a fixed seed must have a value", "stars are 1 to 3" or "published levels
  are immutable" live in the domain (domain entities and use cases), not in
  triggers or check constraints. The database only enforces **integrity**:
  primary keys, foreign keys, required columns and uniqueness.
- **Progress and leaderboard are separate.** Progress is reported by the
  device and only merged (RN-36). The leaderboard only contains scores the
  server has **validated** (RN-39). Keeping them apart means inflated progress
  can never reach the leaderboard.
- **One repository port per aggregate.** Each table group below stores an
  aggregate or the row behind it; repositories load and save it behind
  Layer 2 ports. Some ports are split for readers that need less (ISP), one
  port can serve two aggregates (`IScoreRepository` for `LeaderboardEntry`
  and `ScoreClaim`), and `ISeedConfigStore` and `IBoardConfigStore` serve
  stored rows that are not domain entities. The aggregates, their invariants and ports are listed in
  [`domain-model.md`](./domain-model.md) §1–§2.
- **ORM: Prisma.** The schema is described in `prisma/schema.prisma` and
  changed only through migrations. Prisma lives in the outermost layer, behind
  the repository ports (`IUserRepository`, `IProgressRepository`, ...); the
  domain never imports it.

## 2. Diagram

```mermaid
erDiagram
    users ||--o{ player_progress : has
    users ||--o{ level_progress : has
    users ||--o{ score_submissions : sends
    users ||--o{ leaderboard_entries : holds
    users ||--o{ levels : publishes
    users ||--o{ seed_configs : updates
    users ||--o{ board_configs : updates
    levels ||--o{ level_progress : "tracked in"
    levels ||--o{ score_submissions : "played in"
    levels ||--o{ leaderboard_entries : "ranked in"
    levels ||--o| seed_configs : "configured by"

    users {
        uuid id PK
        text username UK
        text password_hash
        role role
        timestamptz created_at
    }
    player_progress {
        uuid user_id PK, FK
        game_id game_id PK
        int best_score
        timestamptz updated_at
    }
    level_progress {
        uuid user_id PK, FK
        uuid level_id PK, FK
        int best_score
        smallint stars
        timestamptz updated_at
    }
    levels {
        uuid id PK
        game_id game_id
        int order
        int schema_version
        jsonb spec
        timestamptz published_at
        uuid published_by FK
    }
    seed_configs {
        uuid id PK
        game_id game_id
        uuid level_id FK "null except Sort"
        seed_mode mode
        bigint value "null when random"
        timestamptz updated_at
        uuid updated_by FK
    }
    board_configs {
        uuid id PK
        game_id game_id UK
        int radius "2 to 6"
        timestamptz updated_at
        uuid updated_by FK
    }
    score_submissions {
        uuid session_id PK
        uuid user_id FK
        game_id game_id
        uuid level_id FK "null in Lines and Merge"
        int score
        bigint seed "null in Fit"
        int move_count
        int duration_ms
        timestamptz finished_at
        timestamptz received_at
        submission_status status
        text reject_reason
    }
    leaderboard_entries {
        uuid id PK
        uuid user_id FK
        game_id game_id
        uuid level_id FK "null in Lines and Merge"
        int best_score
        timestamptz achieved_at
    }
```

## 3. Enumerations

| Enum | Values |
|---|---|
| `game_id` | `hexa-lines`, `hexa-fit`, `hexa-sort`, `hexa-merge` |
| `role` | `player`, `admin` |
| `seed_mode` | `fixed`, `random` |
| `submission_status` | `accepted`, `rejected` |

Prisma enum values cannot contain hyphens; use `hexa_lines` etc. in the
schema with `@map("hexa-lines")`, so the stored and API value stays
`hexa-lines`.

Adding a fifth variant takes a new migration (never edit the initial one,
§7): add the value to the `GameId` enum in `schema.prisma` with its `@map`,
then run `npx prisma migrate dev --name add-<variant>`. The migration adds
the value to the existing type:

```sql
ALTER TYPE "game_id" ADD VALUE 'hexa-<variant>';
```

PostgreSQL does not allow a new enum value to be used in the same
transaction that adds it, so that migration only adds the value; seed data
or rows that use it go in a later migration.

## 4. Tables

### `users` — entity `User`

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | Generated by the server |
| `username` | `text`, unique | Stored already normalised to lower case by the `Username` value object, so uniqueness is case-insensitive |
| `password_hash` | `text` | bcrypt hash (`BcryptPasswordHasher`, cost 12 by default); never the plain password (RNF-10) |
| `role` | `role` | `player` by default |
| `created_at` | `timestamptz` | |

### `player_progress` and `level_progress` — entity `PlayerProgress`

One `player_progress` row per user and variant (RN-33). For level-based
variants, one `level_progress` row per completed level.

`player_progress`

| Column | Type | Notes |
|---|---|---|
| `user_id` | `uuid` FK → `users` | PK part |
| `game_id` | `game_id` | PK part |
| `best_score` | `int` | Used by Lines and Merge; `0` for Fit and Sort |
| `updated_at` | `timestamptz` | |

`level_progress`

| Column | Type | Notes |
|---|---|---|
| `user_id` | `uuid` FK → `users` | PK part |
| `level_id` | `uuid` FK → `levels` | PK part |
| `best_score` | `int` | |
| `stars` | `smallint` | Fit only; `null` in Sort |
| `updated_at` | `timestamptz` | |

The merge rule (best score, max stars, union of levels) is applied by the
`PlayerProgress` entity before saving, not by SQL.

### `levels` — entity `LevelDefinition`

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | `levelId` in the API |
| `game_id` | `game_id` | Only `hexa-fit` or `hexa-sort` (checked in the domain) |
| `order` | `int` | Unique together with `game_id`; assigned as last + 1 |
| `schema_version` | `int` | Version of the `spec` format |
| `spec` | `jsonb` | Variant-specific content: see `api-contracts.md` §6, `spec` for `hexa-fit` and for `hexa-sort` (schema version 1) |
| `published_at` | `timestamptz` | |
| `published_by` | `uuid` FK → `users` | The admin who published it |

Published levels are never updated or deleted (RN-37). This is enforced by the
repository, which exposes no update or delete operation, and by the use case.

### `seed_configs` — stored row `StoredSeedConfig` (holds the value object `SeedConfig`)

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `game_id` | `game_id` | |
| `level_id` | `uuid` FK → `levels`, nullable | Set only for Hexa Sort |
| `mode` | `seed_mode` | |
| `value` | `bigint`, nullable | Unsigned 32-bit seed; `null` when `random` |
| `updated_at` | `timestamptz` | |
| `updated_by` | `uuid` FK → `users` | Audit of who changed it (CU-18) |

One row per variant (Lines, Merge) or per Sort level.

### `board_configs` — stored row `StoredBoardConfig` (holds the value object `BoardConfig`)

The board size of an endless game, set by the admin (#47, api-contracts §8).

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `game_id` | `game_id`, unique | One row per game; only `hexa-merge` today |
| `radius` | `int` | `2` to `6`, checked by the domain (`BoardConfig`), not by a `CHECK` constraint |
| `updated_at` | `timestamptz` | |
| `updated_by` | `uuid` FK → `users` | Audit of who changed it |

No row means the default radius `2`.

### `score_submissions` — log of every submission

Every `POST /scores` is stored, accepted or not, so rejected scores are logged
on the server (RN-43) and duplicates are detected.

| Column | Type | Notes |
|---|---|---|
| `session_id` | `uuid` PK | Sent by the client; a repeated id is the same submission (CU-13 A4) |
| `user_id` | `uuid` FK → `users` | |
| `game_id` | `game_id` | |
| `level_id` | `uuid` FK → `levels`, nullable | |
| `score` | `int` | |
| `seed` | `bigint`, nullable | Unsigned 32-bit seed (api-contracts §5); `null` in `hexa-fit` |
| `move_count` | `int` | |
| `duration_ms` | `int` | |
| `finished_at` | `timestamptz` | Reported by the client |
| `received_at` | `timestamptz` | Set by the server |
| `status` | `submission_status` | |
| `reject_reason` | `text`, nullable | Why the plausibility check failed |

### `leaderboard_entries` — entity `LeaderboardEntry`

One row per player and table: per variant in Lines and Merge, per level in
Fit and Sort (RN-43). Only updated when an accepted submission beats the
current best.

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `user_id` | `uuid` FK → `users` | |
| `game_id` | `game_id` | |
| `level_id` | `uuid` FK → `levels`, nullable | |
| `best_score` | `int` | |
| `achieved_at` | `timestamptz` | `finished_at` of the best submission; earliest wins ties |

The **global** Fit and Sort leaderboard (sum of level scores, RN-34) is not
stored: it is computed by a query over `leaderboard_entries`, so it can never
be out of date. The query groups the player's level rows (`level_id IS NOT
NULL`) with `SUM(best_score)` and `MAX(achieved_at)`, the moment the total was
reached, and ranks them with `RANK()`, like the stored tables
(`src/adapters/persistence/prisma-leaderboard-repository.ts`).

## 5. Uniqueness with nullable `level_id`

In PostgreSQL, `NULL` values are distinct in a normal unique index, so
`unique (user_id, game_id, level_id)` would allow two Lines entries for the
same player. Use two partial unique indexes instead, added in the migration
SQL:

```sql
CREATE UNIQUE INDEX leaderboard_per_game
  ON leaderboard_entries (user_id, game_id) WHERE level_id IS NULL;
CREATE UNIQUE INDEX leaderboard_per_level
  ON leaderboard_entries (user_id, level_id) WHERE level_id IS NOT NULL;

CREATE UNIQUE INDEX seed_config_per_game
  ON seed_configs (game_id) WHERE level_id IS NULL;
CREATE UNIQUE INDEX seed_config_per_level
  ON seed_configs (level_id) WHERE level_id IS NOT NULL;
```

These are integrity constraints (no duplicated rows), not business rules.

## 6. Indexes for frequent queries

| Query | Index |
|---|---|
| Leaderboard top 50 (CU-14) | `leaderboard_entries (game_id, level_id, best_score DESC, achieved_at ASC)` |
| New levels after an order (CU-15) | Covered by the unique `levels (game_id, order)` |
| A player's submissions by time (kept for queries by player and time; no code reads it today, the `POST /scores` rate limit is counted in memory by `ScoreThrottlerGuard`) | `score_submissions (user_id, received_at)` |

## 7. Environments and migrations

- **Production:** Supabase PostgreSQL. The connection string comes from the
  `DATABASE_URL` environment variable; never committed (RNF-10). It is the
  **session pooler** string (port 5432): the direct connection is IPv6 only,
  Render has no outbound IPv6, and the transaction pooler (port 6543) cannot
  run migrations (README → Deployment).
- **Local development and tests:** a disposable PostgreSQL (e.g. Docker); tests
  never touch Supabase.
- **Migrations:** created with Prisma (`prisma migrate dev`) and committed;
  applied in deployment with `prisma migrate deploy`. Never edit an applied
  migration; add a new one.
- **Deletes:** every foreign key is `ON DELETE RESTRICT`; nothing is deleted
  in cascade. PostgreSQL refuses to delete a `users` or `levels` row while
  another row still references it (Prisma error `P2003`). This keeps
  referenced levels and the score history intact; RN-37 itself is enforced
  by the repository and the use case (§4). Removing a user means deleting
  the rows that reference it first, in a reviewed migration or script.
  `test/database-schema.e2e-spec.ts` covers it.
- **Seed data:** the seed script (`npm run db:seed`) only creates the first
  admin from `ADMIN_USERNAME` and `ADMIN_PASSWORD` (decision 14). It is
  idempotent for the same `ADMIN_USERNAME`: an existing admin is left as
  it is, password included, while a different name creates another admin. A
  name that belongs to a player is refused, never promoted. Levels are not
  seeded: the admin publishes them from the panel, the server assigns their
  `id` and `order`, and the app bundles the server's answer unchanged
  (client `design-level` skill). Seed configs are saved from the panel too.

## 8. Changing the database

The design keeps the database replaceable, at three levels:

| Change | Effort | What changes |
|---|---|---|
| Another PostgreSQL host (Supabase → Neon, Railway, local) | Trivial | Only `DATABASE_URL` |
| Another SQL engine (e.g. MySQL) | Moderate | Prisma `provider`, PostgreSQL-specific parts (`jsonb`, partial indexes in §5, enums), regenerated migrations and a data migration |
| Another ORM or no ORM | Contained | Only the `Prisma...Repository` adapters; domain and use cases depend on the repository ports and do not change |
