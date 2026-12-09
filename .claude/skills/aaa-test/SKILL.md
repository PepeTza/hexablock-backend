---
name: aaa-test
description: Write tests the way HexaBlock Suite requires: three levels (Object Mother, Testing API, clean it), should_<result>_when_<condition> names, Given / When / Then, hand-written fakes for ports and a fixed seed. Use whenever you propose or write a test, in gate 1 (the list of cases) and in gate 2 (the code).
---

# AAA tests (three levels)

Rules from `CONTRIBUTING.md` §5 and `AGENTS.md` §4.

## Propose before writing

In the gate 1 plan, list every case as
`should_<expected result>_when_<condition>` with one plain-language line saying
what it protects. The team approves the list before you write the tests.

## Where the test goes (The Test Boundary)

- Client: under `test/` outside `src/`, mirroring the layer
  (`test/domain/variants/hexa-merge/hexa-merge-game.test.ts`,
  `test/application/use-cases/...`, `test/adapters/presentation/...`).
- Mothers and Testing APIs live in `test/builders/<aggregate-or-use-case>/`
  (`@test/builders/...`); shared port fakes in `test/builders/fakes/`;
  `test/builders/README.md` is the entry point. Production code in `src/`
  never imports `test/` (enforced by ESLint).
- Do not write React Native UI component tests; test presentation logic
  through pure presenters in `test/adapters/presentation/`.
- Test observable behaviour at the aggregate/session (`GameEngine`,
  `LevelBuilder`), use-case, aspect, and presenter levels rather than isolated
  value objects.
- Backend: `*.spec.ts` under `test/` outside `src/`, mirroring the layer
  (`test/application/use-cases/login.use-case.spec.ts`,
  `test/architecture/eslint-boundaries.spec.ts`); shared fakes and builders in
  `test/builders/` (`auth-test-builder.ts`, `port-fakes.ts`). End-to-end tests
  stay in `test/*.e2e-spec.ts`.

## Shape of a test: three levels

Each level has one responsibility (SRP). Full rules: `CONTRIBUTING.md` §5.

1. **Object Mother, the actors.** One per aggregate (or shared value object or
   input), never for an entity inside an aggregate. `static` actors take
   primitive `overrides` and return `XMother.build(...)`; `build` is
   `private static`, the only assembler, and throws on an invalid actor.
   A neutral default actor (`aFinishedGame`) hides what the test does not care
   about (variant, geometry, score); a named actor (`aSortVictory`) exists only
   when that datum is the test's condition.
2. **Testing API, the scenario.** Instance methods returning `this`. It owns
   the hand-written fakes and every `new` of production code. `given…()` only
   records conditions in primitives; `when…()` calls the Mother
   (`XMother[this.kind](this.data)`), wires the fakes and runs the system under
   test; `then…()` holds the `expect` calls, checks final state (not calls) and
   failures by error type.
3. **The clean `it`.** Ubiquitous language only: no `new` of production code,
   no `expect`, no `jest.fn`, no technical ids.

```ts
// test/builders/finish-game/finished-game-mother.ts
export class FinishedGameMother {
  static aFinishedGame(overrides: FinishedGameOverrides = {}): FinishedGameSummary {
    return FinishedGameMother.build({ gameId: 'hexa-lines', reason: 'defeat', ...overrides });
  }

  private static build(data: BuildData): FinishedGameSummary {
    // fill defaults, throw on an invalid actor
  }
}

// test/builders/finish-game/finish-game-test-api.ts
export class FinishGameTestAPI {
  private readonly scoreQueue = new InMemoryScoreSubmissionQueue();
  private gameKind: GameKind = 'aFinishedGame';
  private loggedIn = false;

  givenALoggedInPlayer(): this {
    this.loggedIn = true;
    return this;
  }

  async whenTheGameFinishes(): Promise<this> {
    this.finishedGame = FinishedGameMother[this.gameKind](this.gameData);
    // new FinishGameUseCase({ ...fakes }), execute, keep the result
    return this;
  }

  thenTheScoreIsQueuedForSubmission(): this {
    expect(this.scoreQueue.scores()).toEqual([this.finishedGame]);
    return this;
  }
}

// test/application/use-cases/finish-game.test.ts
it('should_enqueue_score_submission_when_player_has_active_session', async () => {
  // Given
  const api = new FinishGameTestAPI().givenALoggedInPlayer();

  // When
  await api.whenTheGameFinishes();

  // Then
  api.thenTheScoreIsQueuedForSubmission();
});
```

One behaviour per test; `it.each` is fine when each row is one behaviour and
the body stays clean.

## Isolation

- Domain and use-case tests run **without UI, network or database**.
- Replace every port (`IProgressRepository`, `ILevelRepository`, ...) with a
  small hand-written fake owned by the Testing API (shared ones in
  `test/builders/fakes/`), not with the real adapter or a generated mock.
- Anything random takes a **fixed seed** through the injected random source,
  so the test gives the same result every run.

## Coverage and bugs

- Domain and use cases must stay at **≥ 80 %**; CI fails below that.
- A bug fix includes a test that fails without the fix.
- Never delete, skip or weaken an existing test to make CI pass; ask first.
