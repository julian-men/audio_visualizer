import { describe, expect, it } from 'vitest'
import { trackFromFile } from './importTrack.js'

describe('trackFromFile', () => {
  it('maps tags, duration and embedded picture', async () => {
    const file = new File(['x'], 'song.mp3')
    const parse = async () => ({
      common: { title: 'T', artist: 'A', album: 'B', picture: [{ data: new Uint8Array([1, 2]), format: 'image/png' }] },
      format: { duration: 12 },
    })
    const result = await trackFromFile(file, parse)
    expect(result).toMatchObject({ title: 'T', artist: 'A', album: 'B', duration: 12, customCover: null, fileName: 'song.mp3' })
    expect(result.audio).toBe(file)
    expect(result).not.toHaveProperty('lrc')
    expect(result.cover.type).toBe('image/png')
    expect(result.cover.size).toBe(2)
    expect(typeof result.id).toBe('string')
    expect(typeof result.addedAt).toBe('number')
  })

  it('falls back to filename and blanks when parsing throws', async () => {
    const result = await trackFromFile(new File(['x'], 'My Demo v2.mp3'), async () => { throw new Error('bad') })
    expect(result).toMatchObject({ title: 'My Demo v2', artist: '', album: '', duration: 0, cover: null })
  })

  it('falls back to the filename stem when tags are empty', async () => {
    const result = await trackFromFile(new File(['x'], 'demo.wav'), async () => ({ common: {}, format: {} }))
    expect(result.title).toBe('demo')
  })
})
