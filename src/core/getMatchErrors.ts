import { isAsymmetricMatcher, describeAsymmetric } from './asymmetric.js'
import { comparers } from './compare/index.js'
import type { MatchContext, MatchError, MatchPath, VinExpected } from './types.js'

export interface GetMatchErrorsOptions {
  /**
   * Leaf equality. Inside the matcher this is Vitest's `this.equals` (with the
   * user's custom testers), so behaviour matches the rest of expect().
   */
  equals?: (a: unknown, b: unknown) => boolean
}

/**
 * Core of toVinMatch: walk `expected` and collect every place `subject`
 * doesn't match. Empty array = match.
 *
 * Semantics (scaffold — confirm, see NOTES.md):
 *  - Subset matching like toMatchObject: only keys in `expected` are checked.
 *  - Numeric keys index into arrays, so `{ 7: true }` checks only settings[7].
 *  - Asymmetric matchers (expect.anything(), expect.any(X), …) are delegated to.
 *  - All errors are collected, not just the first.
 */
export function getMatchErrors(
  subject: unknown,
  expected: VinExpected,
  options: GetMatchErrorsOptions = {},
): MatchError[] {
  const ctx: MatchContext = { path: [], equals: options.equals ?? fallbackEquals }
  return compareObject(subject, expected, ctx)
}

function compareObject(actual: unknown, expected: VinExpected, ctx: MatchContext): MatchError[] {
  if (typeof actual !== 'object' || actual === null) {
    return [{ kind: 'not-an-object', path: ctx.path, expected, actual }]
  }

  const errors: MatchError[] = []
  for (const key of Object.keys(expected)) {
    const path = [...ctx.path, toPathKey(actual, key)]
    const expectedValue = expected[key]
    if (!(key in actual) && expectedValue !== undefined && !isAsymmetricMatcher(expectedValue)) {
      // Report at the leaf (users.email), remembering where it went missing (users).
      errors.push(...collectMissing(expectedValue, path, path))
      continue
    }
    const actualValue = (actual as Record<string, unknown>)[key]
    errors.push(...compareValue(actualValue, expectedValue, { ...ctx, path }))
  }
  return errors
}

function compareValue(actual: unknown, expected: unknown, ctx: MatchContext): MatchError[] {
  // 1. Pluggable comparers (custom syntax lands here first).
  for (const comparer of comparers) {
    if (comparer.test(expected)) return comparer.compare(actual, expected, ctx)
  }

  // 2. Vitest asymmetric matchers.
  if (isAsymmetricMatcher(expected)) {
    return expected.asymmetricMatch(actual)
      ? []
      : [{ kind: 'asymmetric-failed', path: ctx.path, expected: describeAsymmetric(expected), actual }]
  }

  // 3. Nested plain objects / arrays → recurse (subset semantics).
  if (isWalkable(expected)) {
    if (typeof actual !== 'object' || actual === null) {
      return [{ kind: 'type-mismatch', path: ctx.path, expected, actual }]
    }
    return compareObject(actual, expected as VinExpected, ctx)
  }

  // 4. Leaves.
  return ctx.equals(actual, expected)
    ? []
    : [{ kind: 'not-equal', path: ctx.path, expected, actual }]
}

/** Every expected leaf under a missing key becomes one "was undefined" error. */
function collectMissing(expected: unknown, path: MatchPath, missingAt: MatchPath): MatchError[] {
  if (isWalkable(expected) && !isAsymmetricMatcher(expected)) {
    const entries = Object.entries(expected as VinExpected)
    if (entries.length > 0) {
      return entries.flatMap(([key, value]) => collectMissing(value, [...path, toPathKey({}, key)], missingAt))
    }
  }
  const shown = isAsymmetricMatcher(expected) ? describeAsymmetric(expected) : expected
  return [{ kind: 'missing-key', path, expected: shown, actual: undefined, missingAt }]
}

/** Plain objects and arrays get walked; Dates, Maps, class instances etc. are leaves for now. */
function isWalkable(value: unknown): boolean {
  if (Array.isArray(value)) return true
  if (typeof value !== 'object' || value === null) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

/** Numeric keys become numbers so paths print as settings[7] (arrays or numeric-keyed records). */
function toPathKey(_container: object, key: string): string | number {
  return /^\d+$/.test(key) ? Number(key) : key
}

/** Used only when getMatchErrors runs outside expect(); the matcher passes this.equals. */
function fallbackEquals(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime()
  if (a instanceof RegExp && b instanceof RegExp) return a.toString() === b.toString()
  return false
}

/** users.email, settings[7], ['weird key'] */
export function formatPath(path: MatchPath): string {
  if (path.length === 0) return '(root)'
  return path
    .map((key, i) => {
      if (typeof key === 'number') return `[${key}]`
      if (/^[A-Za-z_$][\w$]*$/.test(key)) return i === 0 ? key : `.${key}`
      return `[${JSON.stringify(key)}]`
    })
    .join('')
}
