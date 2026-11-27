import BlobImage from './BlobImage.jsx'
import { coverFor } from '../lib/tracks.js'

const SIDE_OFFSET = 150
const SPACING = 52
const SIDE_ANGLE = 62
const VISIBLE_RANGE = 8

function coverTransform(offset) {
  if (offset === 0) return 'translateX(-50%) translateZ(60px) rotateY(0deg)'
  const side = Math.sign(offset)
  const x = side * (SIDE_OFFSET + (Math.abs(offset) - 1) * SPACING)
  return `translateX(calc(-50% + ${x}px)) translateZ(-110px) rotateY(${-side * SIDE_ANGLE}deg)`
}

function Cover({ track, offset, onSelect, onPlay }) {
  const image = coverFor(track)
  const hidden = Math.abs(offset) > VISIBLE_RANGE
  return (
    <button
      type="button"
      className={`cover ${offset === 0 ? 'centre' : ''}`}
      style={{ transform: coverTransform(offset), zIndex: 100 - Math.abs(offset), opacity: hidden ? 0 : 1, pointerEvents: hidden ? 'none' : undefined }}
      onClick={() => onSelect(track.id)}
      onDoubleClick={() => offset === 0 && onPlay(track.id)}
      tabIndex={-1}
      aria-label={track.title}
    >
      {image ? <BlobImage blob={image} draggable="false" /> : <span className="cover-placeholder" aria-hidden="true">♪</span>}
    </button>
  )
}

function CoverFlow({ tracks, selectedId, onSelect, onPlay, onSetCover }) {
  if (!tracks.length) {
    return <p className="pane-placeholder">Add music to get started</p>
  }
  const selectedIndex = Math.max(0, tracks.findIndex((track) => track.id === selectedId))
  const selected = tracks[selectedIndex]

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowLeft' && selectedIndex > 0) onSelect(tracks[selectedIndex - 1].id)
    else if (event.key === 'ArrowRight' && selectedIndex < tracks.length - 1) onSelect(tracks[selectedIndex + 1].id)
    else if (event.key === 'Enter') onPlay(selected.id)
    else return
    event.preventDefault()
  }

  return (
    <div className="cover-flow" tabIndex={0} onKeyDown={handleKeyDown} aria-label="Cover Flow">
      <div className="cover-stage">
        {tracks.map((track, index) => (
          <Cover key={track.id} track={track} offset={index - selectedIndex} onSelect={onSelect} onPlay={onPlay} />
        ))}
      </div>
      <div className="cover-caption">
        <strong>{selected.title}</strong>
        <span>{selected.artist || ' '}</span>
        {!selected.cover && (
          <label className="cover-set-button">
            {selected.customCover ? 'Change Cover…' : 'Set Cover…'}
            <input type="file" accept="image/*" onChange={(event) => { const file = event.target.files?.[0]; if (file) onSetCover(selected.id, file); event.target.value = '' }} />
          </label>
        )}
      </div>
      <input className="cover-scrubber" type="range" min="0" max={tracks.length - 1} value={selectedIndex} onChange={(event) => onSelect(tracks[Number(event.target.value)].id)} aria-label="Browse covers" />
    </div>
  )
}

export default CoverFlow
