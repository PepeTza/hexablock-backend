# HexaBlock Suite — Backend

[![CI](https://github.com/PepeTza/hexablock-backend/actions/workflows/ci.yml/badge.svg)](https://github.com/PepeTza/hexablock-backend/actions/workflows/ci.yml)
![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)

> **Status:** feature-complete. Every endpoint of
> [`docs/api-contracts.md`](./docs/api-contracts.md) is implemented, tested
> (unit, end-to-end and the Pact contract of the client) and deployed on
> Render.

## Description

REST API for
[HexaBlock Suite](https://github.com/PepeTza/hexablock-client), a mobile app
with four hex-board puzzle games on one generic engine. Built with
**NestJS + TypeScript** and **PostgreSQL** (Supabase).

Responsibilities:

- Registration and login with JWT and roles (player, admin).
- Player progress sync, one entry per user and `gameId`.
- Leaderboards per `gameId` and, for level-based games, per level.
- Level definitions for Hexa Fit and Hexa Sort, added without updating the app.
- Seed configuration for the games that use randomness.
- Endpoints used by the admin panel (in the client repo) to publish levels
  and configure seeds.

## Architecture

Clean Architecture with four layers. Each layer is a folder of `src/`, and
dependencies point only inward: the domain knows nothing of NestJS, Prisma or
HTTP.

![Backend layers](./docs/diagrams/backend-layers.svg)

Source: [`backend-layers.d2`](./docs/diagrams/backend-layers.d2).

The classes of the domain, in UML notation:

![Domain classes](./docs/diagrams/backend-classes-domain.svg)

Source: [`backend-classes-domain.d2`](./docs/diagrams/backend-classes-domain.d2).

The use cases, their ports and the adapters that implement them:

![Application and adapter classes](./docs/diagrams/backend-classes-app-adapters.svg)

Source: [`backend-classes-app-adapters.d2`](./docs/diagrams/backend-classes-app-adapters.d2).

| Layer | Folder | What it holds |
|---|---|---|
| Domain | [`src/domain/`](./src/domain) | Entities and value objects (`User`, `NewUser`, `LevelDefinition`, `ScoreClaim`, `Username`, `SeedConfig`, `BoardConfig`), the password rules (`checkPassword`), and the format and plausibility rules of each game. No framework imports. |
| Application | [`src/application/`](./src/application) | One use case per file (`login.use-case.ts`, `submit-score.use-case.ts`...) and the ports they need (`IUserRepository`, `IPasswordHasher`, `IScoreRepository`...). |
| Adapters | [`src/adapters/`](./src/adapters) | Implement the ports (Prisma repositories, bcrypt, JWT, the system clock) and translate HTTP to use cases (controllers, DTOs, guards, error responses). |
| Frameworks | [`src/frameworks/`](./src/frameworks) | NestJS modules that wire everything (the composition root), configuration, Prisma client, global filter, interceptor and pipe. |

The dependency rule is not a convention only: `eslint-boundaries.config.js`
fails the lint when an inner layer imports an outer one, and
[`test/architecture/eslint-boundaries.spec.ts`](./test/architecture/eslint-boundaries.spec.ts)
checks that rule itself. The domain model and the data model are in
[`docs/domain-model.md`](./docs/domain-model.md) and
[`docs/data-model.md`](./docs/data-model.md).

## Generic Engine

The game engine lives only in the
[client repository](https://github.com/PepeTza/hexablock-client#generic-engine).
The backend does not run game rules: it stores levels, progress and scores,
and checks their format and plausibility.

## Design Patterns

Each class that applies a pattern names it in its doc comment, so it can be
found with a search.

| Pattern | Where | Why |
|---|---|---|
| Strategy | `IPlausibilityPolicy` ([`src/domain/score/plausibility-policy.ts`](./src/domain/score/plausibility-policy.ts)): one policy per game | Each game decides whether a score could be reached; a new game adds a policy without touching the others. |
| Template Method | `BoundedScorePolicy` in the same file | Every game shares the time and zero-move checks; each subclass only gives its own score bound. |
| Strategy | `ILevelSpecValidator` ([`level-spec-validator.ts`](./src/domain/level/level-spec-validator.ts), [`fit-spec-v1-validator.ts`](./src/domain/level/fit-spec-v1-validator.ts), [`sort-spec-v1-validator.ts`](./src/domain/level/sort-spec-v1-validator.ts)) | The format of a level depends on its game and schema version; `LevelSpecValidators` picks the validator by that key. |
| Factory Method | `LevelDefinition.propose` ([`src/domain/level/level-definition.ts`](./src/domain/level/level-definition.ts)) | The only way to build a level, so an invalid one never exists; it returns the broken rule as a `Result` instead of throwing. |
| Factory Method | `User.register` / `User.createAdmin` ([`src/domain/user/user.ts`](./src/domain/user/user.ts)) | The only way to build a `NewUser`, with its role fixed by the factory (player or admin) and a non-empty password hash. |
| Value Object | `Username`, `SeedConfig`, `BoardConfig` | Immutable values that cannot exist in an invalid state. |
| Adapter | The Prisma repositories ([`src/adapters/persistence/`](./src/adapters/persistence)), `BcryptPasswordHasher`, `JwtTokenService`, `SystemClock` | Each implements a port of the application with a library, so the use cases never depend on Prisma, bcrypt or JWT. |
| Parameter Object | `AppSettings` ([`src/frameworks/configure-app.ts`](./src/frameworks/configure-app.ts)) | The settings the app needs at start-up, passed as one typed object. |
| Table-driven dispatch | `KIND_STATUS` ([`src/adapters/http/errors/error-response.ts`](./src/adapters/http/errors/error-response.ts)), `CONTRACT_ERRORS` ([`src/frameworks/http/body-parser-errors.ts`](./src/frameworks/http/body-parser-errors.ts)) | Maps each kind of error to its HTTP answer as data, without a chain of `if` or `instanceof`. |
| Composition Root | The NestJS modules of [`src/frameworks/`](./src/frameworks) and [`src/frameworks/seed/seed-admin.ts`](./src/frameworks/seed/seed-admin.ts) | The only places that create the adapters and inject them into the use cases. |
| Builder and Object Mother | [`test/builders/`](./test/builders) | Tests describe a scenario through a Testing API (`given` / `when` / `then`) and build valid data from mothers, so they do not depend on the code's structure. |

## SOLID Principles

| Principle | How the backend applies it |
|---|---|
| Single responsibility | One use case per file (`src/application/use-cases/`), and each controller only translates HTTP to its use case. |
| Open/closed | A new game adds its plausibility policy and its level validator; the use cases and the other games do not change. |
| Liskov substitution | Every adapter fulfils its port's contract, so the use case tests run against in-memory fakes ([`test/builders/fakes/`](./test/builders/fakes)) and production runs against Prisma. |
| Interface segregation | Small ports with one purpose: `IPasswordHasher`, `ITokenService`, `IClock`, `IDatabaseProbe`, and separate read and write ports for levels (`ILevelRepository`, `ILevelCatalog`). |
| Dependency inversion | Use cases depend on the interfaces in [`src/application/ports/`](./src/application/ports) (for example `LoginUseCase` receives an `IUserRepository` and an `IPasswordHasher`); the NestJS modules inject the adapters. |

## AOP

Cross-cutting concerns live outside the use cases, applied around every
request by NestJS (registered in
[`src/frameworks/configure-app.ts`](./src/frameworks/configure-app.ts)) or
around the routes that need them:

| Aspect | Implementation | What it does |
|---|---|---|
| Error handling | `AllExceptionsFilter` ([`src/frameworks/http/all-exceptions.filter.ts`](./src/frameworks/http/all-exceptions.filter.ts)), global | Turns every error into the contract's error body; an unexpected one becomes `500` without leaking details. |
| Logging | `RequestLoggingInterceptor` ([`src/frameworks/http/request-logging.interceptor.ts`](./src/frameworks/http/request-logging.interceptor.ts)), global | One access log line per request, with its status and duration. |
| Validation | The global `ValidationPipe` | Rejects a malformed body with `400` before any use case runs. |
| Authentication | `JwtAuthGuard` ([`src/adapters/http/auth/jwt-auth.guard.ts`](./src/adapters/http/auth/jwt-auth.guard.ts)) | Requires a valid access token. |
| Authorisation | `RolesGuard` ([`src/adapters/http/auth/roles.guard.ts`](./src/adapters/http/auth/roles.guard.ts)) | Lets only admins publish levels and change the seed and board configuration. |
| Rate limiting | `LoginThrottlerGuard`, `ScoreThrottlerGuard` ([`src/adapters/http/`](./src/adapters/http)) | Limits login attempts and score submissions per client. |

## API

The design contract is [`docs/api-contracts.md`](./docs/api-contracts.md).
Interactive documentation (Swagger / OpenAPI) is served at `/api/docs` when
`NODE_ENV` is not `production`; the deployed API does not show it.

Every route below is under `/api/v1`. **Auth**: *public* needs no token,
*player* needs a valid JWT and *admin* a JWT with the `admin` role
(contract §1, Authentication).

| Method | Route | Auth | Success | Errors |
|---|---|---|---|---|
| `POST` | `/auth/register` | public | `201` | `400`, `409` username taken, `429` |
| `POST` | `/auth/login` | public | `200` | `400`, `401` wrong credentials, `429` |
| `POST` | `/auth/refresh` | player | `200` | `401` |
| `GET` | `/progress` | player | `200` | `401` |
| `PUT` | `/progress/{gameId}` | player | `200` | `400`, `401` |
| `POST` | `/scores` | player | `201` (`200` if the `sessionId` was already received) | `400`, `401`, `422` implausible score, `429` |
| `GET` | `/leaderboard/{gameId}?levelId=` | player | `200` | `400`, `401`, `404` unknown `levelId` |
| `GET` | `/levels/{gameId}?after=` | public | `200` | `400` |
| `POST` | `/levels/{gameId}` | admin | `201` | `400`, `401`, `403`, `422` invalid level |
| `GET` | `/seed-config/{gameId}` | public | `200` | `400` (`hexa-fit` has no randomness) |
| `PUT` | `/seed-config/{gameId}?levelId=` | admin | `200` | `400`, `401`, `403`, `404` unknown `levelId` |
| `GET` | `/board-config/{gameId}` | public | `200` | `400` (game without a board config) |
| `PUT` | `/board-config/{gameId}` | admin | `200` | `400`, `401`, `403` |
| `GET` | `/health` | public | `200` | `503` database down |

A request whose body is too large or in an unsupported encoding can also get
`413` or `415`, and any route `500` for an unexpected error. Every error
except the `503` of `/health` uses the same body with a `requestId`
(contract §1, Error format); the exact rules behind each code are in the
contract section of each endpoint.

## Getting Started

### Prerequisites

- Node.js 22.13 or newer and npm.
- Docker Desktop, for the local PostgreSQL.

### Run the API locally

```bash
npm install
cp .env.example .env
npm run db:up
npm run start:dev
```

- Health check: http://localhost:3000/api/v1/health returns
  `{ "status": "ok", "database": "ok" }`.
- Swagger UI: http://localhost:3000/api/docs (not served when
  `NODE_ENV=production`).
- `npm run db:down` stops the database; its data is kept in a Docker volume.

### Environment variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string. Locally, the Docker database on port 5433; in production, Supabase. Never committed. |
| `PORT` | No | Port the API listens on. Defaults to `3000`. |
| `NODE_ENV` | No | `development`, `test` or `production`. Defaults to `development`. In `production` the Swagger UI is not served. |
| `JWT_SECRET` | Yes | Signs and verifies the access tokens. At least 32 characters; use a random value, for example from `openssl rand -base64 32`. Never committed. |
| `TRUST_PROXY_HOPS` | No | Number of proxies in front of the API whose `X-Forwarded-For` entries are trusted, so rate limits see each client's IP. An integer from `0` to `5`; defaults to `0` (no proxy, the header is ignored). Render sets `1`. |
| `DATABASE_CONNECT_TIMEOUT_MS` | No | How long a query waits to open a database connection, or to get one from the pool, before it fails with `500`. An integer from `1000` to `60000`; defaults to `5000`, longer than the 2 s of the `/health` probe, so `/health` answers `503` first. Without it, a request would wait for minutes to connect to a database that does not answer. It does not bound a query on a connection that is already open. |
| `CORS_ORIGINS` | No | Browser origins allowed to call the API through CORS (the admin panel and the client's web build), as a comma list of `http(s)://host[:port]` without path or trailing slash, for example `http://localhost:5173`. `*` is rejected. Defaults to none: no page on another origin can read the responses. The mobile app is not a browser and does not need it. |

The API refuses to start if a variable is missing or malformed.

## Running Tests

```bash
npm test               # unit tests
npm run test:coverage  # unit tests with the 80 % coverage check
npm run test:e2e       # end-to-end tests; needs `npm run db:up`
```

End-to-end tests always use the disposable database, never the one in `.env`.
They apply the pending migrations first, and the schema tests run inside
transactions that are rolled back, so they leave no rows behind.

The e2e suite also runs the Pact provider check (`test/pact/`, D-05,
decision 13): Pact replays every interaction of the client's contract,
`test/pact/hexablock-client-hexablock-api.json`, against the real API. The
file is a copy of the client's `pacts/`; when the client changes it, its
twin PR copies it here unchanged.

### Database migrations

The schema is [`prisma/schema.prisma`](./prisma/schema.prisma), described in
[`docs/data-model.md`](./docs/data-model.md). Migrations are committed in
`prisma/migrations/` and never edited once applied.

```bash
npx prisma migrate status              # what is applied
npx prisma migrate dev --name <change> # create and apply a new migration
npx prisma migrate deploy              # apply committed migrations (CI, deploy)
```

### First admin

Nobody can register as an admin, so the first one comes from a seed script
(decision 14). It builds the API and creates the admin from two variables,
which it reads from `.env` or from the shell and never prints:

```bash
npm run db:seed   # needs DATABASE_URL, ADMIN_USERNAME and ADMIN_PASSWORD
```

| Variable | Description |
|---|---|
| `ADMIN_USERNAME` | The admin's name, with the same rules as a player's (3-20 ASCII letters, digits or `_`). |
| `ADMIN_PASSWORD` | At least 8 characters and at most 72 bytes in UTF-8. Never committed. |
| `DATABASE_CONNECT_TIMEOUT_MS` | Optional, the same as the API's: the seed exits with code 1 instead of waiting for a database that does not answer. |

Running it again with the same `ADMIN_USERNAME` changes nothing: an existing
admin keeps its password. A different name creates another admin. If
the name already belongs to a player, it fails instead of promoting that
player, because whoever registered the name would become an admin with their
own password. The API itself never reads these variables. Levels are not
seeded; they are published from the admin panel (`docs/data-model.md` §7).

### Continuous integration

[`.github/workflows/ci.yml`](./.github/workflows/ci.yml) runs on every pull
request and every push to `main`, against a disposable `postgres:16` service:
commitlint on the PR's commits, format, lint, type-check,
`prisma migrate deploy`, unit tests with the 80 % coverage threshold, e2e tests
and build. A red check means the pull request must not be merged.

## Deployment

The API runs on a free [Render](https://render.com) web service and the
database on a free [Supabase](https://supabase.com) project (decision D-10).
The service is described in [`render.yaml`](./render.yaml), a Render
Blueprint, so every deployment setting is versioned and reviewed in pull
requests.

- **Public URL:** https://hexablock-api.onrender.com (health:
  https://hexablock-api.onrender.com/api/v1/health).
- **How the service was created:** by hand in Render's dashboard, with the
  exact values of `render.yaml`, because Render's identity check blocked the
  Blueprint flow at the time. The dashboard therefore holds the live
  settings: whoever changes one of them updates `render.yaml` in the same
  pull request, and the other way round.

- **When it deploys:** after a merge to `main`, once the CI checks of that
  commit pass (`autoDeployTrigger: checksPass`). A red CI never reaches
  production.
- **What it runs:** `npm ci --include=dev && npm run build`, then
  `npx prisma migrate deploy && npm run start:prod`. Migrations run at start
  because free instances have no pre-deploy step, so they also run (and
  change nothing) on every wake from sleep. If a migration fails, the new
  version never passes the health check and the previous one keeps serving.
  A migration that fails halfway, though, can leave the schema half changed:
  `npx prisma migrate status` shows it as failed, and it must be fixed by
  hand and marked with `npx prisma migrate resolve` before the next deploy.
- **Health check:** `GET /api/v1/health` must answer `200`.
- **Shutdown:** before stopping or replacing an instance, Render sends
  `SIGTERM`; `main.ts` enables Nest's shutdown hooks, so the database pool is
  closed cleanly instead of being cut.
- **Regions:** Render in Virginia and the Supabase project in East US (North
  Virginia, `us-east-1`), so every query stays in one area; of Render's
  regions, it is the closest to the players in Latin America. Supabase's
  region cannot be changed after the project is created.
- **Supabase settings:** the Data API is off (the NestJS API is the only way
  to the database) and RLS is enabled on new tables as a second lock; Prisma
  connects as the owner of the tables, so RLS does not block it.
- **Check after the first deploy:** `render.yaml` trusts one proxy
  (`TRUST_PROXY_HOPS=1`). Register from two networks (for example Wi-Fi and
  mobile data) six times each within a minute: each network must get its own
  `429`. If both share one, Render adds more hops than expected. **Pending:**
  not run yet, since no second network was available on the first deploy.

| Variable | Where it comes from |
|---|---|
| `NODE_ENV` | `production`, set in `render.yaml`. |
| `TRUST_PROXY_HOPS` | `1`, set in `render.yaml`: Render's proxy. |
| `CORS_ORIGINS` | `http://localhost:5173,https://d213qkfo8sbtyk.cloudfront.net,https://pepetza.github.io`, set in `render.yaml`: the admin panel's dev server, the CloudFront site of the client's web build (client #230) and the panel deployed to GitHub Pages (client #77, #144). |
| `JWT_SECRET` | Generated by Render on the first deploy. |
| `DATABASE_URL` | Typed in Render's dashboard: the Supabase **session pooler** string. |
| `PORT` | Set by Render. |

**Why the session pooler:** Supabase's direct connection is IPv6 only and
Render has no outbound IPv6, so the API and `prisma migrate deploy` use the
session pooler (port `5432`), which is IPv4. The transaction pooler (port
`6543`) does not support migrations. The string looks like
`postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres`.

**Free plan limits:** the service sleeps after 15 minutes without requests,
so the first request after that takes up to about a minute. Supabase pauses a
project after 7 days without activity; restore it from the Supabase dashboard.

## AI Usage Documentation

See [`AI_USAGE.md`](./AI_USAGE.md). AI agents follow [`AGENTS.md`](./AGENTS.md)
and the [`harness/`](./harness/README.md).

## References

External sources of algorithms and ideas. We reimplement them; we do not copy
their code. Each one is also cited in a comment in the file that uses it.

| Source | What we took | Where |
|---|---|---|
| OWASP, [Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) | bcrypt work factor of at least 10 (we use 12) and its 72-byte input limit | `src/adapters/security/bcrypt-password-hasher.ts` |
| OWASP, [Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html) | One generic login error and equal response time, so usernames cannot be enumerated | `src/application/use-cases/login.use-case.ts` |
| IETF, [RFC 7518 §3.2](https://www.rfc-editor.org/rfc/rfc7518#section-3.2) | HS256 keys of at least 256 bits (`JWT_SECRET` of 32+ characters) | `src/frameworks/config/environment.ts` |
| PostgreSQL docs, [Advisory Locks](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS) | A transaction-level lock per user and game, so concurrent progress syncs never lose a best result; one per game, so concurrent publishes get distinct level orders | `src/adapters/persistence/prisma-progress-repository.ts`, `src/adapters/persistence/prisma-level-catalog.ts` |
| Express docs, [Express behind proxies](https://expressjs.com/en/guide/behind-proxies.html) | Trust exactly the number of proxy hops in front of the API, so `req.ip` is the client and cannot be faked | `src/frameworks/configure-app.ts` |
| IETF, [RFC 6454 §7](https://www.rfc-editor.org/rfc/rfc6454#section-7) | The serialized origin a browser sends in `Origin` (scheme, host and port, no path), which each `CORS_ORIGINS` entry must match | `src/frameworks/config/environment.ts` |
| MDN, [Cross-Origin Resource Sharing (CORS)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS) | Send the CORS headers only to listed origins, answer preflights, and keep credentials off with Bearer auth | `src/frameworks/configure-app.ts` |
| Red Blob Games, [Hexagonal Grids](https://www.redblobgames.com/grids/hexagons/) | Axial coordinates and the axial distance to the centre, which keeps a Hexa Sort cell on the board | `src/domain/level/sort-spec-v1-validator.ts`, `docs/api-contracts.md` §6 |
| Render docs, [Blueprint YAML Reference](https://render.com/docs/blueprint-spec) | `autoDeployTrigger: checksPass`, `healthCheckPath`, `generateValue` and `sync: false` | `render.yaml` |
| Supabase docs, [IPv4 and IPv6 compatibility](https://supabase.com/docs/guides/troubleshooting/supabase--your-network-ipv4-and-ipv6-compatibility-cHe3BP) | The direct connection is IPv6 only; the session pooler is IPv4 and runs migrations | README → Deployment, `docs/data-model.md` §7 |
| PostgreSQL docs, [Window Functions](https://www.postgresql.org/docs/current/tutorial-window.html) | `RANK()` over the scores, so exact ties share a rank (1, 1, 3) | `src/adapters/persistence/prisma-leaderboard-repository.ts` |
| Robert C. Martin, *Clean Architecture* (2017), Ch. 28 "The Test Boundary" | Tests are an outer component that depends on production code, never the reverse, and a testing API decouples tests from its structure | `eslint-boundaries.config.js`, `jest.config.js`, `test/builders/` |
| Vladimir Khorikov, *Unit Testing: Principles, Practices, and Patterns* (2020), Ch. 2–4 | Test observable behaviour rather than implementation details, for resistance to refactoring | `test/builders/auth-test-builder.ts`, `CONTRIBUTING.md` §5 |

## Team

| Name | GitHub |
|---|---|
| Kenneth Fung | [@KeneFu](https://github.com/KeneFu) |
| Ronald Gómez | [@PepeTza](https://github.com/PepeTza) |
| Jesus Obando | [@jesusobando32](https://github.com/jesusobando32) |

## Contributing

See [`CONTRIBUTING.md`](./CONTRIBUTING.md): Conventional Commits, branch
workflow (GitHub Flow, protected `main`) and pull request process.

## License

[MIT](./LICENSE)
