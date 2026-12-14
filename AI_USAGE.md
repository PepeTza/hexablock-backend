# AI Usage

How the team uses generative AI in this repository, as required by section 7
of the project statement. The team is responsible for all delivered code,
whether or not it was AI-assisted, and must be able to explain any part of it.

## 1. Tools

| Tool | Model / version | Role in the workflow |
|---|---|---|
| Claude (claude.ai) | Claude Opus 5.5 | Requirements analysis, business rules, use cases, domain model, API contract, repository documentation. Consulted for design options; decisions are taken by the team. |
| Claude Code | To be recorded per entry | Implementation of approved tasks through the harness (`harness/`). Writes code and tests under human approval at each gate. |

Add a row when a new tool is used.

## 2. Usage log

One entry per significant use. Copy the template.

### Template

```markdown
### [YYYY-MM-DD] — [Task]

- **Tool / model:**
- **Issue / PR:**
- **Prompt (literal or faithful paraphrase):**
- **Result:** what the AI produced (code, design, explanation).
- **Team modifications:** what was changed, rejected or corrected, and why.
- **Lessons / limitations:**
```

### 2026-11-04 to 2026-11-10 — Pre-implementation documentation

- **Tool / model:** Claude (claude.ai), Claude Opus 5.5.
- **Issue / PR:** initial repository skeleton.
- **Prompt (paraphrase):** review the project statement and the team's draft;
  detect inconsistencies; propose and refine requirements, business rules,
  use cases, the DDD model, the class diagram structure, the API contract,
  contribution rules and this repository skeleton, one piece at a time and
  explaining new concepts.
- **Result:** technical document (requirements, rules RN-01..43, use cases
  CU-01..18, user stories, DDD model, decisions), API contract,
  `CONTRIBUTING.md`, `AGENTS.md`, the harness and templates.
- **Team modifications:**
  - Business rules corrected by the team (e.g. Hexa Fit score based on moves
    and time, relocation counted as one move, levels immutable and only
    appended).
  - Seed configuration moved to an admin panel after clarification with the
    professor.
  - The AI first proposed squash-and-merge; it was replaced by rebase-and-merge
    because squash would erase the granular, per-author history the statement
    requires.
  - The team chose composition (`Board<TCell>` with an injected geometry)
    among the options presented.
- **Lessons / limitations:** the AI tends to propose more classes and patterns
  than needed; the team keeps only what it can justify. Diagram import into
  Lucidchart lost generic type parameters and had to be fixed manually.

### 2026-11-11 — Shared agent skills

- **Tool / model:** Claude Code, Claude Opus 5.5.
- **Issue / PR:** #7.
- **Prompt (paraphrase):** write the agent skills listed in §6 of the
  client's `docs/implementation-plan.md` and link them from `AGENTS.md`.
