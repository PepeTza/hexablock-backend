/** A board config in primitives, as a request or a stored row carries it. */
export interface BoardConfigData {
  readonly radius: unknown;
}

/** Primitive overrides for a board config actor. */
export interface BoardConfigOverrides {
  readonly radius?: unknown;
}

/** The actors of this Mother, so a Testing API can pick one by name. */
export type BoardConfigKind = 'aStandardBoard' | 'aLargerBoard';

/**
 * Object Mother: the board sizes of an endless game (#47), as the raw radius
 * `BoardConfig.parse` or `BoardConfig.create` receives. The actor may break
 * the rule on purpose (a decimal, a string, nothing): the domain, not the
 * Mother, decides.
 */
export class BoardConfigMother {
  /** The board of radius 2 the project statement requires. */
  static aStandardBoard(overrides: BoardConfigOverrides = {}): BoardConfigData {
    return BoardConfigMother.build({ radius: 2, ...overrides });
  }

  /** A board the admin enlarged to radius 3. */
  static aLargerBoard(overrides: BoardConfigOverrides = {}): BoardConfigData {
    return BoardConfigMother.build({ radius: 3, ...overrides });
  }

  /** The only assembler; it fills nothing the actors did not say. */
  private static build(data: BoardConfigData): BoardConfigData {
    return { ...data };
  }
}
