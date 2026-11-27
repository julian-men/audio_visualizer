import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, expect, it, vi } from 'vitest'

let lib

function track(id, addedAt, extra = {}) {
  return { id, audio: new Blob(['abc']), fileName: `${id}.mp3`, title: id, artist: '', album: '', duration: 1, cover: null, customCover: null, addedAt, ...extra }
}

beforeEach(async () => {
  globalThis.indexedDB = new IDBFactory()
  vi.resetModules()
  lib = await import('./library.js')
})

describe('library', () => {
  it('lists tracks ordered by addedAt', async () => {
    await lib.addTrack(track('b', 2))
    await lib.addTrack(track('a', 1))
    expect((await lib.listTracks()).map((t) => t.id)).toEqual(['a', 'b'])
  })

  it('updateTrack merges the patch, returns the record, and persists it', async () => {
    await lib.addTrack(track('a', 1))
    const updated = await lib.updateTrack('a', { title: 'x' })
    expect(updated.title).toBe('x')
    expect(updated.fileName).toBe('a.mp3')
    expect((await lib.listTracks())[0].title).toBe('x')
  })

  it('updateTrack rejects for a missing id', async () => {
    await expect(lib.updateTrack('missing', {})).rejects.toThrow()
  })

  it('deleteTrack removes the record', async () => {
    await lib.addTrack(track('a', 1))
    await lib.addTrack(track('b', 2))
    await lib.deleteTrack('a')
    expect((await lib.listTracks()).map((t) => t.id)).toEqual(['b'])
  })

  it('round-trips the audio blob', async () => {
    await lib.addTrack(track('a', 1))
    expect(await (await lib.listTracks())[0].audio.text()).toBe('abc')
  })
})
