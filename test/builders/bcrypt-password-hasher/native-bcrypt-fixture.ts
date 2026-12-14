import type * as bcrypt from 'bcrypt';

let nextFailure: Error | undefined;

// Substitute only the imported function for the one native failure scenario.
jest.mock('bcrypt', () => {
  const actual = jest.requireActual<typeof bcrypt>('bcrypt');
  return {
    ...actual,
    hash: (password: string, rounds: number): Promise<string> => {
      const failure = nextFailure;
      nextFailure = undefined;
      return failure === undefined
        ? actual.hash(password, rounds)
        : Promise.reject(failure);
    },
  };
});

export function failTheNextNativeHash(error: Error | undefined): void {
  nextFailure = error;
}
