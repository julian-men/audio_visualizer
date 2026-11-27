export function playErrorMessage(error, title) {
  if (error?.name === 'AbortError') return null
  return `"${title}" could not be played.`
}
