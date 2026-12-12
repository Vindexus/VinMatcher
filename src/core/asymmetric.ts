/**
 * Vitest's asymmetric matchers (expect.anything(), expect.any(String),
 * expect.objectContaining(...), etc.) are objects carrying this marker and an
 * `asymmetricMatch(other)` method. Vitest's equals() checks for the marker and
 * delegates — we do the same so they work anywhere inside a toVinMatch object.
 */
const ASYMMETRIC_MARKER = Symbol.for('jest.asymmetricMatcher')

export interface AsymmetricLike {
  $$typeof: symbol
  asymmetricMatch(other: unknown): boolean
  toString(): string
  toAsymmetricMatcher?(): string
}

export function isAsymmetricMatcher(value: unknown): value is AsymmetricLike {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as { $$typeof?: unknown }).$$typeof === ASYMMETRIC_MARKER &&
    typeof (value as { asymmetricMatch?: unknown }).asymmetricMatch === 'function'
  )
}

/** Readable label for messages, e.g. "Any<String>" or "ObjectContaining {...}". */
export function describeAsymmetric(matcher: AsymmetricLike): string {
  return matcher.toAsymmetricMatcher?.() ?? matcher.toString()
}
