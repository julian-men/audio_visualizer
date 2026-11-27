import { describe, expect, it } from 'vitest'
import { formatTime } from './time.js'

describe('formatTime', () => {
  it('formats seconds as m:ss', () => {
    expect(formatTime(0)).toBe('0:00')
    expect(formatTime(65.9)).toBe('1:05')
  })
  it('returns 0:00 for non-finite values', () => {
    expect(formatTime(NaN)).toBe('0:00')
  })
})
