# Testing API (`test/builders/`)

Start here when you write or read a test. The rules are in
[`CONTRIBUTING.md` §5](../../CONTRIBUTING.md#5-tests) and the
[`aaa-test` skill](../../.claude/skills/aaa-test/SKILL.md).

Every test is built from three levels, each with one responsibility:

| Level | Answers | Lives in |
| --- | --- | --- |
| **Object Mother** | _Who_ or _what_ do we play with? | `<topic>/<name>-mother.ts` |
| **Testing API** | _How_ is the scenario set up and checked? | `<topic>/<name>-test-api.ts` |
| **Clean `it`** | _Which_ behaviour is protected? | `test/<layer>/...` (`*.spec.ts`, `*.e2e-spec.ts`) |

## Layout

- `<topic>/`: one folder per aggregate, use case or adapter, holding its
  Mother(s) and its Testing API. The spec imports only from here.
- `fakes/`: hand-written port fakes shared by several Testing APIs. A fake
  works (in memory) and is asked for its final state, never for the calls it
  received.

The client's [`test/builders/`](https://github.com/PepeTza/hexablock-client/tree/main/test/builders)
has worked examples (`finish-game/`, `merge-game/`).

## Topics

The backend specs migrate layer by layer (#112). Migrated so far:

- `leaderboard-entry/`: `BestResultMother` and `LeaderboardEntryTestAPI`
  for the `LeaderboardEntry` entity (RN-43, #100).

## Not migrated yet (#112)

The flat files in this folder predate the three-level structure:

- Builders: `access-log-test-builder.ts`, `auth-test-builder.ts`,
  `body-parser-error-test-builder.ts`, `database-schema-test-builder.ts`,
  `jwt-auth-guard-test-builder.ts`, `leaderboard-e2e-builder.ts`,
  `leaderboard-test-builder.ts`, `level-test-builder.ts`,
  `pact-provider-e2e-builder.ts`, `progress-test-builder.ts`,
  `score-test-builder.ts`, `seed-admin-test-builder.ts`,
  `seed-config-test-builder.ts`.
- Mothers: `fit-level-spec-mother.ts`, `leaderboard-entry-mother.ts`,
  `pact-contract-mother.ts`, `player-progress-mother.ts`,
  `score-claim-mother.ts`, `sort-level-spec-mother.ts`.
- Fakes: `port-fakes.ts`.

Each layer's migration moves the files it uses into a topic folder or
`fakes/`; until then, do not add new flat files.
