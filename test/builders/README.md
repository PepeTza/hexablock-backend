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

- `<topic>/`: one folder per aggregate, use case, adapter, framework or E2E
  area, holding its Mother(s) and its Testing API. The spec imports only from
  here.
- `fakes/`: hand-written port fakes shared by several Testing APIs
  (`InMemoryBoardConfigStore`, `InMemoryLevelRepository`, auth fakes, and
  application-error assertions). A fake works in memory and is checked
  through its final state, never through calls it received.

The client's [`test/builders/`](https://github.com/PepeTza/hexablock-client/tree/main/test/builders)
has worked examples (`finish-game/`, `merge-game/`).

## Topics

Every backend spec — domain (#118), application, adapters, frameworks, E2E and
Pact (#112) — follows the three levels:

| Topic | Mother | Testing API | Spec |
| --- | --- | --- | --- |
| `leaderboard-entry/` | `BestResultMother` | `LeaderboardEntryTestAPI` | `leaderboard/leaderboard-entry` (#100) |
| `leaderboard-table/` | `LevelIdMother` | `LeaderboardTableTestAPI` | `leaderboard/leaderboard-table` |
| `game-catalog/` | — | `GameCatalogTestAPI` | `game/game-catalog` |
| `seed-scope/` | — | `SeedScopeTestAPI` | `seed/seed-scope` |
| `user/` | `UserMother` | `UserTestAPI` | `user/user` (also `Username`) |
| `player-progress/` | `PlayerProgressMother` | `PlayerProgressTestAPI` | `progress/player-progress` |
| `score-claim/` | `ScoreClaimMother` | `ScoreClaimTestAPI` | `score/score-claim` |
| `plausibility/` | (reuses `ScoreClaimMother`) | `PlausibilityTestAPI` | `score/plausibility-policy` |
| `fit-level-spec/` | `FitLevelSpecMother` | `FitSpecValidatorTestAPI` | `level/fit-spec-v1-validator` |
| `sort-level-spec/` | `SortLevelSpecMother` | `SortSpecValidatorTestAPI`, `SortBoardTestAPI` | `level/sort-spec-v1-validator`, `level/sort-board` (#47) |
| `level-spec-validators/` | `LevelSpecValidatorMother` | `LevelSpecValidatorsTestAPI` | `level/level-spec-validator` |
| `board-config/` | `BoardConfigMother`, `BoardConfigRowMother` | `BoardConfigUseCasesTestAPI`, `PrismaBoardConfigStoreTestAPI` | `get-board-config` and `configure-board` use cases, `prisma-board-config-store` (#47) |
| `account/` | `UserMother` | `AccountTestAPI` | register, login, refresh-token use cases (#112) |
| `seed-admin/` | `UserMother` | `SeedAdminTestAPI` | `seed-admin` use case (#112) |
| `seed-settings/` | `SeedConfigMother`, `SeedConfigRowMother` | `SeedSettingsTestAPI`, `PrismaSeedConfigStoreTestAPI` | get and configure seed use cases, Prisma seed config row mapping (#112) |
| `health-check/` | — | `HealthCheckTestAPI` | `check-health` use case (#112) |
| `progress-sync/` | `PlayerProgressMother` | `ProgressTestAPI` | get and sync progress use cases (#112) |
| `level-catalog/` | `SortLevelSpecMother` | `LevelCatalogTestAPI` | list and publish levels use cases (#112) |
| `score-submission/` | `ScoreClaimMother` | `ScoreSubmissionTestAPI` | `submit-score` use case (#112) |
| `leaderboard/` | `LeaderboardEntryMother` | `LeaderboardTestAPI` | `get-leaderboard` use case (#112) |
| `jwt-auth-guard/` | `TokenClaimsMother` | `JwtAuthGuardTestAPI` | HTTP authentication guard |
| `roles-guard/` | (reuses `TokenClaimsMother`) | `RolesGuardTestAPI` | HTTP authorization guard |
| `error-response/` | `ErrorResponseMother` | `ErrorResponseTestAPI` | HTTP error translation |
| `validation-exception/` | `ValidationErrorMother` | `ValidationExceptionTestAPI` | HTTP validation details |
| `prisma-database-probe/` | — | `PrismaDatabaseProbeTestAPI` | database probe |
| `prisma-level-repository/` | — | `PrismaLevelRepositoryTestAPI` | game-scoped level queries |
| `prisma-progress-repository/` | `ProgressRowMother` | `PrismaProgressRepositoryTestAPI` | stored progress and transaction ordering |
| `prisma-score-repository/` | `ScoreRowMother` | `PrismaScoreRepositoryTestAPI` | stored submissions, rankings and locks |
| `prisma-user-repository/` | (reuses `UserMother`) | `PrismaUserRepositoryTestAPI` | user storage and retrieval |
| `bcrypt-password-hasher/` | — | `BcryptPasswordHasherTestAPI` | real bcrypt hashing, comparison and retry |
| `jwt-token-service/` | (reuses `TokenClaimsMother`) | `JwtTokenServiceTestAPI` | real JWT signing and verification |
| `access-log/` | `AccessLogRequestMother` | `AccessLogTestAPI` | request ID timing, exception filter and logging interceptor |
| `body-parser-errors/` | `BodyParserErrorMother` | `BodyParserErrorsTestAPI` | Express parser error translation |
| `environment/` | `EnvironmentVariablesMother` | `EnvironmentTestAPI` | startup environment validation |
| `admin-seed-env/` | `AdminSeedEnvironmentMother` | `AdminSeedEnvironmentTestAPI` | admin seed configuration |
| `pg-pool-options/` | — | `PgPoolOptionsTestAPI` | database pool connection options |
| `health-e2e/` | — | `HealthE2eTestAPI` | `health` E2E |
| `cors-e2e/` | — | `CorsE2eTestAPI` | `cors` E2E |
| `swagger-e2e/` | — | `SwaggerE2eTestAPI` | `swagger` E2E |
| `validation-e2e/` | `ValidationPayloadMother` | `ValidationE2eTestAPI` | `validation` E2E |
| `errors-e2e/` | — | `ErrorsE2eTestAPI` (with `AccessLogSpy`) | `errors` E2E |
| `database-schema/` | — | `DatabaseSchemaTestAPI`, `DatabaseSchemaConnection` | `database-schema` E2E |
| `auth-e2e/` | `AuthCredentialsMother` | `AuthE2eTestAPI` | `auth` E2E |
| `board-config-e2e/` | `BoardConfigPayloadMother` | `BoardConfigE2eTestAPI` | `board-config` E2E |
| `seed-config-e2e/` | `SeedConfigPayloadMother` | `SeedConfigE2eTestAPI` | `seed-config` E2E |
| `levels-e2e/` | `LevelPublishPayloadMother` | `LevelsE2eTestAPI` | `levels` E2E |
| `progress-e2e/` | `ProgressPayloadMother` | `ProgressE2eTestAPI` | `progress` E2E |
| `scores-e2e/` | `ScoreSubmissionPayloadMother` | `ScoresE2eTestAPI` | `scores` E2E |
| `leaderboard-e2e/` | — | `LeaderboardE2eTestAPI` | `leaderboard` E2E |
| `pact-provider/` | `PactContractMother` | `PactProviderTestAPI` | `pact/client-contract` E2E |

The validator Mothers can build deliberately malformed specs (wrong JSON
types, missing keys, non-objects), because refusing malformed JSON is what
the validators are for; their doc comments say so.

## Remaining builder areas

All unit, E2E and Pact suites now live in topic folders or `fakes/` (#112).
Do not add new flat files to this folder.
