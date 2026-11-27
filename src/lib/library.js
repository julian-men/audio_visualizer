const DB_NAME = 'local-music-player'
const STORE = 'tracks'

let dbPromise = null

function openDb() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1)
      request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' })
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  }
  return dbPromise
}

async function run(mode, action) {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, mode)
    const request = action(transaction.objectStore(STORE))
    transaction.oncomplete = () => resolve(request.result)
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error ?? new Error('Storage transaction aborted'))
  })
}

export async function listTracks() {
  const tracks = await run('readonly', (store) => store.getAll())
  return tracks.sort((a, b) => a.addedAt - b.addedAt)
}

export async function addTrack(track) {
  await run('readwrite', (store) => store.add(track))
}

export async function updateTrack(id, patch) {
  const existing = await run('readonly', (store) => store.get(id))
  if (!existing) throw new Error(`Track ${id} not found`)
  const merged = { ...existing, ...patch }
  await run('readwrite', (store) => store.put(merged))
  return merged
}

export async function deleteTrack(id) {
  await run('readwrite', (store) => store.delete(id))
}

export async function requestPersistence() {
  try {
    await navigator.storage?.persist?.()
  } catch {
    // Persistence is best-effort.
  }
}
