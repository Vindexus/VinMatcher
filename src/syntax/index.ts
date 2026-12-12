/**
 * Placeholder for the custom syntax you kept reaching for while testing.
 * TODO (NOTES.md, open question 1): list the patterns.
 *
 * Two ways to implement each piece of syntax — decide per case:
 *  A) As a Comparer (src/core/compare) that getMatchErrors recognises,
 *     e.g. a special string or key form. Only works inside toVinMatch.
 *  B) As a custom asymmetric matcher (extend AsymmetricMatcher from
 *     @vitest/expect, or register via expect.extend). Also works inside
 *     toEqual / toHaveBeenCalledWith, and getMatchErrors already
 *     delegates to asymmetric matchers, so no extra wiring.
 */
export {}
