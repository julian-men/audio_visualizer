import { useCallback, useEffect, useRef } from 'react'

function Visualizer({ analyserRef, isPlaying, settings }) {
  const canvasRef = useRef(null)
  const beatStateRef = useRef({ averageBass: 0, lastBeatAt: -Infinity, pulse: 0 })
  const { mode, beatSensitivity } = settings

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    const analyser = analyserRef.current
    if (!canvas || !analyser) return
    const context = canvas.getContext('2d')
    const bounds = canvas.getBoundingClientRect()
    const pixelRatio = window.devicePixelRatio || 1
    const width = Math.max(1, Math.floor(bounds.width * pixelRatio))
    const height = Math.max(1, Math.floor(bounds.height * pixelRatio))
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }

    context.clearRect(0, 0, width, height)
    context.fillStyle = '#050505'
    context.fillRect(0, 0, width, height)
    context.strokeStyle = 'rgba(255, 255, 255, .06)'
    context.lineWidth = pixelRatio
    for (let line = 1; line < 5; line += 1) {
      const y = (height / 5) * line
      context.beginPath()
      context.moveTo(0, y)
      context.lineTo(width, y)
      context.stroke()
    }

    const data = new Uint8Array(analyser.frequencyBinCount)
    const frequencyData = new Uint8Array(analyser.frequencyBinCount)
    analyser.getByteFrequencyData(frequencyData)
    const bassBins = Math.max(1, Math.floor(frequencyData.length * 0.12))
    const bass = frequencyData.slice(0, bassBins).reduce((sum, value) => sum + value, 0) / (bassBins * 255)
    const beatState = beatStateRef.current
    beatState.pulse *= 0.86
    if (isPlaying) {
      beatState.averageBass += (bass - beatState.averageBass) * 0.035
      const threshold = Math.max(0.2, beatState.averageBass + 0.16 / Math.max(0.35, beatSensitivity))
      const now = performance.now()
      if (bass > threshold && now - beatState.lastBeatAt > 220) {
        beatState.lastBeatAt = now
        beatState.pulse = 1
      }
    }
    const beatPulse = beatState.pulse
    const accent = '#6fa8ff'
    if (mode === 'waveform') {
      analyser.getByteTimeDomainData(data)
      context.save()
      context.globalAlpha = 0.75 + beatPulse * 0.25
      context.beginPath()
      context.strokeStyle = accent
      context.lineWidth = 2 * pixelRatio
      data.forEach((value, index) => {
        const x = (index / (data.length - 1)) * width
        const y = height / 2 + ((value - 128) / 128) * height * 0.37
        if (index === 0) context.moveTo(x, y)
        else context.lineTo(x, y)
      })
      context.stroke()
      context.restore()
    } else if (mode === 'radial') {
      const centerX = width / 2
      const centerY = height / 2
      const baseRadius = Math.min(width, height) * 0.16
      const radiusRange = Math.min(width, height) * 0.27
      const spokes = Math.min(96, frequencyData.length)
      context.save()
      context.globalAlpha = 0.7 + beatPulse * 0.3
      context.translate(centerX, centerY)
      context.strokeStyle = accent
      context.lineWidth = Math.max(1, pixelRatio)
      context.beginPath()
      context.arc(0, 0, baseRadius, 0, Math.PI * 2)
      context.stroke()
      for (let index = 0; index < spokes; index += 1) {
        const level = frequencyData[Math.floor(index * frequencyData.length / spokes)] / 255
        const angle = (index / spokes) * Math.PI * 2 - Math.PI / 2
        const innerX = Math.cos(angle) * baseRadius
        const innerY = Math.sin(angle) * baseRadius
        const outerRadius = baseRadius + level ** 0.8 * radiusRange
        context.beginPath()
        context.moveTo(innerX, innerY)
        context.lineTo(Math.cos(angle) * outerRadius, Math.sin(angle) * outerRadius)
        context.stroke()
      }
      context.restore()
    } else if (mode === 'oscilloscope') {
      analyser.getByteTimeDomainData(data)
      context.save()
      context.globalAlpha = 0.75 + beatPulse * 0.25
      context.strokeStyle = accent
      context.lineWidth = 2 * pixelRatio
      context.beginPath()
      data.forEach((value, index) => {
        const x = (index / (data.length - 1)) * width
        const y = height / 2 + ((value - 128) / 128) * height * 0.3
        if (index === 0) context.moveTo(x, y)
        else context.lineTo(x, y)
      })
      context.stroke()
      context.restore()
    } else {
      const bars = Math.min(72, Math.floor(width / (pixelRatio * 8)))
      const gap = 3 * pixelRatio
      const barWidth = Math.max(2 * pixelRatio, (width - gap * (bars - 1)) / bars)
      context.save()
      context.globalAlpha = 0.7 + beatPulse * 0.3
      context.fillStyle = accent
      for (let index = 0; index < bars; index += 1) {
        const sampleIndex = Math.floor((index / bars) ** 1.65 * frequencyData.length * 0.72)
        const level = frequencyData[sampleIndex] / 255
        const barHeight = Math.max(3 * pixelRatio, level ** 0.85 * height * (0.74 + beatPulse * 0.12))
        const x = index * (barWidth + gap)
        context.fillRect(x, height - barHeight, barWidth, barHeight)
      }
      context.restore()
    }
  }, [analyserRef, beatSensitivity, isPlaying, mode])

  useEffect(() => {
    if (!isPlaying) {
      draw()
      return undefined
    }
    let frame = requestAnimationFrame(function loop() {
      draw()
      frame = requestAnimationFrame(loop)
    })
    return () => cancelAnimationFrame(frame)
  }, [draw, isPlaying])

  return <canvas ref={canvasRef} className="visualizer-canvas" aria-label={`${mode} audio visualization`} />
}

export default Visualizer