- **Result:** `api-endpoint` (backend only) plus `harness-task`, `aaa-test`
  and `log-ai-usage`, copied unchanged from the client
  (PepeTza/hexablock-client#12), and §7 of `AGENTS.md`.
- **Team modifications:** none yet; to be reviewed in the pull request.
- **Lessons / limitations:** shared skills live in both repositories and must
  be kept identical by hand.

### 2026-11-11 — Corrections from the plan and documentation review

- **Tool / model:** Claude Code, claude-fable-5-1.
- **Issue / PR:** no issue; branch `claude/tender-babbage-cx0n60`, twin of
  the client branch of the same name.
- **Prompt (paraphrase):** review the implementation plan and the documents
  of both repositories and open a pull request correcting inconsistencies,
  missing files and wrong data.
- **Result:** `api-contracts.md` says `stars` is `null` for `hexa-sort`
  (it said 1–3 for both level games, against `data-model.md` and RN-25);
  `docs/README.md` links the client's `architecture.md` and the plan instead
  of planning a copy; `CONTRIBUTING.md` references the PR template, fixes
  the footer example and lists the files shared with the client.
- **Team modifications:** to be recorded after the review of the pull
  request.
- **Lessons / limitations:** see the client's `AI_USAGE.md` entry of the
  same date; the findings are in the client's
  `docs/plan-review-2026-11-11.md`.

### 2026-11-12 to 2026-11-14 — NestJS setup

- **Tool / model:** Claude Code; claude-fable-5-2 for commits 1–5,
  claude-opus-5-5 for commits 6–8 (the session model changed midway).
- **Issue / PR:** #4.
- **Prompt (paraphrase):** implement issue #4 through the harness and explain
  every step in plain language, so the owner can defend it.
- **Result:** NestJS project with strict TypeScript, ESLint, Prettier, husky
  and commitlint; environment validation; Prisma connected to a Docker
  PostgreSQL; `GET /api/v1/health` through the four layers (port, use case,
  Prisma adapter, controller); Swagger at `/api/docs`; unit and e2e tests.
- **Team modifications:**
  - The owner kept NestJS 11 and Jest, the team's choice, after the AI found
    that NestJS 12 is ESM-only and its official setup uses Vitest.
  - The team approved `@prisma/adapter-pg`, missing from the plan's list:
    Prisma 7 refuses to connect without a driver adapter (checked by running it).
  - Manual testing by the owner found a bug the AI missed: incremental
    compilation plus `deleteOutDir` left `dist/` empty on the second build,
    so `npm run start:dev` crashed. `incremental` was removed.
  - Host port 5433 for the Docker database, because the owner's machine
    already runs PostgreSQL on 5432.
- **Lessons / limitations:**
  - The AI first claimed from memory that Prisma 7 needs the adapter; it was
    confirmed only after running it. Version facts must be checked.
  - Prisma's engine download from `binaries.prisma.sh` ran at about 48 KB/s
    with no progress shown, so the install looked frozen.
  - `lint-staged` 17 asks for Node 22.22.1 or newer while both repositories
    declare 22.13: a warning today, to be aligned by the team.
  - New port `IDatabaseProbe` must be added to the ports table of the client's
    `architecture.md` (outside this repository).

### 2026-11-17 — Backend CI

- **Tool / model:** Claude Code, claude-opus-5-5.
- **Issue / PR:** #5.
- **Prompt (paraphrase):** implement issue #5 through the harness and explain
  what a CI is and every step of the workflow.
- **Result:** `.github/workflows/ci.yml` with one job and a `postgres:16`
  service, the CI badge and a CI section in the README.
- **Team modifications:** the owner ran every step of the workflow locally
  before approving the commit.
- **Lessons / limitations:**
  - `npm audit` reports 55 vulnerabilities, all in development tools (Jest,
    ts-jest, the Nest CLI, ESLint, lint-staged); `npm audit --omit=dev` finds
    none. `npm audit fix --force` was rejected: it downgrades Jest 30 to 26 and
    upgrades the Nest CLI to 12. To be revisited by the team in its own PR.
  - The workflow file itself only runs on GitHub, so it is verified with the
    PR's first run, not locally.

### 2026-11-18 — Prisma schema and initial migration

- **Tool / model:** Claude Code, claude-opus-5-5.
- **Issue / PR:** #17.
- **Prompt (paraphrase):** implement issue #17 through the harness, following
  `docs/data-model.md`, Clean Architecture and SOLID, and explain every step.
- **Result:** `prisma/schema.prisma` with seven tables and four enums, the
  initial migration with the four partial unique indexes added by hand, six
  e2e schema tests and a Jest global setup that applies migrations.
- **Team modifications:** the owner approved the plan, including restricting
  deletes on every foreign key, which `data-model.md` did not define.
- **Lessons / limitations:**
  - Before planning, a scratch database confirmed that Prisma does not drop
    hand-written partial indexes in later migrations.
  - Reviewing the generated SQL caught two problems the schema hid: optional
    relations defaulted to `ON DELETE SET NULL` (deleting a level would have
    turned Fit rows into rows without a level), and Prisma's required
    `@unique` for a one-to-one relation duplicated a partial index. Both were
    fixed before committing.

### 2026-11-21 — Errors, validation, logging and Swagger

- **Tool / model:** Claude Code, claude-opus-5-5.
- **Issue / PR:** #18.
- **Prompt (paraphrase):** implement issue #18 through the harness with
  Clean Architecture, SOLID and the agreed patterns, applying decision 22 on
  error security, and explain every commit.
- **Result:** a global exception filter, validation pipe and logging
  interceptor (the backend's AOP aspects), a server-generated request id,
  `ApplicationError` for use cases, Swagger DTOs for `/health` and the error
  body, `NODE_ENV` validation, and the contract's "Error security" section.
- **Team modifications:** the owner chose to ignore client-sent request ids
  and approved the two accepted risks in the contract.
- **Lessons / limitations:**
  - Unknown routes never reach an interceptor, so they get no request log
    line; the exception filter still answers them in the contract's format.
  - Nest's testing logger prints only errors, so the request log was checked
    by running the built API, not in the e2e output.
  - Reading the layer lint rules showed that `src/application` may still
    import external packages such as `@prisma/client`; reported to the team
    instead of changed, since it is outside this task.

### 2026-11-22 — Register, login and refresh with JWT

- **Tool / model:** Claude Code, claude-opus-5-5; the Gentle AI review tool
  ran four automated reviewer lenses (risk, resilience, readability,
  reliability) on the commits.
- **Issue / PR:** #19.
- **Prompt (paraphrase):** settle decision 21 (contract values), then
  implement issue #19 through the harness with Clean Architecture, SOLID and
  the agreed patterns, explaining every commit in plain language.
- **Result:** the first `src/domain` code (`User`, `Username`), the user
  repository, password hasher, token service and clock ports, the register,
  login and refresh use cases, Prisma, bcrypt and JWT adapters, the auth
  controller with DTOs, a JWT guard and throttler guards, `JWT_SECRET`
  validation, and unit and e2e tests for every status code of the contract.
- **Team modifications:**
  - The AI found that bcrypt reads only the first 72 bytes, not characters,
    so the owner added "at most 72 bytes in UTF-8" to decision 21; the
    proposed contract would have truncated long non-ASCII passwords silently.
  - The owner approved four changes to the plan found while building: the
    guards live in adapters (the layer lint forbids adapters importing
    frameworks), a separate login DTO so a bad format gets the generic 401,
    the owner adds `JWT_SECRET` to `.env.example` by hand, and five existing
    environment tests gain the new variable.
  - The automated review found real issues that were fixed in their own
    commit: a JWT without `exp` would never expire, login hid a corrupt
    stored username behind a 401, a failed dummy hash stayed cached, and
    adapters imported messages from concrete use cases.
- **Lessons / limitations:**
  - The plan used commit scopes (`deps`, `domain`, `application`) that
    commitlint rejects; the hook caught it and the scopes were remapped.
  - The AI's file tool turned the Unicode escape for U+212A (a backslash
    followed by `u212A`) into the invisible Kelvin sign, and a `sed` fix then
    dropped the backslash, which would have broken the test; both were caught
    by checking the file's bytes. The same tool did it again in this entry.
  - The AI first tampered with a JWT's last character, which may only hold
    padding bits; it was changed to the first character of the signature.
  - The AI told the owner three existing tests would change; it was five.
  - Open follow-ups from the review: a per-IP login limit (password spraying,
    bcrypt cost and in-memory keys; it changes the contract), a test that
    proves the username-and-IP tracker, a maximum session age (refresh uses
    the access token itself, as the contract defines), and `trust proxy` when
    deploying behind a proxy (#20).

### 2026-11-23 — Get and merge player progress

- **Tool / model:** Claude Code, claude-opus-5-5.
- **Issue / PR:** #26.
- **Prompt (paraphrase):** implement issue #26 through the harness with
  Clean Architecture, SOLID and the agreed patterns, explaining every commit
  and how to test it by hand.
- **Result:** the `GameId` values and the `PlayerProgress` entity with its
  merge rule, the progress and level repository ports, the get and sync use
  cases, Prisma repositories with an advisory lock, `GET` and
  `PUT /progress` with DTOs and a `gameId` pipe, and e2e tests for every
  status code and for concurrent syncs.
- **Team modifications:**
  - The owner approved three decisions the contract left open: reject
    (`400`) levels in endless games, a non-zero `bestScore` in level games
    and Hexa Fit levels without stars; a new `invalid` error kind for the
    contract's business `400`s; and an advisory lock against concurrent
    syncs.
  - The owner checked the lock by hand: without it, concurrent syncs lost
    the best score in two of three runs.
- **Lessons / limitations:**
  - Adding the `invalid` kind breaks compilation until the HTTP adapter
    maps it, so the mapping moved from the third to the second commit.
  - A row lock (`FOR UPDATE`) cannot protect the first sync, which has no
    row yet; an advisory lock can.
  - The AI expected the validation issue `uUID`; class-validator names the
    rule `isUuid`, so the issue is `uuid`. The e2e run caught it.
  - A long shell command with several heredocs failed as a whole and wrote
    nothing; the files were then written one by one.

### 2026-11-23 — Hexa Sort level spec v1

- **Tool / model:** Claude Code, claude-opus-5-5.
- **Issue / PR:** #32 (Hexa Sort part).
- **Prompt (paraphrase):** define the `spec` of Hexa Sort levels in the API
  contract through the harness, then check the project statement against
  both repositories.
- **Result:** the `schemaVersion` 1 format with an example, field ranges,
  four format rules for the server and a note on new schema versions; and a
  read-only audit of the statement against both repositories.
- **Team modifications:**
  - The AI first proposed a radius of 2 to 4 and a tray of 1 to 3 stacks,
    checked only against the team's decision 10. The owner shared the
    statement, which fixes a radius 2 board of 19 cells and a tray of one
    stack; both values were corrected before the commit.
  - The statement removes the whole stack at 10 chips of one color, while
    RN-23 cleared only the run. The owner chose the statement; the client
    business rules still have to be updated.
- **Lessons / limitations:**
  - A team decision is not the source of truth: numeric rules must be
    checked against the statement first.
  - The audit also found that diagram sources must be editable files in the
    repository, not only Lucidchart links, and that the client plan still
    says a tray of 3 stacks (decision 11).

### 2026-11-23 — Submit scores with plausibility check and rate limit

- **Tool / model:** Claude Code, claude-opus-5-5.
- **Issue / PR:** #27.
- **Prompt (paraphrase):** implement issue #27 through the harness with
  Clean Architecture, SOLID and the agreed patterns, explaining every commit
  and how to test it.
- **Result:** the `ScoreClaim` entity, one plausibility Strategy per variant
  on a Template Method base, the plausibility limits in api-contracts §5,
  the submit score use case, a Prisma repository with an advisory lock,
  `POST /scores` with a per-player throttler guard, and e2e tests for every
  status code, concurrent submissions and the rate limit.
- **Team modifications:**
  - The contract left the plausibility limits TBD (decision 8 still open).
    The AI asked; the owner chose loose theoretical limits derived from the
    scoring rules over waiting for decision 8.
  - The Template Method base and the handling of two concurrent retries of
    one `sessionId` were added during the build and approved per commit.
- **Lessons / limitations:**
  - The limits are maxima, not statistics: they reject impossible scores,
    not merely unlikely ones. They must be updated if decision 8 changes a
    formula (only `plausibility-limits.ts` and §5 change).
  - Prisma's `upsert` cannot target the partial unique indexes of
    `leaderboard_entries`; the entry is read, then created or updated under
    the lock.
  - A replayed `sessionId` returns the current rank, which can differ from
    the first answer if other players moved meanwhile.

### 2026-11-23 — Deploy the backend on merge to main

- **Tool / model:** Claude Code, claude-opus-5-5.
- **Issue / PR:** #20.
- **Prompt (paraphrase):** pick the most urgent open issue and implement it
  through the harness, explaining every commit and how to test it.
- **Result:** `TRUST_PROXY_HOPS` and the matching `trust proxy` setting
  with unit and e2e tests (including a spoofed `X-Forwarded-For` chain), a
  Render Blueprint (`render.yaml`) and the deployment docs.
- **Team modifications:**
  - The plan hard-coded `trust proxy` to 1. An automated review warned it
    would trust a client-written header wherever no proxy exists; it became
    an environment variable that defaults to 0, approved by the owner.
  - The review also led to strict digit-only parsing of the variable and
    tests for its bounds.
- **Lessons / limitations:**
  - Deployment facts were checked in the Render and Supabase docs before
    planning: free instances have no pre-deploy command, and Supabase's
    direct connection is IPv6 only, which Render cannot reach.
  - The deploy itself cannot be tested locally; it is verified on Render
    after the merge (`/api/v1/health` answers 200).
  - A manual test command first failed because Windows PowerShell 5.1 strips
    the double quotes of a JSON argument passed to `curl.exe`; the body was
    sent from a file instead.

### 2026-11-23 — Design-for-change rule (issue #48)

- **Tool / model:** Claude Code (claude-opus-5-5).
- **Issue / PR:** #48, twin of PepeTza/hexablock-client#162.
- **Prompt (paraphrase):** apply in this repository the same change as the
  client: the design-for-change rule, the shared `change-scenarios` skill and
  subagent, and the "Change scenarios" section of the gate 1 plan.
- **Result:** the shared files (`CONTRIBUTING.md`, `harness/*`, the
  `harness-task` and `change-scenarios` skills, the subagent) copied from the
  client commits, and the same edits applied by hand to this repository's
  `AGENTS.md`. The full entry, with the team's decisions, is in the client's
  `AI_USAGE.md`.
- **Team modifications:** none beyond those recorded in the client entry.
- **Lessons / limitations:** the skill was tried on this repository's PR #43,
  where it found the 19-cell plausibility limits and the hand-copied Hexa Fit
  maximum (`FIT_MAX_SCORE = 1000`); both are tracked in #47.
- **Update (same day):** until the teacher approves it, Ronald removed the
  `change-scenarios` skill, its subagent and the "Change scenarios" section
  of the gate 1 plan; only the "Design for change" rule remains. Restoring
  them is a revert of that commit.

### 2026-11-24 — List and publish levels

- **Tool / model:** Claude Code, claude-opus-5-5.
- **Issue / PR:** #34.
- **Prompt (paraphrase):** implement issue #34 through the harness with
  Clean Architecture, SOLID and the agreed patterns, one commit at a time.
- **Result:** a generic `RolesGuard` with `@Roles()`, the
  `ILevelSpecValidator` Strategy with a registry and the Hexa Sort v1
  validator, the `SeedConfig` rule (unsigned 32-bit value), the
  `ILevelCatalog` port with its Prisma adapter, the publish and list use
  cases, both endpoints, and unit and e2e tests (including concurrent
  publishes).
- **Team modifications:**
  - The owner made four decisions before the build: Hexa Sort only until
    the Hexa Fit spec (#60) is approved, the seed value as an unsigned
    32-bit integer (also fixed in the contract on #63), a branch from `main`
    merged after #63, and a generic roles guard instead of an admin-only
    one.
  - The plan extended `PrismaLevelRepository`; the build used a separate
    `PrismaLevelCatalog` so the existing port and its tests stay untouched.
  - A self-review by a separate agent found two inputs that crashed with a
    500 (`"seedConfig": null`, and an `after` beyond the `int` column) and a
    broken README table row; all were fixed with e2e cases before the PR.
    It also led to `schemaVersion: 0` answering 422, as the contract says
    for an unknown version, instead of 400.
- **Lessons / limitations:**
  - A test file passed Jest but failed the typecheck, because ts-jest runs
    with `isolatedModules`; it was fixed in its own commit. Run
    `npm run typecheck` after every test change, not only Jest.
  - The concurrency e2e was checked by removing the advisory lock: the test
    failed, so it really protects distinct orders.
  - The validator checks only the format; whether a level can be won stays
    with the admin panel and the game (D-16).
  - `plausibility-limits.ts` still repeats Hexa Sort limits (19 cells,
    9 chips) that now live in `SORT_SPEC_V1`; left for #47.

### 2026-11-24 — Get and configure the seed config

- **Tool / model:** Claude Code, claude-opus-5-5.
- **Issue / PR:** #28.
- **Prompt (paraphrase):** implement issue #28 through the harness with
  Clean Architecture, SOLID and the agreed patterns, one commit at a time,
  stacked on the #34 branch.
- **Result:** the contract lines for the default config and the PUT
  errors, `seedScopeOf` and `DEFAULT_SEED_CONFIG` in the domain, a shared
  `SeedConfigRequest` DTO, the `ISeedConfigStore` port with its Prisma
  adapter (find then update or create under an advisory lock), the get and
  configure use cases, both endpoints, and unit and e2e tests.
- **Team modifications:**
  - The owner chose the default for a game or level never configured:
    random with `updatedAt: null`, written in the contract, instead of a
    404 or seeding rows.
  - The owner asked whether any class creates its own dependencies; the
    check confirmed that only the composition root uses `new`.
  - The 4-lens review flagged an e2e test that left the shared Hexa Lines
    row changed; it now restores the rows it removes.
  - A self-review by a separate agent found a regression: moving the seed
    DTO let `POST /levels` accept an array as `seedConfig` and publish a
    random seed. It was fixed with `@IsObject()` and e2e cases in its own
    commit, together with an unknown mode reported twice.
  - The owner ran the endpoints by hand (default, save, read, 401, 400,
    404).
- **Lessons / limitations:**
  - The concurrency e2e passes even without the lock: the gap between the
    read and the write is too short to race. The lock was proven by
    widening it with `pg_sleep` (7 of 8 saves failed without the lock, all
    passed with it); the test stays as a safety net only.
  - Only the last change of each config is audited; a full history would
    be a new issue.
  - `seedScopeOf` still reads two helpers keyed by game; #68 moves it to a
    single traits catalog.

### 2026-11-26 — Allow the admin panel origins through CORS

- **Tool / model:** Claude Code, claude-opus-5-5.
- **Issue / PR:** #67.
- **Prompt (paraphrase):** start #67 with the approved plan, one commit at
  a time, explaining each change for a beginner and how to test it.
- **Result:** the `CORS_ORIGINS` variable with its validation and unit
  tests, `app.enableCors` limited to those origins with e2e tests
  (preflight, allowed, rejected, none configured), the `AppSettings`
  parameter object, and the docs.
- **Team modifications:**
  - The owner forbids agents from editing `.env.example`; the AI gave the
    exact line and the owner added it by hand.
  - The planned commit scope `config` was rejected by commitlint; the
    owner approved `api`, the scope used before for this file.
  - Two validation cases (a value that is not a URL, an empty entry) were
    added beyond the approved test list and reported before the commit.
  - The gate 4 review by a separate agent found the `Refs` footers without
    a colon (reworded before the push), a missing preflight test for an
    unlisted origin, and CORS answering every preflight even with no origin
    listed; the last two were fixed in their own commits.
- **Lessons / limitations:**
  - The owner ran every case by hand with `curl.exe`; one start-up failure
    turned out to be a leftover `CORS_ORIGINS=*` in the terminal, which the
    validation correctly rejected.
  - CORS only protects browsers: a request without `Origin` (curl, the
    mobile app) is still answered; authentication protects the data.
  - Production allows `http://localhost:5173` until the panel has a public
    origin (client #77).
  - The panel cannot read `X-Request-Id` or `Retry-After` yet (not
    CORS-safelisted); `exposedHeaders` is left for #52.

### 2026-11-28 — Test Boundary and Testing API (issue #78)

- **Tool / model:** Claude Code, claude-opus-5-5.
- **Issue / PR:** #78 (twin of client #218).
- **Prompt (paraphrase):** apply to the backend the testing standard the
  client adopted in #218 (Clean Architecture Ch. 28, Khorikov Ch. 2–4),
  through the harness, one commit at a time.
- **Result:** the 34 unit specs moved from `src/` and the repository root to
  `test/` (mirroring the layers, history kept with `git mv`), Jest limited to
  `test/**/*.spec.ts`, `TEST_BOUNDARY_PATTERN` in every `src/` layer
  (frameworks had no rule before) with 5 boundary cases, `test/builders/`
  with shared auth port fakes and an `AuthTestBuilder`, the `Username` rules
  tested through `RegisterUserUseCase`, and `CONTRIBUTING.md` §5,
  `AGENTS.md` and `aaa-test` aligned with their client twins.
- **Team modifications:**
  - The owner told the team before moving shared test files and scheduled
    the change while no backend code PR was open, so nobody has to rebase.
  - The owner kept `game-id.spec.ts` and `seed-scope.spec.ts` as they are,
    because #68 will rework those files.
  - The owner chose a shorter header for the third commit after commitlint
    rejected the planned one (89 characters, limit 72).
  - The client wording "`test/` or `*.spec.ts` in the backend" was ambiguous
    once the backend also used `test/`; the owner approved the same fix in
    both repositories (twin client PR).
- **Lessons / limitations:**
  - Rewriting the relative imports was scripted (resolve each specifier from
    the old folder, rebuild it from the new one) instead of edited by hand;
    typecheck, lint and the unchanged 234 tests confirmed the move before any
    test was rewritten.
  - The builder changed only the expected token literals (`token-1`); every
    test name and the behaviour each one checks are kept.
  - Only the auth specs use the builder for now; progress, score, seed and
    level specs adopt it when they are next changed.

### 2026-11-29 — Get the leaderboard (issue #33)

- **Tool / model:** Claude Code, claude-opus-5-5.
- **Issue / PR:** #33.
- **Prompt (paraphrase):** continue with #33 through the harness, one
  commit at a time, and write the tests with the testing architecture from
  the course (Testing API builder and Object Mother).
- **Result:** `leaderboardTableOf` (game, level or sum of levels, from the
  game's traits), the `ILeaderboardRepository` port, `GetLeaderboardUseCase`
  (400, 404, top 50, `me`, `generatedAt` from the clock), a Prisma adapter
  with one ranked SQL query, the `GET /leaderboard/:gameId` endpoint, a
  `LeaderboardTestBuilder` with a `LeaderboardEntryMother` for the unit
  tests and a `LeaderboardWorld` Testing API for the e2e tests.
- **Team modifications:**
  - No document said how to break a tie in the global Fit/Sort table; the
    owner chose the date of the player's latest level result, the moment
    the total was reached (RN-43), and the contract now says so.
  - After sharing the course notes on testing, the owner asked that the
    tests use a Builder and an Object Mother; the approved plan was updated
    before any code.
- **Lessons / limitations:**
  - It is the first raw SQL in the backend: values go as `Prisma.sql`
    parameters and every returned field is checked instead of cast.
  - Global tables share the database with other data, so those e2e tests
    compare only the rows of their own players; level tables use a level of
    their own and are checked exactly.
  - Typecheck caught six unchecked array reads in the e2e test; they were
    replaced by a helper that fails with the missing username.
  - Each SQL rule was broken on purpose (`MIN` date, `ROW_NUMBER`, `MAX`
    score) and a test failed every time.

### 2026-11-29 — Share pr-review and write decisions back (issue #58)

- **Tool / model:** Claude Code (claude-opus-5-5).
- **Issue / PR:** #58, twin of client #167.
- **Prompt (paraphrase):** close the remaining criteria of the reviewer
  skills issue through the harness, comparing each criterion with what
  `main` already has.
- **Result:**
  - The `pr-review` skill and its read-only subagent moved into both
    repositories and are listed as shared.
  - The decisions rule in `CONTRIBUTING.md` §3 and `AGENTS.md` §3, and a
    **Decisions** section in the PR template.
  - Gate 1 says whether a task differs from the plan or a decision; gate 4
    runs `review`; the reviewer drafts with `pr-review`.
- **Team modifications:**
  - The owner kept the single `review` skill of 2026-11-26 instead of the
    two separate reviewer skills the issue first proposed.
  - He chose to share `pr-review` in both repositories, so every teammate
    reviews in the same format.
  - He left the four backend cast exemptions to backend #51.
- **Lessons / limitations:**
  - The agent's first commit messages used the scope `harness`, which
    commitlint rejects; they were rewritten with `docs`.
  - Dry run of the repository copy on client #154, with no hint: it found
    the overlap with #160, #178 and #181 (check 5) and the Fit formula of
    the open decision 8 (check 4), and reminded the reviewer to write their
    own finding first.

### 2026-11-30 — Move the track C use-case specs to the Testing API (issue #81)

- **Tool / model:** Claude Code (claude-opus-5-5).
- **Issue / PR:** #81.
- **Prompt (paraphrase):** move the seven track C use-case specs
  (`submit-score`, `sync-progress`, `get-progress`, `configure-seed`,
  `get-seed-config`, `publish-level`, `list-levels`) to the course's Testing
  API without deleting or weakening any test.
- **Result:**
  - `FakeLevelRepository` moved to `test/builders/port-fakes.ts`; it
    replaces the four different fakes of `ILevelRepository`, including the
    leaderboard builder's.
  - One Builder per group (`ScoreTestBuilder`, `ProgressTestBuilder`,
    `SeedConfigTestBuilder`, `LevelTestBuilder`), each with one private fake
    per port, following the leaderboard builder of #33.
  - Object Mothers `ScoreClaimMother`, `PlayerProgressMother`,
    `SortLevelSpecMother` and `SeedConfigMother`.
  - The seven specs went from 978 to 680 lines with the same 36 tests.
  - The four groups were written in parallel by four AI subagents, each
    limited to its own files; the main agent owned the shared fake, checked
    each diff and ran the whole suite at the end.
- **Team modifications:**
  - The owner approved the plan and the parallel build, and reviewed the
    diff before each commit.
- **Lessons / limitations:**
  - The proof that nothing was weakened is the same count (36), the same
    names per file and one mutant per spec file (seven), all caught.
  - Running mutants in parallel in one working tree is risky: one writer saw
    another writer's temporary mutant in `src/`. Each mutant touched a
    different file and was restored, and `src/` was checked clean before the
    commit.
  - The score tests build their state by submitting through the use case
    instead of seeding the fake, so `givenAcceptedSession` and
    `givenRejectedSession` were not needed.

### 2026-11-30 — Bound finishedAt and fix own ties (issue #46)

- **Tool / model:** Claude Code (claude-opus-5-5).
- **Issue / PR:** #46.
- **Prompt (paraphrase):** stop players from forging `finishedAt` to win
  leaderboard ties, and let an equal score that finished earlier take the
  entry's date even when it arrives later.
- **Result:**
  - `src/domain/score/score-time-window.ts`: the window as data (5 minutes
    of clock skew, launch date `2026-11-01T00:00:00Z`) and the rule that
    names the broken bound.
  - `SubmitScoreUseCase` receives an `IClock` and answers `400` outside the
    window, without logging the claim as rejected.
  - `PrismaScoreRepository.recordAccepted` moves `achievedAt` back on an
    equal score that finished earlier; `personalBest` stays `false`.
  - `api-contracts.md` §5 documents the new `400` and the tie rule.
  - Three unit tests and two e2e tests.
- **Team modifications:**
  - The owner chose the lower bound. The AI proposed three options from the
    issue (account creation date, level `publishedAt`, fixed launch date)
    and recommended the fixed date; the owner approved it and asked why a
    rolling bound based on the current date was not used.
- **Lessons / limitations:**
  - A rolling lower bound ("at most N days ago") would drop honest scores
    that wait in the offline queue, so the current date is only used for
    the upper bound.
  - The window narrows the forgery but does not remove it: a claim dated on
    the launch date still wins ties against later games. Removing it would
    mean ordering ties by arrival time, which changes RN-43 and penalises
    the offline queue; that is a team decision.
  - The tie-break lives in the Prisma adapter; it is covered by the
    adapter's unit test (fake Prisma) and by an e2e test, whose mutant was
    checked against the local database.

### 2026-12-01 — Harden auth validation (issue #51)

- **Tool / model:** Claude Code (claude-opus-5-5).
- **Issue / PR:** #51.
- **Prompt (paraphrase):** fix the auth follow-ups of #19 and #27: the
  bcrypt 72-byte guard in `hash()`, one source for the username rules,
  separate rate limits, no production casts, the bearer and `JWT_SECRET`
  edge cases, the missing tests and the contract cleanup.
- **Result:**
  - `BcryptPasswordHasher.hash()` throws `ApplicationError('invalid')` for a
    password over 72 bytes, so a non-HTTP caller (the admin seed of #36)
    cannot store a truncated password that `matches()` would then reject
    forever. Over HTTP the register DTO already answers `400` first.
  - `username.ts` exports the length limits and the character pattern; the
    register DTO and Swagger use them, so a rule change cannot make the
    domain answer `500` for a name the DTO accepted.
  - `REGISTER_RATE_LIMIT` and `LOGIN_RATE_LIMIT` replace `AUTH_RATE_LIMIT`.
  - The casts in `jwt-token-service.ts`, `score-throttler.guard.ts` and
    `login-throttler.guard.ts` are replaced by the existing `isRecord`
    type guard.
  - `JwtAuthGuard` rejects `Bearer <token> extra`; the `JWT_SECRET` minimum
    is measured without surrounding whitespace.
  - `JwtAuthGuardTestBuilder` and the guard's first unit tests; tests for
    `HS384` tokens, the per-user and case-insensitive login limit, the
    per-player score limit, the login `401` without `details` and `400`.
  - `api-contracts.md` §3 documents the login `400`; §9 drops the two
    settled decision-21 rows; Swagger lists the login `400`.
- **Team modifications:**
  - The owner approved removing a third cast (`login-throttler.guard.ts`)
    that the issue did not name, because it breaks the same rule.
  - The AI checked against the deployed API that items 5 and 6 did not
    contradict each other: a missing password is `400`, a badly formatted
    name is `401`.
- **Lessons / limitations:**
  - Gentle AI's reviews added tests the plan had missed: usernames of
    exactly 3 and 20 characters, a secret padded with whitespace to 32 and
    a 32-character secret surrounded by whitespace. Each was checked with a
    mutant.
  - While undoing a mutant, the AI used `git checkout` on a file and lost
    its own uncommitted change; it reapplied it and from then on restored
    mutants from a copy of the file.
  - Measuring `JWT_SECRET` without its surrounding whitespace can stop a
    deployment whose secret only reached 32 characters with padding; the
    owner must check the Render secret before the merge.
  - `isRecord` lives in `domain/level/json-shape.ts` although auth now uses
    it too; moving it to a shared module is left for later.

### 2026-11-23 — Hexa Fit level format proposal

- **Tool / model:** Codex, Antigravity (Gemini 4 Neon).
- **Issue / PR:** #32 (Fit review from #45, PR #66).
- **Prompt:** Document the Fit schema and align the server format checks
  and 400 vs 422 boundary with the merged `POST /levels` DTO.
- **Result:** Drafted version 1, listed each validation error and aligned
  the outer request envelope (`400`, including non-object `spec`) versus
  level spec content (`422`) with `PublishLevelRequest`.
- **Team modifications:** PepeTza requested explicit error conditions.
  Kenneth's Hexa Sort schema and `POST /levels` endpoint (#34) are in main.
- **Lessons / limitations:** The example uses a catalog shape that covers
  the figure. The contract separates shape ID syntax from catalog membership
  and playability. The Fit server validator follows in #34 once approved.

### 2026-12-01 — Log rejected requests and fix body parser errors

- **Tool / model:** Claude Code (claude-opus-5-5).
- **Issue / PR:** #50.
- **Prompt:** Plan and implement #50: one access log line with `requestId`
  for every response, including guard, `404` and body-parser rejections; a
  fixed `400` for malformed JSON instead of the raw `JSON.parse` text; `413`
  instead of `500` for a too-large body.
- **Result:** Found in Nest's source that it wraps the body parser's
  `SyntaxError` without a cause, so the fix had to happen before Nest sees
  it. Proposed three designs; the owner chose the interceptor plus exception
  filter one. Wrote `accessLogLine`/`logAccessWhenDone`, the
  `translateBodyParserErrors` middleware, two Testing API builders and unit
  and e2e tests, with RED runs and one mutant per rule.
- **Team modifications:** The Gentle AI reviews caught three defects in the
  AI's own code, each fixed in its own commit with a regression test: a
  request whose result failed to serialize got two lines (`200`, then
  `500`), so the line moved to the response `close` event, once per
  request; an aborted request would be logged with a status never sent; and
  the explicit body parsers were registered before CORS, so the admin panel
  could not read the new `400`/`413`. The owner agreed to skip a `stderr`
  fallback for lost log lines and to cap the review rounds.
- **Lessons / limitations:** Moving a middleware changes what runs after an
  error in Express: order must be tested with the real app (CORS e2e), not
  assumed. Other body parser errors (`415` charset, aborted uploads) still
  end as `500`: left for a follow-up issue.

### 2026-12-02 — Seed the first admin (issue #36)

- **Tool / model:** Claude Code (claude-opus-5-5).
- **Issue / PR:** #36.
- **Prompt:** Plan and implement #36: an idempotent seed that creates the
  first admin from `ADMIN_USERNAME` and `ADMIN_PASSWORD` (decision 14),
  with "level ids and order identical to the app" (decision 9).
- **Result:** Pointed out that decision 9 (fixed UUIDs inserted by a seed)
  no longer matched how the team publishes levels (server assigns the id,
  the app bundles the answer) and proposed two scopes; the owner chose
  admin-only. Wrote `User.createAdmin`, `SeedAdminUseCase`,
  `readAdminSeedEnv`, the `seed-admin` composition root wired to
  `prisma db seed`, a Testing API builder and unit tests, with RED runs,
  one mutant per rule and runs against the Docker database. Proposed that a
  name owned by a player is refused instead of promoted, since promoting it
  would hand admin rights to whoever registered that name.
- **Team modifications:** The gate 4 reviews found that the docs promised
  idempotency for any rerun while a different name creates a second admin,
  that the 8-character boundary was not pinned and that a missing
  `DATABASE_URL` failed without naming it; all fixed with tests. A Gentle AI
  finding that the seed skipped the 72-byte cap was rejected: the bcrypt
  hasher already enforces it. The owner agreed not to handle two seeds
  running at once.
- **Lessons / limitations:** An issue written before the team's practice
  changed can ask for the wrong thing: check its decisions against what the
  team does now before planning. Closing decisions 9 and 14 in the client's
  implementation plan and the `design-level` skill is left to a client
  follow-up.

### 2026-12-04 — Pact provider verification (issue #35)

- **Tool / model:** Claude Code, Claude Opus 5.5 (interactive session with
  the owner, Kenneth).
- **Issue / PR:** #35 (branch `test/35-pact-provider`); twin client #94.
- **Prompt (literal or faithful paraphrase):** "vamos con el pact pues",
  with decision 13 taken as option A (the contract file copied by hand).
- **Result:** `test/pact/client-contract.e2e-spec.ts`, which replays the
  client's contract against the real API inside the e2e suite, its provider
  states and request filter, the copied contract file and the docs.
- **Team modifications:** none beyond the approved plan.
- **Lessons / limitations:**
  - The provider states register each account only once, because the
    register limit (5 per minute per IP) would reject a registration per
    interaction.
  - The score interaction passes only for a new `sessionId`; the state
    deletes it first, so the check can run twice in a row (found by the
    client's gate 4 review).
  - Pact pulls `@scarf/scarf`, which sends install analytics; it is turned
    off with `scarfSettings` in `package.json` (found by Gentle AI).

### 2026-12-13 — Backend D2 diagrams

- **Tool / model:** Gemini (the diagrams); Claude Code, Claude Opus 5.5
  (the README and the check against the code).
- **Issue / PR:** PepeTza/hexablock-client#99 (branch
  `docs/backend-d2-diagrams`).
- **Prompt (literal or faithful paraphrase):** draw the backend layers and
  classes as D2 diagrams in strict UML notation and show them in the README.
- **Result:** `docs/diagrams/`: `backend-layers`, `backend-classes-domain`
  and `backend-classes-app-adapters`, each as an editable `.d2` source and a
  rendered `.svg` (ELK layout); the README's Architecture section shows them
  instead of the old Mermaid flowchart, and names `User`, `NewUser`,
  `checkPassword` and the `User` factories.
- **Team modifications:** the owner checked each rendered SVG visually; the
  domain diagram was also checked against the code.
- **Lessons / limitations:** checked against `src/domain/user/user.ts`, the
  domain diagram showed `passwordHash` as private and a `toProps()` that does
  not exist, and missed `restore` and the `NewUser.player` / `NewUser.admin`
  factories of #125; all fixed before the PR. The diagrams are drawn by
  hand, so they must change in the same pull request as the classes they
  show.

### 2026-12-14 — Migrate application use-case specs to the three-level pattern

- **Tool / model:** Codex, GPT-6.
- **Issue / PR:** #112; working branch `test/112-migrate-use-case-specs`.
- **Prompt (literal or faithful paraphrase):** adapt the client’s three-level
  testing pattern to the backend; migrate all 13 remaining application use-case
  specs, preserve behaviour and coverage, update the builder inventory and
  project guidance, and avoid production changes.
- **Result:** new use-case Testing APIs and shared hand-written fakes, migrated
  specs, reorganized use-case builders, updated testing guidance and inventory.
- **Team modifications:** the approved scope kept production, domain, adapter,
  framework, API contract and e2e files untouched. The backend `aaa-test` skill
  was confirmed identical to the client copy and remains so.
- **Lessons / limitations:** the parity review restored the omitted cursor
  default, score acceptance and replay flows, and assertions on persisted
  state. Five manual mutations were detected by their respective suites.
  E2E setup could not authenticate to the local test database.

### 2026-12-14 — Migrate adapter tests to the three-level pattern

- **Tool / model:** Codex, GPT-6.2 Sol.
- **Issue / PR:** #112, branch `test/112-migrate-adapter-specs`.
- **Prompt (paraphrase):** migrate the 77 existing adapter cases to Object
  Mothers, Testing APIs and clean Given/When/Then, preserving the behaviour and
  verifying each group.
- **Result:** migrated the HTTP, Prisma and security specs and updated the
  builder inventory. The scoped adapter runs and the full unit suite passed.
- **Team modifications:** the owner approved keeping the migration in a
  separate branch and preserving the existing checks. The diff awaits review.
- **Lessons / limitations:** the Prisma fakes must enforce the transaction
  protocol and capture persisted state. The bcrypt retry scenario needs a
  hand-written fault at the module boundary because the adapter imports bcrypt
  directly. Local PostgreSQL authentication prevented the E2E run.

### 2026-12-14 — Migrate framework tests to the three-level pattern

- **Tool / model:** Codex, GPT-6.2 Sol.
- **Issue / PR:** #112, branch `test/112-migrate-framework-specs`.
- **Prompt (paraphrase):** migrate the 71 existing framework tests to the
  three-level pattern, preserve their assertions, and verify each group.
- **Result:** migrated environment, seed, pool options, request ID, access logs,
  and parser error tests. Recorded each topic in the builder inventory.
- **Team modifications:** the owner approved the framework-only scope. The
  existing E2E access log helper still has the same import and behavior.
- **Lessons / limitations:** the access log sink retains every argument so
  formatting and redaction assertions still inspect the entire log write.
  The parser tests detected two manual mutations in a temporary copy.
  Local PostgreSQL authentication prevented the E2E run.

### 2026-12-14 — Migrate E2E and Pact tests to the three-level pattern

- **Tool / model:** Antigravity (Gemini).
- **Issue / PR:** #112, branch `test/112-migrate-e2e-specs`.
- **Prompt (paraphrase):** migrate the 14 E2E and Pact suites (143 cases) to
  the three-level pattern in four small groups, retire the remaining flat
  builders and re-exports, preserve every assertion, fixture lifecycle and
  Pact interaction, and update `test/builders/README.md` and the phase log.
- **Result:** migrated `health`, `cors`, `swagger`, `validation`, `errors`,
  `database-schema`, `auth`, `board-config`, `seed-config`, `levels`,
  `progress`, `scores`, `leaderboard`, and `pact/client-contract` into topic
  folders (`test/builders/*/`), removed all 7 remaining flat files from
  `test/builders/`, updated `test/builders/README.md` and
  `harness/phase-log.md`, and verified `lint`, `format:check`, `typecheck`
  and `npm test` (49/49 suites, 481/481 unit tests) after every group.
- **Team modifications:** the owner approved the four-group order, the branch
  name `test/112-migrate-e2e-specs`, and running `test:e2e` + Pact in PR CI
  because no disposable local `TEST_DATABASE_URL` was available.
- **Lessons / limitations:** local `npm run test:e2e` could not run because
  Docker is not installed on the workstation and the local PostgreSQL service
  on port 5433 rejects the default `hexablock:hexablock` credentials
  (`Prisma P1000`); full E2E and Pact execution is deferred to the GitHub
  Actions CI workflow on the pull request.

## 3. Critical evaluation

Final evaluation of the backend, written for issue #31 at the end of the
project (snapshot: `main` at `5ab73ea`, 2026-12-13).

### 3.1 Approximate percentage of AI-assisted code

**About 100 % of the backend's production code was written with AI
assistance**, measured by commit footer (the method of the client's #68
evaluation, so both repositories can be compared):

- **Production code** (`src/` and `prisma/`, excluding `*.spec.ts` and
  `*.test.ts`): **86 of 86** non-merge commits that add lines carry an
  `AI-Assisted` footer, covering **8,485 of 8,485** added lines.
- **Tests** (`test/`, plus the `*.spec.ts` files that lived in `src/` before
  the tests moved out): **127 of 127** commits, **17,399 of 17,399** added
  lines. The same command with the pathspec `test 'src/**/*.spec.ts'`
  reproduces it; `test` alone gives 109 of 109 commits and 17,288 lines.
- **Negative control:** treating one commit (`9a81e35`, 36 production
  lines) as unmarked drops the result to 85 commits and 8,449 lines, so the
  count does react to a missing footer.
- **Tools, by footer line** (all commits, docs included): Claude Opus 5.5
  (mostly through Claude Code) in 236 of 252 footers; Claude Code with
  Claude Fable in 9; Antigravity (Gemini, one of them "Gemini 4 Neon") in 5;
  two older footers name Claude Code without a model.

How to read the number:

- It is an **upper bound of attribution, not of authorship**. A footer marks
  a commit whose content the AI helped write; it does not say how many lines
  survived the human review before the commit. Every commit was approved
  diff by diff (`AGENTS.md` §2), and changes asked for in that review were
  applied before committing, so no footer-less "human correction" commit
  exists to subtract.
- It counts historical additions, including code later refactored or
  removed, not the lines that remain today.
- What was **not** delegated: the architecture (Clean Architecture layers,
  the generic `Result`, the factories, the Testing API), the API contract,
  every business-rule interpretation and every contract change. These were
  decided by the team at gate 1 of each task, often by choosing between
  options the AI laid out (examples: #46 and #36 in §2, #127 and #129 in
  `harness/phase-log.md`).
- Tests were also written with the AI, which departs from the statement's
  preference (§7.3, practice 3) that the team write them. The team's
  control over them was to approve each test case in the plan before it was
  written and to check each rule with a deliberately broken implementation
  (a mutant) that a test had to catch.

Command used (Git Bash, run from the repository root):

```bash
for c in $(git rev-list --no-merges HEAD); do
  add=$(git show --numstat --format= "$c" -- src prisma \
    ':!*.spec.ts' ':!*.test.ts' | awk '$1!="-"{s+=$1} END{print s+0}')
  [ "$add" -gt 0 ] || continue
  git show -s --format=%B "$c" | grep -qiE '^AI-Assisted:' \
    && echo "marked $add" || echo "unmarked $add"
done | awk '{n[$1]++; l[$1]+=$2} END{for (k in n) print k, n[k], l[k]}'
```

### 3.2 Cases where the AI was wrong or suboptimal, and how they were detected

Grouped by what caught them. Each case links to its entry in §2 or its row
in `harness/phase-log.md`.

**Human review of the plan or the design**

- **Process:** the AI first proposed squash-and-merge; the team replaced it
  with rebase-and-merge, because squash erases the per-author history the
  statement requires (pre-implementation documentation, §2).
- **Over-design:** the AI tends to propose more classes and patterns than
  needed; the team kept only what it could justify (same entry).
- **Outdated issue:** #36 asked for a seed with fixed level ids, which no
  longer matched how levels are published; the AI flagged it at planning
  and the team chose an admin-only seed (#36, §2).

**Reading what the tool generated, not only the code the AI wrote**

- **Database schema (#17):** the Prisma schema looked right, but the
  generated SQL made optional relations `ON DELETE SET NULL` (deleting a
  level would have left Fit rows without a level) and duplicated a partial
  unique index. Both were found by reading the migration SQL before
  committing.

**Automated and independent reviews (Gentle AI, the `review` skill)**

- **Auth (#19, §2 "Register, login and refresh with JWT"):** a JWT without
  `exp` would never expire; login hid a corrupt stored username behind a
  `401`; a failed dummy hash stayed cached; adapters imported messages from
  concrete use cases. Fixed in their own commit.
- **Request logging (#50):** a response that failed to serialize was logged
  twice (`200`, then `500`); an aborted request was logged with a status
  never sent; the body parsers ran before CORS, so the admin panel could not
  read the new `400`/`413`. Each fixed with a regression test.
- **Admin seed (#36):** the docs promised idempotency for any rerun, but a
  different name created a second admin; the 8-character boundary was not
  pinned.
- **Sort spec rule 5 (#120):** malformed stacks still took part in the new
  rule and were reported twice.
- The reviewers were wrong too: in #36 a finding that the seed skipped the
  72-byte password cap was rejected with evidence (the bcrypt hasher
  already enforces it). Findings are checked, not applied blindly.

**Tests, type checks and mutants**

- **Wrong library knowledge (§2 "Get and merge player progress"):** the AI
  expected the validation issue `uUID`; class-validator names it `uuid`.
  The e2e run caught it.
- **Incomplete tests (#120):** a first mutant run showed that removing one
  of the six neighbour directions survived the tests; a test was added.
- **Weak test (#19):** the AI tampered with a JWT's last character, which
  may hold only padding bits, so the test could pass for the wrong reason;
  it now changes the first character of the signature.
- **Unchecked array reads (#33):** strict type checking caught six in an
  e2e test.

**Comparing with the real code or the real system**

- **Diagrams (§2 "Backend D2 diagrams"):** the domain diagram showed
  `passwordHash` as private and a `toProps()` that does not exist, and
  missed `restore` and the `NewUser` factories. Found by checking the
  diagram against `src/domain/user/user.ts`.
- **Deployment (#144):** the fix added the panel's origin to `render.yaml`,
  but the Render service was created by hand and does not read that file
  (README, Render section): the live value lives in the Render dashboard, so
  the deploy had to be checked against it with a new preflight. A change in
  the repository is not proof that production changed.

**Tooling and agent mistakes**

- The AI's file tool turned the escape for U+212A into the invisible Kelvin
  sign, and a `sed` fix then dropped the backslash (#19). Found by checking
  the file's bytes.
- While undoing a mutant, the AI ran `git checkout` on a file and lost its
  own uncommitted change (#51). Since then mutants are restored from a copy.
- The AI said three existing tests would change; it was five (#19).
- Planned commit scopes that commitlint does not allow (`domain`,
  `application`, `config`) were caught by the commit hook.
- `npm audit fix --force` was proposed for the dev-tool vulnerabilities and
  rejected: it downgrades Jest 30 to 26 (§2 "Backend CI"; still open in
  #132).

### 3.3 Impact on productivity and quality

**Productivity.** Time was not measured against a manual baseline, so this
is the team's judgement, not a measurement. The AI made it possible to
deliver in about five weeks a backend with 86 production commits, a tested
API contract and about twice as many test lines as production lines added
over the project (17,399 against 8,485). Most of the gain came from
repetitive work: DTOs and validation, Prisma adapters, e2e and Pact set-up,
Testing API builders and documentation. The cost was review time: every
diff was read before its commit, and some tasks needed several review
rounds to close the reviewers' findings.

**Quality.** The AI on its own was not reliable: §3.2 lists security gaps,
wrong library knowledge and docs that did not match the code, all in code
that compiled and looked correct. Quality came from the checks around it:

- gate 1 plans approved by the team before any code;
- review of every diff before its commit;
- ESLint layer boundaries, no casts and no `instanceof` in the inner layers;
- strict TypeScript, commitlint and Prettier hooks;
- unit, e2e and Pact provider tests, with a mutant per rule;
- an independent review (Gentle AI and the `review` skill) at gate 4;
- a file-by-file audit of the whole backend (#121), whose findings became
  their own issues (#120, #122 to #127 and #129 to #132).

**Main lesson.** The AI is fast at producing code that looks finished, so
the risk is accepting it without checking. What worked was making every
claim checkable: tests that fail first, mutants that must be caught,
generated SQL read before committing, diagrams compared with the code and
deployed behaviour checked against the real system.
