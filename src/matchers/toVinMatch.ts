import type { MatcherState } from 'vitest'
import { getMatchErrors } from '../core/getMatchErrors.js'
import type { VinExpected } from '../core/types.js'
import { formatErrors } from '../format/formatErrors.js'
import { addHints } from '../hints/index.js'

interface ExpectationResult {
  pass: boolean
  message: () => string
  actual?: unknown
  expected?: unknown
}

export function toVinMatch(this: MatcherState, received: unknown, expected: VinExpected): ExpectationResult {
  const errors = addHints(
    getMatchErrors(received, expected, {
      // Vitest's equality: understands asymmetric matchers + user's custom testers.
      equals: (a, b) => this.equals(a, b, this.customTesters),
    }),
    received,
  )
  const pass = errors.length === 0

  return {
    pass,
    message: () =>
      pass
        ? // Only shown for expect(x).not.toVinMatch(...)
          `Expected subject not to match, but it did:\n${this.utils.stringify(expected)}`
        : formatErrors(errors, { print: (v) => this.utils.stringify(v) }),
    // Providing these lets Vitest/IDEs also show a diff under our message.
    actual: received,
    expected,
  }
}
