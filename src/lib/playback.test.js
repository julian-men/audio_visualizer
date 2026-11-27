import { describe, expect, it } from 'vitest'
import { playErrorMessage } from './playback.js'

describe('playErrorMessage', () => {
  it('returns null when play() was interrupted by a newer load or pause', () => {
    expect(playErrorMessage(new DOMException('interrupted by a new load request', 'AbortError'), 'Sunset')).toBeNull()
  })

  it('names the track for real playback failures', () => {
    expect(playErrorMessage(new DOMException('no supported source', 'NotSupportedError'), 'Sunset')).toBe('"Sunset" could not be played.')
  })
})
