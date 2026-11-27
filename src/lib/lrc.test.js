import { describe, expect, it } from 'vitest'
import { formatTime, parseLrc } from './lrc.js'

describe('parseLrc', () => {
  it('parses, expands multi-timestamp lines, drops empty lines, and sorts by time', () => {
    expect(parseLrc('[00:12.50]hello\n[00:03]first\n[01:00.1][01:30]chorus\n[00:05]')).toEqual([
      { time: 3, text: 'first' },
      { time: 12.5, text: 'hello' },
      { time: 60.1, text: 'chorus' },
      { time: 90, text: 'chorus' },
    ])
  })
})

describe('formatTime', () => {
  it('formats seconds as m:ss', () => {
    expect(formatTime(0)).toBe('0:00')
    expect(formatTime(65.9)).toBe('1:05')
  })
  it('returns 0:00 for non-finite values', () => {
    expect(formatTime(NaN)).toBe('0:00')
  })
})
