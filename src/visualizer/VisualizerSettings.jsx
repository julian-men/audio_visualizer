const VISUAL_PRESETS = [
  { value: 'bars', label: 'Bars' },
  { value: 'waveform', label: 'Waveform' },
  { value: 'radial', label: 'Radial' },
  { value: 'oscilloscope', label: 'Oscilloscope' },
]

function Slider({ label, min, max, step = 1, value, onChange }) {
  return (
    <label className="vis-slider">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} aria-label={label} />
    </label>
  )
}

function VisualizerSettings({ settings, onChange, hasTrack, hasLyrics, onLyricFile }) {
  return (
    <div className="vis-settings">
      <div className="segmented" role="group" aria-label="Visualizer preset">
        {VISUAL_PRESETS.map((preset) => (
          <button key={preset.value} type="button" className={settings.mode === preset.value ? 'active' : ''} onClick={() => onChange({ mode: preset.value })}>{preset.label}</button>
        ))}
      </div>
      <Slider label="Beat" min={0.35} max={2} step={0.01} value={settings.beatSensitivity} onChange={(beatSensitivity) => onChange({ beatSensitivity })} />
      <span className="vis-divider" />
      <label className="vis-check">
        <input type="checkbox" checked={settings.showCaptions} onChange={(event) => onChange({ showCaptions: event.target.checked })} /> Lyrics
      </label>
      <select value={settings.captionStyle} onChange={(event) => onChange({ captionStyle: event.target.value })} aria-label="Lyric style">
        <option value="minimal">Minimal</option>
        <option value="poetic">Poetic</option>
        <option value="technical">Technical</option>
      </select>
      <Slider label="Size" min={12} max={72} value={settings.lyricSize} onChange={(lyricSize) => onChange({ lyricSize })} />
      <Slider label="X" min={10} max={90} value={settings.lyricX} onChange={(lyricX) => onChange({ lyricX })} />
      <Slider label="Y" min={12} max={90} value={settings.lyricY} onChange={(lyricY) => onChange({ lyricY })} />
      <Slider label="React" min={0} max={2} step={0.01} value={settings.lyricReaction} onChange={(lyricReaction) => onChange({ lyricReaction })} />
      <label className={`pill-button ${hasTrack ? '' : 'disabled'}`}>
        {hasLyrics ? 'Replace .lrc' : 'Attach .lrc'}
        <input type="file" accept=".lrc,text/plain" disabled={!hasTrack} onChange={(event) => { const file = event.target.files?.[0]; if (file) onLyricFile(file); event.target.value = '' }} />
      </label>
    </div>
  )
}

export default VisualizerSettings
