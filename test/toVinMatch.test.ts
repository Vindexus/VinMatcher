import { describe, it, expect } from 'vitest'

describe('toVinMatch', () => {
  it('passes on a subset match', () => {
    expect({ a: 1, b: { c: 2 } }).toVinMatch({ b: { c: 2 } })
  })

  it('fails with the readable message', () => {
    expect(() => expect({ a: 1 }).toVinMatch({ a: 2 })).toThrow(/Found 1 error/)
  })

  it('works as an asymmetric matcher', () => {
    expect([{ id: 1, name: 'x' }]).toEqual([expect.toVinMatch({ id: 1 })])
  })
})
