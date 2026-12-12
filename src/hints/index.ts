import type { MatchError } from '../core/types.js'

/**
 * Hint generators look at an error (and the actual subject) and attach
 * suggestions. Ideas to implement — confirm which ones you want (NOTES.md):
 *  - [done] missing key with a near-miss sibling key → "did you mean `user`?"
 *  - [done] "7" vs 7 → "same value, different type (string vs number)"
 *  - [done] index past end of array → "the array only has 6 items"
 *  - case-only string difference → "differs only by case"
 *  - array value present at a neighbouring index → "found at [6], off by one?"
 */
export type HintGenerator = (error: MatchError, subject: unknown) => string | undefined

export const hintGenerators: HintGenerator[] = [
  // Expected users.email, subject has `user` not `users` → did you mean `user`?
  (error, subject) => {
    if (error.kind !== 'missing-key') return undefined
    const missingPath = error.missingAt ?? error.path
    const missingKey = missingPath.at(-1)
    if (typeof missingKey !== 'string') return undefined
    const parent = getAtPath(subject, missingPath.slice(0, -1))
    if (typeof parent !== 'object' || parent === null || Array.isArray(parent)) return undefined
    const suggestion = closestKey(missingKey, Object.keys(parent))
    if (!suggestion) return undefined
    return `The \`${missingKey}\` key doesn't exist but \`${suggestion}\` does. Did you mean \`${suggestion}\`?`
  },
  // settings[7] expected, but the array only has 6 items.
  (error, subject) => {
    const missingPath = error.missingAt ?? error.path
    const index = missingPath.at(-1)
    if (typeof index !== 'number') return undefined
    const parent = getAtPath(subject, missingPath.slice(0, -1))
    if (!Array.isArray(parent) || index < parent.length) return undefined
    const n = parent.length
    return `the array only has ${n} item${n === 1 ? '' : 's'} (last index is ${n - 1})`
  },
  // "7" vs 7: same printed value, different type.
  (error) => {
    if (error.kind !== 'not-equal') return undefined
    const a = error.actual
    const e = error.expected
    if (typeof a !== typeof e && String(a) === String(e)) {
      return `same value but different type (expected ${typeof e}, got ${typeof a})`
    }
    return undefined
  },
]

export function addHints(errors: MatchError[], subject: unknown): MatchError[] {
  return errors.map((error) => {
    const hints = hintGenerators
      .map((generate) => generate(error, subject))
      .filter((text): text is string => Boolean(text))
      .map((text) => ({ text }))
    return hints.length ? { ...error, hints: [...(error.hints ?? []), ...hints] } : error
  })
}

function getAtPath(root: unknown, path: ReadonlyArray<string | number>): unknown {
  let current = root
  for (const key of path) {
    if (typeof current !== 'object' || current === null) return undefined
    current = (current as Record<string | number, unknown>)[key]
  }
  return current
}

/**
 * Best near-miss for a mistyped key: same ignoring case, or a small edit
 * distance (user/users, userId/userID, emial/email). Undefined if nothing is close.
 */
function closestKey(wanted: string, keys: string[]): string | undefined {
  const lower = wanted.toLowerCase()
  const caseMatch = keys.find((k) => k.toLowerCase() === lower)
  if (caseMatch) return caseMatch
  const maxDistance = wanted.length <= 4 ? 1 : 2
  let best: { key: string; distance: number } | undefined
  for (const key of keys) {
    const distance = editDistance(lower, key.toLowerCase())
    if (distance <= maxDistance && (!best || distance < best.distance)) best = { key, distance }
  }
  return best?.key
}

/** Damerau-Levenshtein (optimal string alignment): counts adjacent swaps (emial → email) as 1. */
function editDistance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  )
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let v = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, d[i - 2]![j - 2]! + 1)
      d[i]![j] = v
    }
  }
  return d[a.length]![b.length]!
}
