/** What toVinMatch / getMatchErrors accept as the "thing to match against". */
export type VinExpected = Record<string | number, unknown>

/** Location of a mismatch inside the subject, e.g. ['user', 'roles', 0] → user.roles[0] */
export type MatchPath = ReadonlyArray<string | number>

/** Why a single location failed to match. Extend as new syntax/comparers are added. */
export type MatchErrorKind =
  | 'missing-key' // expected key not present on subject
  | 'not-equal' // leaf values differ
  | 'type-mismatch' // e.g. expected object, got string
  | 'asymmetric-failed' // expect.anything(), expect.any(), etc. returned false
  | 'not-an-object' // subject (or nested value) can't be walked
  | 'custom' // reserved for custom syntax in src/syntax

export interface MatchError {
  kind: MatchErrorKind
  path: MatchPath
  expected: unknown
  actual: unknown
  /**
   * For missing keys: the first path segment that doesn't exist on the subject.
   * e.g. expected users.email but subject has no `users` → missingAt = ['users'].
   */
  missingAt?: MatchPath
  /** Short human description, optional — formatErrors can derive one from kind. */
  message?: string
  /** Suggestions attached by hint generators (src/hints). */
  hints?: Hint[]
}

export interface Hint {
  /** e.g. "did you mean `userId`?" */
  text: string
}

/**
 * Context threaded through the recursive walk. Lets comparers use Vitest's own
 * equality (which understands asymmetric matchers + user equality testers)
 * when called from inside the matcher, while staying usable standalone.
 */
export interface MatchContext {
  path: MatchPath
  /** Deep equality for leaves. Defaults to a simple fallback when not running inside expect. */
  equals: (a: unknown, b: unknown) => boolean
}
