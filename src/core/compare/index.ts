import type { MatchContext, MatchError } from '../types.js'

/**
 * The "set of functions" behind getMatchErrors: each comparer claims a kind of
 * expected value (asymmetric matcher, nested object, RegExp, custom syntax, …)
 * and returns the errors for that location.
 *
 * getMatchErrors tries comparers in order; the first whose `test` returns true
 * handles the value. Custom syntax from src/syntax plugs in here.
 */
export interface Comparer {
  name: string
  test(expected: unknown): boolean
  compare(actual: unknown, expected: unknown, ctx: MatchContext): MatchError[]
}

// TODO: move the inline branches of getMatchErrors.compareValue into
// individual comparers once the custom syntax is defined.
export const comparers: Comparer[] = []
