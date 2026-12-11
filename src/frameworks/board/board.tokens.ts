// Injection key of the board config port. Exported by `BoardConfigModule`,
// so the scores module reads the same store for the plausibility check (#47).
export const BOARD_CONFIG_STORE = Symbol('IBoardConfigStore');
