# API Contracts

REST contract between the HexaBlock Suite mobile client and the backend
(NestJS + PostgreSQL on Supabase). This document is the reference for both
repositories: the client implements its HTTP adapters against it and the
backend must not change it without updating this file first.

- Related: [`data-model.md`](./data-model.md) (database), use cases CU-10 to
  CU-18 and business rules RN-32 to RN-43 in the client repo
  (`docs/use-cases.md`, `docs/business-rules.md`).
- Live reference: outside production, the API is documented with Swagger /
  OpenAPI at `/api/docs`, generated from the code. This file is the design contract that
  the code must follow; if they differ, fix one of them in the same PR.
- Status: every endpoint below is implemented. A change to this contract
  needs the team's approval first (`AGENTS.md` §3), and the client must be
  updated to match, since it is built against this file.

---

## 1. General conventions

| Item | Convention |
|---|---|
| Base path | `/api/v1` (all routes below are relative to it) |
| Admin panel | A web app in the client repo (`admin/`) that uses this API with an admin token; the API allows its origin through CORS (`CORS_ORIGINS`, see README), with methods `GET`, `POST`, `PUT`, headers `Authorization` and `Content-Type`, and no credentials |
| Format | JSON, UTF-8. Field names in `camelCase` |
| Dates | ISO 8601 in UTC, e.g. `2026-11-10T22:05:00Z` |
| Durations | Milliseconds (`durationMs`) |
| IDs | Opaque strings assigned by the server (UUID) unless stated otherwise |
| Auth | `Authorization: Bearer <JWT>` |

### `gameId` values

`hexa-lines`, `hexa-fit`, `hexa-sort`, `hexa-merge`. Any other value → `400`.

| `gameId` | Mode | Has levels | Has seed config |
|---|---|---|---|
| `hexa-lines` | Endless | No | Yes (per game) |
| `hexa-fit` | Levels | Yes | No (no randomness) |
| `hexa-sort` | Levels | Yes | Yes (per level) |
| `hexa-merge` | Endless | No | Yes (per game) |

### Authentication

- The JWT payload contains `sub` (user id), `username` and `role`
  (`player` | `admin`).
- Lifetime: **90 days**. The client renews it with `POST /auth/refresh` every
  time the app opens with a connection and an active session (CU-11).
