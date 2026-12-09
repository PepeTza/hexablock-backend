/**
 * The outcome of an operation that can fail on a rule: the value, or why it
 * failed. Factories return it for untrusted input, so callers branch on `ok`
 * instead of catching an exception by its class (AGENTS.md §3, #62).
 */
export type Result<TValue, TError = string> =
  | { readonly ok: true; readonly value: TValue }
  | { readonly ok: false; readonly error: TError };

/** A successful result. */
export function ok<TValue>(value: TValue): Result<TValue, never> {
  return { ok: true, value };
}

/** A failed result. */
export function fail<TError>(error: TError): Result<never, TError> {
  return { ok: false, error };
}
