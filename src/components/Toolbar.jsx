import { formatTime } from '../lib/time.js'

const ACCEPTED_TYPES = 'audio/*,.mp3,.wav,.ogg,.m4a'

function Toolbar({ isPlaying, canPlay, onPlayPause, onPrevious, onNext, volume, onVolume, nowPlaying, progress, duration, onSeek, showVisualizer, onToggleVisualizer, onAddFiles }) {
  return (
    <header className="toolbar">
      <div className="transport">
        <button type="button" className="round-button" onClick={onPrevious} disabled={!nowPlaying} aria-label="Previous track">◀◀</button>
        <button type="button" className="round-button play" onClick={onPlayPause} disabled={!canPlay} aria-label={isPlaying ? 'Pause' : 'Play'}>{isPlaying ? '❚❚' : '▶'}</button>
        <button type="button" className="round-button" onClick={onNext} disabled={!nowPlaying} aria-label="Next track">▶▶</button>
        <input className="volume" type="range" min="0" max="1" step="0.01" value={volume} onChange={(event) => onVolume(Number(event.target.value))} aria-label="Volume" />
      </div>

      <div className="lcd" aria-live="polite">
        {nowPlaying ? (
          <>
            <strong className="lcd-title">{nowPlaying.title}</strong>
            <span className="lcd-artist">{[nowPlaying.artist, nowPlaying.album].filter(Boolean).join(' — ') || ' '}</span>
            <div className="lcd-progress">
              <span>{formatTime(progress)}</span>
              <input type="range" min="0" max={duration || 0} step="0.01" value={Math.min(progress, duration || 0)} onChange={(event) => onSeek(Number(event.target.value))} disabled={!duration} aria-label="Track progress" />
              <span>-{formatTime(Math.max(0, duration - progress))}</span>
            </div>
          </>
        ) : (
          <>
            <strong className="lcd-title">Local Music</strong>
            <span className="lcd-artist">Drop songs here or click Add</span>
          </>
        )}
      </div>

      <div className="toolbar-actions">
        <button type="button" className={`tool-button ${showVisualizer ? 'active' : ''}`} onClick={onToggleVisualizer} aria-pressed={showVisualizer}>
          <span className="tool-icon" aria-hidden="true">✺</span>
          <span>Visualizer</span>
        </button>
        <label className="tool-button">
          <span className="tool-icon" aria-hidden="true">＋</span>
          <span>Add</span>
          <input type="file" accept={ACCEPTED_TYPES} multiple onChange={(event) => { onAddFiles([...event.target.files]); event.target.value = '' }} />
        </label>
      </div>
    </header>
  )
}

export default Toolbar
