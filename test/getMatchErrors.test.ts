import { describe, it, expect } from 'vitest'
import { getMatchErrors, formatPath } from '../src/core/getMatchErrors.js'
import { addHints } from '../src/hints/index.js'
import { formatErrors } from '../src/format/formatErrors.js'

describe('getMatchErrors', () => {
  it('returns no errors for a subset match', () => {
    expect(getMatchErrors({ a: 1, b: 2 }, { a: 1 })).toEqual([])
  })

  it('collects every mismatch with its path', () => {
    const subject = { users: { email: '@email.com' }, settings: [true, true, true, true, true, true] }
    const errors = getMatchErrors(subject, { users: { email: '@gmail.com' }, settings: { 7: true } })
    expect(errors.map((e) => formatPath(e.path))).toEqual(['users.email', 'settings[7]'])
  })

  it('delegates to Vitest asymmetric matchers', () => {
    expect(getMatchErrors({ id: 5 }, { id: expect.any(Number) })).toEqual([])
    expect(getMatchErrors({ id: null }, { id: expect.anything() })).toHaveLength(1)
  })
})

describe('hints', () => {
  it('flags index past the end of an array', () => {
    const subject = { settings: [1, 2, 3, 4, 5, 6] }
    const [error] = addHints(getMatchErrors(subject, { settings: { 7: true } }), subject)
    expect(error?.hints?.[0]?.text).toContain('only has 6 items')
  })

  it('suggests a near-miss key', () => {
    const subject = { user: { email: '@gmail.com' } }
    const [error] = addHints(getMatchErrors(subject, { users: { email: '@gmail.com' } }), subject)
    expect(formatPath(error!.path)).toBe('users.email')
    expect(error?.hints?.[0]?.text).toBe("The `users` key doesn't exist but `user` does. Did you mean `user`?")
  })

  it('flags string vs number', () => {
    const subject = { count: 7 }
    const [error] = addHints(getMatchErrors(subject, { count: '7' }), subject)
    expect(error?.hints?.[0]?.text).toContain('different type')
  })
})

describe('formatErrors', () => {
  it('uses the "Found N errors" layout', () => {
    const subject = { users: { email: '@email.com' }, settings: [1, 2, 3, 4, 5, 6] }
    const errors = addHints(
      getMatchErrors(subject, { users: { email: '@gmail.com' }, settings: { 7: true } }),
      subject,
    )
    console.log(formatErrors(errors))
    expect(formatErrors(errors)).toMatch(/^Subject did not match\. Found 2 errors:/)
  })
})
