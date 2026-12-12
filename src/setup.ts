/**
 * Add to vitest.config.ts:  test: { setupFiles: ['vinmatcher/setup'] }
 */
import { expect } from 'vitest'
import { toVinMatch } from './matchers/toVinMatch.js'
import './vitest.d.ts'

expect.extend({ toVinMatch })
