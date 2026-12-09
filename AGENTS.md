# AGENTS.md

Rules for any AI coding agent (Claude Code, Codex, Copilot agent, etc.)
working in this repository. Humans should read it too: it describes how we
work with agents.

## 1. Project context

HexaBlock Suite is a semester project: four hex-board puzzle games
(Hexa Lines, Hexa Fit, Hexa Sort, Hexa Merge) built on **one generic engine**,
with a NestJS backend and an admin web panel.

- Client repo: https://github.com/PepeTza/hexablock-client
- Backend repo: https://github.com/PepeTza/hexablock-backend

What is evaluated is not only that the games work, but that the design applies
generic programming, SOLID, Clean Architecture, GoF patterns and AOP, and
that **the team can explain every line**. Optimise for clarity and
explainability over cleverness.

### This repository: backend

- NestJS + TypeScript API and PostgreSQL (Supabase). The admin web panel
  lives in the client repo and uses this API.
- The API contract is [`docs/api-contracts.md`](./docs/api-contracts.md).
  Do not change an endpoint, DTO or error code without updating that file in
  the same PR and getting approval: the mobile client depends on it.
- Game rules, use cases and the domain model live in the client repo:
  [`docs/`](https://github.com/PepeTza/hexablock-client/tree/main/docs).
- Published levels are immutable: never write code or migrations that update
  or delete them.
- Passwords are always hashed; secrets come only from environment variables.
- Commands (run from the repository root, Node 22.13 or newer, Docker for the
  local database):
  - `npm install`: installs dependencies, generates the Prisma client and
    activates the git hooks.
  - `npm run db:up` / `npm run db:down`: start or stop the disposable
    PostgreSQL 16 of `docker-compose.yml` (host port 5433).
  - `npm run start:dev`: run the API with reload; needs a `.env` copied from
    `.env.example`.
  - `npm run lint`: ESLint, no warnings allowed.
  - `npm run format:check` / `npm run format`: check or apply Prettier.
  - `npm run typecheck`: TypeScript in strict mode, no emit.
  - `npm test` / `npm run test:coverage`: unit tests (`test/**/*.spec.ts`,
    outside `src/`); coverage must stay at 80 % or more in `src/domain` and
    `src/application` once those folders exist.
  - `npm run test:e2e`: end-to-end tests (`test/*.e2e-spec.ts`) against the
    database of `npm run db:up`, or `TEST_DATABASE_URL` in CI. A Jest global
    setup applies the pending migrations first. It includes the Pact
    provider check (`test/pact/`), which verifies the client's contract
    file, copied unchanged from the client's `pacts/` (decision 13).
  - `npx prisma migrate dev --name <change>`: create and apply a new
    migration after changing `prisma/schema.prisma`. Never edit an applied
    migration; add a new one (data-model §7).
  - `npx prisma migrate deploy`: apply the committed migrations (CI and
    deployment). `npx prisma migrate status`: check what is applied.
  - Partial unique indexes (data-model §5) are written by hand at the end of
    the migration that needs them; Prisma keeps them in later migrations.

## 2. Workflow: the harness

Every task follows [`harness/`](./harness/README.md). In short:

1. **Plan first.** Before writing code, read the relevant docs and files,
   then answer with the current state, the plan file by file, the design and
   any new concepts explained, the test cases, what is out of scope and your
   confidence. **Stop and wait for approval.**
2. **Build** only what was approved. If the plan has to change, stop and ask.
3. **Commit** only after the human approves the diff and the message.
   Current mode: **approval per commit**. The team may later switch to
   approval per push by editing this line.
4. **Done:** run the checklist, update `harness/phase-log.md`, add an
   `AI_USAGE.md` entry if significant, and write a short "How it works"
   summary for the PR.

## 3. What you may decide, what you must ask, what you must never do

### You may decide on your own

- Names and structure of private helpers inside the files of the task.
- Small refactors inside the files you are already changing for the task,
  as long as they do not change behaviour. Mention them in the PR.
- Adding tests, fixing lint and type errors you introduced.

### You must ask first

- Anything that changes a documented decision: architecture, layers, patterns,
  generic type parameters and their constraints, public interfaces of the
  domain. Once approved, write it back in plan §7 and architecture §10 in the
  same PR (`CONTRIBUTING.md` §3).
- Adding, removing or upgrading a dependency.
- Changing the API contract (`docs/api-contracts.md`) or the database schema.
- Interpreting or deviating from a business rule (RN-xx) or a use case
  (CU-xx), or when two documents disagree.
- Work outside the scope of the task, including "while I was here" fixes.
- Deleting or weakening existing tests.

### You must never

- Commit or push without explicit approval; push to `main`; force-push
  (except `--force-with-lease` on your own task branch when asked).
- Bypass hooks (`--no-verify`) or disable, skip or delete tests to make CI pass.
- Modify Git remotes, branch protection or repository settings.
- Commit secrets, `.env` files, tokens or build artifacts.
- Modify the other repository from this one. If the contract between them must
  change, stop and report it.
- Use `any`, `@ts-ignore` or `eslint-disable` to silence an error without the
  human's approval and a comment explaining why.
- Use type assertions / casts (`as SomeType`, `<SomeType>value`, except
  `as const`) or non-null assertions (`value!`) in production code — enforced
  by ESLint. Use generics, polymorphism, or narrowing (`typeof`, explicit
  `undefined` checks) instead.
- Use `instanceof` in `src/domain/` or `src/application/` — enforced by ESLint
  with no exceptions; use polymorphism or `Result` values
  (`src/domain/shared/result.ts`) instead. An entity reads input from a
  player with `parse`, which returns a `Result`, and trusted input (stored
  data) with `create`, which throws (#62). `instanceof` is allowed only in
  `src/adapters/` and `src/frameworks/` to translate NestJS and Prisma
  exceptions.
- Put business rules in UI components, screens or HTTP controllers.

## 4. Code rules (summary)

The full rules are in [`CONTRIBUTING.md`](./CONTRIBUTING.md).

- TypeScript strict. English for code, comments and docs. Use the terms of the
  [glossary](https://github.com/PepeTza/hexablock-client/blob/main/docs/glossary.md).
- Dependency rule: inner layers never import outer ones. The domain and the
  application layer have no framework, UI, storage or network imports; both
  import only relative paths (enforced by ESLint).
- Design for change (`CONTRIBUTING.md` §4): never assume a requirement will
  not change. Values from the game rules or the statement (board size and
  shape, limits, counts, formulas) are data, not scattered constants.
- Randomness always goes through an injected, seedable random source, so
  tests are deterministic — `Math.random` is banned in production code by
  ESLint.
- Tests (`CONTRIBUTING.md` §5): live outside `src/` under `test/` (never
  imported from `src/`), are written in three levels (Object Mother, Testing
  API, clean `it`; start at `test/builders/README.md`), test observable
  behaviour at the use-case, aggregate, domain-policy and adapter levels (no
  isolated value-object tests), named `should_<result>_when_<condition>` with
  Given / When / Then. You propose the test cases in the plan, with one
  plain-language line per case saying what it protects; the team approves the
  list before you write them.
- When you introduce a pattern, name it in the class doc comment
  (e.g. `/** Strategy: ... */`) so it can be found and explained.
- When you use a non-trivial algorithm or an external source, cite it in a
  comment or in the docs.

## 5. Commits and AI traceability

- Conventional Commits in English, with the scopes in `CONTRIBUTING.md` §2.
- Every commit with AI-generated content carries the footer
  `AI-Assisted: <tool> (<model>)`.
- Corrections a human makes to that output go in a **separate commit**
  without the footer.
- Small, frequent commits: one logical change each.

## 6. Communication with the team

- The team may talk to you in Spanish; everything written to the repository
  is in English.
- Explain concepts the first time they appear, briefly and in plain language.
- If you are unsure, say so and ask. Do not guess requirements.

## 7. Skills

Step-by-step guides for repetitive tasks, in `.claude/skills/<name>/SKILL.md`.
Claude Code loads them automatically; any other agent must read the one that
fits the task before starting. They add detail to these rules; they never
override them.

| Skill | Use it when |
|---|---|
| [`harness-task`](./.claude/skills/harness-task/SKILL.md) | Starting any task from its issue (gate 1) |
| [`aaa-test`](./.claude/skills/aaa-test/SKILL.md) | Proposing or writing any test |
| [`api-endpoint`](./.claude/skills/api-endpoint/SKILL.md) | Implementing or changing an endpoint |
| [`log-ai-usage`](./.claude/skills/log-ai-usage/SKILL.md) | Gate 4, before opening the pull request |
| [`review`](./.claude/skills/review/SKILL.md) | Gate 4 or PR review: impartial second-opinion check (architecture, design for change, contracts, tests, scope) |
| [`pr-review`](./.claude/skills/pr-review/SKILL.md) | Reviewing a teammate's PR as a whole: drafts one review comment in the team's fixed format (applies `review`) |

`harness-task`, `aaa-test`, `log-ai-usage`, `review` and `pr-review` (with
their read-only subagents in [`.claude/agents/`](./.claude/agents/)) are
shared with the client repository: whoever changes one updates the other
copy the same day.