- There is no logout endpoint: the token is stateless, so logging out means
  deleting it (and the account's local progress) from the device (RN-42).
- Access levels used in this document:
  - **public** — no token required.
  - **player** — valid token, any role.
  - **admin** — valid token with `role = admin` (`403` otherwise).

### Error format

Every error response uses the same body, except the `503` of `GET /health`,
which returns the health report instead (§9):

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "username must be between 3 and 20 characters",
  "details": [{ "field": "username", "issue": "length" }],
  "requestId": "6f1c2a9e-0000-4000-8000-000000000001"
}
```

- `details` is optional. Each entry names the invalid `field` (nested
  fields with dots, e.g. `moves.0.x`) and the rule it broke as `issue`
  (`length`, `int`, `notEmpty`…). A field not defined for the endpoint is
  rejected with `issue: "notAllowed"`.
- `requestId` is always present and equals the `X-Request-Id` response
  header, which every response carries. The server generates it; a value sent
  by the client is ignored. Quote it when reporting an error.

| Code | Meaning in this API |
|---|---|
| `400` | Malformed request or invalid field values; a body that is not valid JSON gets the fixed message `Malformed JSON body`; a form body nested too deeply gets `Form body too deeply nested`, an interrupted upload gets `Request aborted`, and a body that does not match its `Content-Length` gets `Request size does not match Content-Length` |
| `401` | Missing, invalid or expired token; wrong credentials |
| `403` | Valid token but insufficient role |
| `404` | Resource not found |
| `409` | Conflict (e.g. username already taken) |
| `413` | Request body over the size limit (100 kB), message `Payload too large`; or a form body with too many fields, message `Too many parameters` |
| `415` | Body charset or content encoding not supported; message `Unsupported charset` or `Unsupported content encoding` |
| `422` | Well-formed but rejected by a business rule (implausible score, invalid level) |
| `429` | Rate limit exceeded. Includes `Retry-After` header (seconds) |
| `500` | Unexpected server error. Always the generic message `Unexpected error` |
| `503` | `GET /health` only, when the database does not respond (§9). A database failure in any other endpoint is a `500` |

### Error security

Rules every endpoint follows (decision 22):

- A `5xx` never carries detail: no stack trace, SQL, Prisma code, table or
  column name. The detail is written only to the server log, under the
  `requestId`.
- Only errors raised on purpose keep their message. Known database errors
  are mapped to the contract's own messages (`409 Resource already exists`,
  `404 Resource not found`), never the driver's text.
- The log never records request bodies, headers or query strings, so
  passwords and tokens stay out of it.
- Every request that reaches the API routes writes one access log line with
  its `requestId`, method, path, status and duration, including requests
  rejected before reaching a handler (`401`, `403`, `429`, an unknown route,
  a body that cannot be read). CORS preflights and the Swagger docs are
  answered before that and are not logged.
- Responses do not announce the server technology (no `X-Powered-By`).
- The Swagger UI and the OpenAPI document are not served in production.

Accepted risks:

- `409` on `POST /auth/register` reveals that a username exists. Accepted
  because players need to know they must pick another name; the register
  rate limit makes enumerating names slow.
- `GET /health` is public and reports when the database is down. Accepted
  because the deployment platform needs it to restart the service; it
  reveals no address, version or error detail.

### Rate limits

| Endpoint | Limit |
|---|---|
| `POST /auth/login` | 5 attempts per minute per username + IP, and 30 per minute per IP whatever the username |
| `POST /auth/register` | 5 per minute per IP |
| `POST /scores` | 30 per minute per user |

The login limits count every attempt, including ones the validation rejects
with `400`. The per-IP limit stops one address from trying many accounts
(password spraying) and is high enough for a classroom behind one shared IP.
An IPv6 client is counted by its /64 block, since it controls every address
in it.
The username is lower-cased and cut to 20 characters (the longest valid
name) before it is counted, so longer variants of a name share its counter.
Every `429` carries `Retry-After`. On login, the `X-RateLimit-*` headers of
other answers report the per-username counter, not the per-IP one.

---

## 2. Endpoint summary

| Method and route | Access | Use case | Purpose |
|---|---|---|---|
| `POST /auth/register` | public | CU-10 | Create a player account |
| `POST /auth/login` | public | CU-11 | Log in, get a JWT |
| `POST /auth/refresh` | player | CU-11 | Renew the JWT for 90 more days |
| `GET /progress` | player | CU-11, CU-12 | Progress for all four games |
| `PUT /progress/{gameId}` | player | CU-12 | Merge local progress with the server's |
| `POST /scores` | player | CU-13 | Submit a finished game's score |
| `GET /leaderboard/{gameId}` | player | CU-14 | Top 50 and own position |
| `GET /levels/{gameId}` | public | CU-15 | Level definitions after a given order |
| `POST /levels/{gameId}` | admin | CU-17 | Publish a new level (immutable) |
| `GET /seed-config/{gameId}` | public | CU-15 | Current seed mode |
| `PUT /seed-config/{gameId}` | admin | CU-18 | Change the seed mode |
| `GET /board-config/{gameId}` | public | — | Current board size of an endless game |
| `PUT /board-config/{gameId}` | admin | — | Change the board size (#47) |
| `GET /health` | public | — | Liveness and database check |

---

## 3. Auth

### `POST /auth/register` — public (CU-10)

Request:

```json
{ "username": "ronald_g", "password": "s3cretPass" }
```

Validation (decision 21):

- `username`: 3–20 characters, ASCII letters (`a–z`, `A–Z`), digits and `_`;
  unique, case-insensitive. It is stored and returned in lower case.
- `password`: 8–72 characters and at most 72 bytes in UTF-8, because bcrypt
  ignores everything after the first 72 bytes. Characters are Unicode code
  points, as the client counts them: an emoji is one character, `❤️` is two
  (the heart and its variation selector). A shorter password is rejected
  with `400` and `issue: "minLength"`; a longer one with `issue:
  "byteLength"` instead of being silently truncated. The same rule applies
  to the admin seed, which has no HTTP body (#124).

The password is stored hashed, never in plain text (RNF-10). The new user gets
`role = player`. There is no email (RN-42).

Response `201`:

```json
{
  "accessToken": "eyJhbGciOi...",
  "expiresAt": "2027-02-08T22:05:00Z",
  "user": { "id": "7f1c...", "username": "ronald_g", "role": "player" }
}
```

Errors: `400` invalid fields, `409` username taken, `429`.

### `POST /auth/login` — public (CU-11)

Request: same shape as register.

Response `200`: same shape as register.

Errors:

- `400` when `username` or `password` is missing, empty or not text, with one
  `details` entry per broken rule. Only the shape is checked here: the
  register rules are not.
- `401` with a generic message ("invalid username or password"); never reveals
  which one failed. A `username` or `password` that breaks the register rules
  (format, length, more than 72 bytes) also gets this `401`, without `details`,
  so login never explains the rules.
- `429` too many attempts.

### `POST /auth/refresh` — player (CU-11)

Request: no body. The current token goes in the `Authorization` header.

Response `200`: same shape as register, with a new token valid for 90 days.

Errors: `401` if the token is expired or invalid. The client then asks the
player to log in again and keeps the local progress and pending queue
(CU-11 A5).

---

## 4. Progress

A player has **one progress entry per `gameId`** (RN-33).

### `PlayerProgress` object

```json
{
  "gameId": "hexa-fit",
  "bestScore": 0,
  "levels": [
    { "levelId": "3b2a...", "bestScore": 1840, "stars": 3 },
    { "levelId": "9c4e...", "bestScore": 920, "stars": 1 }
  ],
  "updatedAt": "2026-11-10T22:05:00Z"
}
```

- Endless games (`hexa-lines`, `hexa-merge`): `bestScore` is used and `levels`
  is always `[]`.
- Level games (`hexa-fit`, `hexa-sort`): `bestScore` is `0`. A level appears in
  `levels` only once it has been completed. `stars` is 1–3 in `hexa-fit` and
  `null` in `hexa-sort`, which has no stars (RN-25).
- `updatedAt` is set by the server.

### `GET /progress` — player (CU-11, CU-12)

Returns progress for all four games. Used after logging in on a device.

Response `200`:

```json
{ "progress": [ /* PlayerProgress for each gameId the player has played */ ] }
```

Games never played are omitted.

### `PUT /progress/{gameId}` — player (CU-12)

Sends the device's progress for one game. The server **merges** it with what it
has, keeping the best of both (RN-36):

- `bestScore` = max of both.
- For each level: max `bestScore` and, in `hexa-fit`, max `stars`.
- `levels` = union of the levels completed on either side.

Request: a `PlayerProgress` without `updatedAt`. The `gameId` in the body must
match the path.

Response `200`: the merged `PlayerProgress`. The client stores it locally.

**Idempotent:** sending the same body twice gives the same result, so retries
are safe.

Errors:

- `400` invalid body, unknown `levelId`, `gameId` mismatch, or `stars` sent
  for a `hexa-sort` level.
- `401` invalid or expired token.

---

## 5. Scores and leaderboard

### `POST /scores` — player (CU-13)

Request:

```json
{
  "sessionId": "e3d1c2b4-...",
  "gameId": "hexa-sort",
  "levelId": "9c4e...",
  "score": 2350,
  "seed": 1739201,
  "moveCount": 42,
  "durationMs": 183000,
  "finishedAt": "2026-11-10T21:58:12Z"
}
```

- `sessionId`: UUID generated by the client for each game. Used for
  idempotency (CU-13 A4).
- `levelId`: required for `hexa-fit` and `hexa-sort`; must be `null` for
  `hexa-lines` and `hexa-merge`.
- `seed`: the seed used in the game, an unsigned 32-bit integer (`0` to
  `4294967295`, like the seed config of section 7: the client's seeded random
  works on 32 bits); `null` for `hexa-fit`. Any other value is a `400`.

The server validates (RN-39):

1. The token is valid.
2. The format is valid.
3. The values are plausible for the game (see the table below).
4. The rate limit is respected.

Plausibility limits, with `n` = `moveCount` and `B` = the cells of the board
the game was played on. They are theoretical maxima of the scoring rules,
deliberately loose so an honest score is never rejected; they change only if
the scoring rules change (decision 8). `B` is data the server already holds,
never sent with the score (#47):

- `hexa-sort`: the free cells of the level, the hexagon of its spec's
  `radius` minus its `blocked` cells (§6).
- `hexa-merge`: the cells of the board configured in §8 (`3·r·(r + 1) + 1`
  for radius `r`; 19 while it was never configured).
- `hexa-lines` and `hexa-fit`: their limits do not depend on the board.

| Game | Highest plausible `score` | Derived from |
|---|---|---|
| All | `0` when `n = 0`; and `durationMs ≥ 100·n` | No move is faster than 100 ms |
| `hexa-lines` | `5n + 1125·(n(n+1)/2 + n)` | D-08: a piece of at most 5 cells completes at most 15 lines, and the streak on move `m` is at most `m` |
| `hexa-merge` | `4·(B·n + n(n+1)/2)` | RN-28, RN-29: merging keeps the board's value, and each move adds a tile of at most 4 to a board of `B` cells |
| `hexa-sort` | `C·⌊C/10⌋`, with `C = 9·(B + n)` | RN-40: at most `C` chips ever reach the board (`B` initial stacks plus one tray stack per move, each of at most 9 chips, the tallest stack of the spec v1), and a cascade completes at most `⌊C/10⌋` goals, because every goal removes a top run of at least 10 chips (RN-23) |
| `hexa-fit` | the formula with no extra move in no time: `1000` | Decision 8: `max(100, 1000 − 20·extraMoves − 2·seconds)`. The client computes it in `completedFitScore`; the server derives its limit from the same formula, so both change together |

Other cases:

- A `levelId` that is not a published level of `gameId` → `400`.
- A `sessionId` already sent by **another** player → `400`.
- A `sessionId` that was rejected as implausible → `422` again on every
  retry.
- A `finishedAt` with a time but no `Z` or UTC offset (`-05:00` or
  `-0500`), such as `2026-11-23T12:00:00` or `2026-11-23 12:00:00` →
  `400` with `issue:
  "timeOffset"`. Without one, the instant would be read in the server's own
  time zone (#129). `2026-11-23T07:00:00-05:00` and `2026-11-23T12:00:00Z`
  are the same instant.
- A `finishedAt` that is not a real date, more than 5 minutes after the
  server time (a phone clock may run a little ahead), or before
  `2026-11-01T00:00:00Z` (the launch date) → `400`. The leaderboard breaks ties by this date, so it must be
  believable.

If the score is the player's best for that table, the server updates their
leaderboard entry (RN-43). Ties are ordered by the earliest `finishedAt`:
an equal score that finished earlier moves the entry's date back, even when
it arrives later from the offline queue (`personalBest` stays `false`).

Response `201` (or `200` if this `sessionId` was already received; the
body has the same shape, and `personalBest` and `rank` describe the
leaderboard now, so they may differ from the first answer):

```json
{ "accepted": true, "personalBest": true, "rank": 17 }
```

`rank` is the player's position in that table after the update.

Errors:

- `400` invalid format.
- `422` implausible score. The server logs it; the client drops it from the
  queue, does not retry and does not tell the player (RN-43).
- `429` rate limit; the client retries later.

### `GET /leaderboard/{gameId}?levelId=` — player (CU-14)

| `gameId` | Without `levelId` | With `levelId` |
|---|---|---|
| `hexa-lines`, `hexa-merge` | Global, by best score | `400` |
| `hexa-fit`, `hexa-sort` | Global, by **sum** of best level scores (RN-34) | That level, by score |

Response `200`:

```json
{
  "gameId": "hexa-fit",
  "levelId": null,
  "entries": [
    { "rank": 1, "username": "ana", "score": 15230, "achievedAt": "2026-11-09T14:10:00Z" }
  ],
  "me": { "rank": 17, "score": 8120 },
  "generatedAt": "2026-11-10T22:05:00Z"
}
```

- `entries`: top 50 (D-12), ordered by `score` (highest first) and, on a
  tie, by the earliest `achievedAt` (RN-43). Exact ties (same score and
  time) share a rank: 1, 1, 3.
- Global Fit and Sort table: a player's `score` is the sum of their best
  score on each level they have played, so a player with only some levels
  still ranks; `achievedAt` is the latest of those level results, the
  moment that total was reached.
- `me`: `null` if the player has no score in this table.

Errors: `400` invalid `levelId` for the game, `404` unknown `levelId`.

---

## 6. Levels

Only `hexa-fit` and `hexa-sort` have levels. For `hexa-lines` and `hexa-merge`
both endpoints return `400`.

Published levels are **immutable** and are always appended at the end of the
order (RN-37).

### `LevelDefinition` object

```json
{
  "id": "9c4e...",
  "gameId": "hexa-sort",
  "order": 12,
  "schemaVersion": 1,
  "spec": { /* variant-specific, see below */ },
  "publishedAt": "2026-11-10T22:05:00Z"
}
```

| Field | Description |
|---|---|
| `id` | Assigned by the server |
| `gameId` | `hexa-fit` or `hexa-sort` |
| `order` | Position in the level sequence. Starts at 1, assigned by the server, never reused |
| `schemaVersion` | Version of the `spec` format, so old clients can detect a level they cannot read |
| `spec` | Variant-specific content |
| `publishedAt` | Set by the server |

A change to the format of a `spec` creates a new `schemaVersion`; published
levels keep the version they were published with (RN-37).

#### `spec` for `hexa-fit` — schema version 1

```json
{
  "figure": [
    { "q": 0, "r": 0 },
    { "q": 1, "r": -1 },
    { "q": -1, "r": 0 }
  ],
  "pieces": ["p3-01"],
  "starThresholds": { "twoStars": 600, "threeStars": 850 }
}
```

| Field | Format and meaning |
|---|---|
| `figure` | Non-empty array of distinct axial hex coordinates. Each cell has integer `q` and `r`. The coordinate orientation follows D-21. |
| `pieces` | Non-empty array of catalog shape IDs from D-07. Each occurrence supplies one distinct piece, so a shape ID can occur more than once. The initial tray order follows the array. |
| `starThresholds.twoStars` | Positive integer score at which a completed level earns at least two stars, inclusive. |
| `starThresholds.threeStars` | Positive integer score strictly above `twoStars` at which a completed level earns three stars, inclusive. |

A completed level always earns at least one star (RN-18). The server checks
structure and field constraints. The panel and app resolve the shape IDs
against the catalog and check connectivity, equal area and at least one
solution (RN-13). The example's figure matches the base orientation of
`p3-01`. A Hexa Fit level has no seed configuration.

For Hexa Fit, a `422` response identifies the invalid field when:

1. `spec` does not have exactly `figure`, `pieces` and `starThresholds`.
2. `figure` is empty or is not an array, a cell is not an object with exactly
   the safe integer fields `q` and `r`, or two cells share the same `(q, r)`.
3. `pieces` is empty or is not an array, or an entry is not a string in
   the catalog ID format `^p[1-5]-(0[1-9]|[1-9][0-9])$`. Repeated IDs are
   allowed. The panel and app check catalog membership.
4. `starThresholds` is not an object with exactly `twoStars` and
   `threeStars`, either threshold is not a positive safe integer, or
   `threeStars` is less than or equal to `twoStars`.

#### `spec` for `hexa-sort` — `schemaVersion` 1

```json
{
  "radius": 2,
  "blocked": [{ "q": 0, "r": 0 }],
  "initialStacks": [{ "cell": { "q": 1, "r": -1 }, "chips": [0, 0, 1] }],
  "colors": 4,
  "tray": { "size": 1, "minHeight": 2, "maxHeight": 6, "maxColorsPerStack": 2 },
  "goals": 5
}
```

| Field | Type and range | Description |
|---|---|---|
| `radius` | integer, always `2` in v1 | The board is the hexagon of radius 2 around `(0, 0)`: 19 cells, as the project statement requires. Another size needs a new `schemaVersion` |
| `blocked` | array of `{ q, r }`, both integers | Cells that can never hold a stack. May be empty |
| `initialStacks` | array of `{ cell, chips }` | Stacks already on the board when the level starts. May be empty |
| `initialStacks[].cell` | `{ q, r }`, both integers | Where the stack is |
| `initialStacks[].chips` | array of 1–9 integers, each from `0` to `colors - 1` | The colors of the chips, **from bottom to top** |
| `colors` | integer, 2–8 | Number of colors in the level. A chip is a color index from `0` to `colors - 1`; the client chooses the palette |
| `tray.size` | integer, always `1` in v1 | Stacks the tray offers at a time: one, as the statement and RN-20 say |
| `tray.minHeight`, `tray.maxHeight` | integers, 1–9, `minHeight ≤ maxHeight` | Height range of the stacks generated with the seed |
| `tray.maxColorsPerStack` | integer, 1 to `colors` | Most different colors a generated stack can have. An upper bound, so it may exceed `maxHeight`: a stack of height 2 never has more than 2 colors |
| `goals` | integer, 1–99 | Goals (top runs removed, RN-23) needed to win (RN-24) |

Cells use the axial coordinates `q, r` of the client engine (`HexCoord`). A
cell is on the board when `max(|q|, |r|, |q + r|) ≤ radius`. Source: Red
Blob Games, "Hexagonal Grids", sections "Axial coordinates" and "Distances"
(https://www.redblobgames.com/grids/hexagons/).

When the top run of a stack (its contiguous same-color chips on top) reaches 10
or more, **that run** is removed and counts as one goal (RN-23). The chips
under it stay on the cell and take part in the cascade again, so one cell can
complete more than one goal in a cascade (client #283). Chips of that color buried under other colors do
not count. The client holds that size (`DEFAULT_CLEAR_AT`); the level spec has
no field for it. Stacks start with at most 9 chips, so no stack can start
already complete.
Colors are indexes, not names or codes, so the client can change its palette
(theme, color blindness) without touching published levels (RN-37).

Besides the types and ranges above, the server rejects a `hexa-sort` level
with `422` when:

1. a cell of `blocked` or `initialStacks` is outside the board;
2. a cell appears twice, inside one list or across both;
3. a chip is not an integer from `0` to `colors - 1`;
4. no free cell is left to place a stack;
5. two neighbouring initial stacks have the same colour on top: the board
   must start stable (RN-21), because the cascade only starts from the cell
   just played and would leave that pair apart until a move touched it. The
   error names the later stack and its neighbour (#120). A top run that
   reaches the goal size needs no rule in schema version 1: stacks start with
   at most 9 chips, below the size the client removes.

The server does **not** check whether the level can be won: the admin panel
and the game do (D-16). The seed mode is not part of the level either; it
lives in seed config (section 7, RN-05).

### `GET /levels/{gameId}?after={order}` — public (CU-15)

Returns the levels with `order > after`, sorted by `order`. Without `after`,
it returns all of them.

Response `200`:

```json
{ "levels": [ /* LevelDefinition */ ] }
```

Errors: `400` for games without levels or a non-integer `after`.

### `POST /levels/{gameId}` — admin (CU-17)

Request:

```json
{
  "schemaVersion": 1,
  "spec": { /* variant-specific */ },
  "seedConfig": { "mode": "random" }
}
```

- `seedConfig`: required for `hexa-sort`, not allowed for `hexa-fit`. Same
  shape as in section 7.
- The server checks the **format** of the level: required fields, types and
  a known `schemaVersion`. Whether the level can be played (area, solution,
  goals, RN-13) is validated by the admin panel with the game's own code, and
  the game validates every level again when it downloads it (D-16, CU-15 A2).
- The server assigns `id`, `order` (last + 1) and `publishedAt`.

Response `201`: the created `LevelDefinition`.

Errors:

- `400` the request envelope is wrong: malformed JSON, a missing
  `schemaVersion` or `spec`, a non-object `spec` (such as `null` or an
  array), `seedConfig` missing for `hexa-sort` or present for `hexa-fit`, a
  `gameId` without levels, or an unknown field outside `spec`. It usually
  means a bug in the caller.
- `403` not an admin.
- `422` the envelope is right but the level is not: an unknown
  `schemaVersion`, a wrong type or range inside `spec`, an unknown field
  inside `spec`, or a rule of the variant (for `hexa-fit`, rules 1-4 above;
  for `hexa-sort`, rules 1-4 above); `message` says which field. The admin
  panel can show it to the admin.

There is no update or delete endpoint, by design.

---

## 7. Seed config

Controls whether games use a fixed seed (same game every time, useful for
tests and events) or a random one (RN-05). Changes apply from the next game
started on the device (CU-15 A3).

### `SeedConfig` object

```json
{ "mode": "fixed", "value": 1739201 }
```

| Field | Description |
|---|---|
| `mode` | `"fixed"` or `"random"` |
| `value` | Required when `mode = fixed`, absent when `random`. Unsigned 32-bit integer (`0` to `4294967295`): the client's seeded random works on 32 bits, so a larger value would silently play another seed |

### `GET /seed-config/{gameId}` — public (CU-15)

`hexa-lines` and `hexa-merge` (per game):

```json
{
  "gameId": "hexa-lines",
  "config": { "mode": "random" },
  "updatedAt": "2026-11-10T22:05:00Z"
}
```

`hexa-sort` (per level):

```json
{
  "gameId": "hexa-sort",
  "levels": [
    { "levelId": "9c4e...", "config": { "mode": "fixed", "value": 42 }, "updatedAt": "..." }
  ]
}
```

`hexa-fit`: `400` (no randomness).

`hexa-sort` lists every published level, in level order. While the admin has
never configured a game or a level, its `config` is the default
`{ "mode": "random" }` (RN-05) and its `updatedAt` is `null`.

### `PUT /seed-config/{gameId}?levelId=` — admin (CU-18)

- `levelId` is required for `hexa-sort` and not allowed for `hexa-lines` /
  `hexa-merge`.
- Request: a `SeedConfig`.
- The server stores who changed it and when.

Response `200`: the updated config, in the same shape as the `GET` (only the
affected entry for Sort).

Errors: `400` invalid value, `levelId` misuse or `hexa-fit` (no randomness),
`401` no valid token, `403` not an admin, `404` unknown `levelId`.

---

## 8. Board config

The board size of the endless games whose board the admin configures:
today only `hexa-merge` (#47). The app reads it with its content refresh
and keeps it for offline play; the server reads the same value for the
plausibility check of `POST /scores` (§5). It is never sent with the score,
so a client cannot raise its own limit. A new size needs only this value,
with no code change in either repository.

> **Warning.** Changes apply from the next game started on the device.
> Shrinking the board can make the server reject as implausible the scores
> of games started before the change, and the player is not told (RN-43).
> Shrink it only when no one is playing.

### `BoardConfig` object

```json
{ "radius": 3 }
```

| Field | Description |
|---|---|
| `radius` | Integer from `2` to `6`: the hexagon of that radius around the centre, `3·r·(r + 1) + 1` cells (19 for radius 2, 127 for radius 6). Default `2`, the board the project statement requires |

### `GET /board-config/{gameId}` — public

```json
{
  "gameId": "hexa-merge",
  "config": { "radius": 2 },
  "updatedAt": null
}
```

While the admin has never configured it, `config` is the default
`{ "radius": 2 }` and `updatedAt` is `null`; otherwise `updatedAt` is when
it was last changed (ISO 8601 UTC).

Errors: `400` for a game without a board config (`hexa-lines`, `hexa-fit`,
`hexa-sort`) or an unknown `gameId`.

### `PUT /board-config/{gameId}` — admin

- Request: a `BoardConfig`, for example `{ "radius": 3 }`.
- The server stores who changed it and when.

Response `200`: the updated config, in the same shape as the `GET`.

Errors: `400` radius not an integer from 2 to 6 (`details`:
`[{ "field": "radius", "issue": "boardRadius" }]`), a game without a board
config or an unknown `gameId`, `401` no valid token, `403` not an admin.

---

## 9. Health

### `GET /health` — public

Used by the deployment platform and CI to check that the API is up.

Response `200`:

```json
{ "status": "ok", "database": "ok" }
```

Response `503` if the database does not respond:

```json
{ "status": "error", "database": "down" }
```

---

## 10. Open items

None.
