import { describe, expect, it } from 'vitest'
import { coverFor, neighbourId, nextId, previousId } from './tracks.js'

const t = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]

describe('queue helpers', () => {
  it('nextId / previousId return neighbours or null at the ends', () => {
    expect(nextId(t, 'a')).toBe('b')
    expect(nextId(t, 'c')).toBeNull()
    expect(previousId(t, 'a')).toBeNull()
    expect(previousId(t, 'c')).toBe('b')
    expect(nextId(t, 'zz')).toBeNull()
  })

  it('neighbourId prefers the next track, then the previous, then null', () => {
    expect(neighbourId(t, 'b')).toBe('c')
    expect(neighbourId(t, 'c')).toBe('b')
    expect(neighbourId([{ id: 'a' }], 'a')).toBeNull()
  })
})

describe('coverFor', () => {
  it('prefers custom cover, then embedded, then null', () => {
    const X = new Blob(['x'])
    const Y = new Blob(['y'])
    expect(coverFor({ customCover: X, cover: Y })).toBe(X)
    expect(coverFor({ customCover: null, cover: Y })).toBe(Y)
    expect(coverFor({ customCover: null, cover: null })).toBeNull()
  })
})
