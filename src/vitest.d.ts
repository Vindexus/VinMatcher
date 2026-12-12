import 'vitest'
import type { VinExpected } from './core/types.js'

interface VinMatchers<R = unknown> {
  /** Like toMatchObject, with readable errors, hints and extra syntax. */
  toVinMatch(expected: VinExpected): R
}

declare module 'vitest' {
  interface Assertion<T = any> extends VinMatchers<T> {}
  // expect.toVinMatch({...}) as an asymmetric matcher inside toEqual etc.
  interface AsymmetricMatchersContaining extends VinMatchers {}
}
