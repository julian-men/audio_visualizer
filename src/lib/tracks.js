export function coverFor(track) {
  return track.customCover ?? track.cover ?? null
}

function offsetId(tracks, id, offset) {
  const index = tracks.findIndex((track) => track.id === id)
  if (index < 0) return null
  return tracks[index + offset]?.id ?? null
}

export function nextId(tracks, id) {
  return offsetId(tracks, id, 1)
}

export function previousId(tracks, id) {
  return offsetId(tracks, id, -1)
}

export function neighbourId(tracks, id) {
  return nextId(tracks, id) ?? previousId(tracks, id)
}
