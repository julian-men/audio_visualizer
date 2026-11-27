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

function VisualizerSettings({ settings, onChange }) {
  return (
    <div className="vis-settings">
      <div className="segmented" role="group" aria-label="Visualizer preset">
        {VISUAL_PRESETS.map((preset) => (
          <button key={preset.value} type="button" className={settings.mode === preset.value ? 'active' : ''} onClick={() => onChange({ mode: preset.value })}>{preset.label}</button>
        ))}
      </div>
      <Slider label="Beat" min={0.35} max={2} step={0.01} value={settings.beatSensitivity} onChange={(beatSensitivity) => onChange({ beatSensitivity })} />
    </div>
  )
}

export default VisualizerSettings
