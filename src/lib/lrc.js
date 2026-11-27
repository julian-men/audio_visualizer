export function parseLrc(text) {
  const parsed = []
  text.split(/\r?\n/).forEach((line) => {
    const timestamps = [...line.matchAll(/\[(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?\]/g)]
    const lyric = line.replace(/\[\d{1,3}:\d{2}(?:\.\d{1,3})?\]/g, '').trim()
    if (!lyric) return
    timestamps.forEach((match) => {
      const fraction = match[3] ? Number(`0.${match[3]}`) : 0
      parsed.push({ time: Number(match[1]) * 60 + Number(match[2]) + fraction, text: lyric })
    })
  })
  return parsed.sort((a, b) => a.time - b.time)
}

export function formatTime(value) {
  if (!Number.isFinite(value)) return '0:00'
  const minutes = Math.floor(value / 60)
  const seconds = Math.floor(value % 60).toString().padStart(2, '0')
  return `${minutes}:${seconds}`
}
