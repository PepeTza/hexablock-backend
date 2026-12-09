import type { GameId } from './game-id';

/** What the server needs to know about a game; rules ask for these, never for a name. */
export interface GameTraits {
  /** Played by levels (Hexa Fit, Hexa Sort); the others are endless. */
  readonly hasLevels: boolean;
  /** Its games start from a seed (RN-05); Hexa Fit has no randomness. */
  readonly usesSeed: boolean;
  /** Its levels award 1–3 stars (RN-25); Hexa Sort awards none. */
  readonly awardsStars: boolean;
}

/**
 * The one catalog of game traits (RNF-01, OCP). A `Record` over every
 * `GameId`, so a new game does not compile until its traits are filled in.
 */
export const GAME_TRAITS: Readonly<Record<GameId, GameTraits>> = {
  'hexa-lines': { hasLevels: false, usesSeed: true, awardsStars: false },
  'hexa-fit': { hasLevels: true, usesSeed: false, awardsStars: true },
  'hexa-sort': { hasLevels: true, usesSeed: true, awardsStars: false },
  'hexa-merge': { hasLevels: false, usesSeed: true, awardsStars: false },
};

/** `true` when every level of this game is published with a seed config. */
export function levelsUseSeed(gameId: GameId): boolean {
  const traits = GAME_TRAITS[gameId];
  return traits.hasLevels && traits.usesSeed;
}
