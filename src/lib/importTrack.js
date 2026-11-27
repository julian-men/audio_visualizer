import { parseBlob } from 'music-metadata'

function stem(fileName) {
  return fileName.replace(/\.[^.]+$/, '')
}

export async function trackFromFile(file, parse = parseBlob) {
  let common = {}
  let format = {}
  try {
    const metadata = await parse(file)
    common = metadata.common ?? {}
    format = metadata.format ?? {}
  } catch {
    // Unreadable tags: fall back to the filename.
  }
  const picture = common.picture?.[0]
  return {
    id: crypto.randomUUID(),
    audio: file,
    fileName: file.name,
    title: common.title || stem(file.name),
    artist: common.artist || '',
    album: common.album || '',
    duration: format.duration ?? 0,
    cover: picture ? new Blob([picture.data], { type: picture.format }) : null,
    customCover: null,
    lrc: null,
    addedAt: Date.now(),
  }
}
