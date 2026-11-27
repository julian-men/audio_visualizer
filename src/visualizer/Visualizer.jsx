import { useCallback, useEffect, useRef } from 'react'

function lyricFont(style, size) {
  if (style === 'poetic') return `italic ${size}px Georgia, serif`
  if (style === 'technical') return `${size}px ui-monospace, SFMono-Regular, Menlo, monospace`
  return `600 ${size}px Arial, Helvetica, sans-serif`
}

function fitLyricText(context, text, requestedSize, maxWidth, maxHeight, style) {
  const words = text.toUpperCase().split(/\s+/).filter(Boolean)
  let size = Math.max(10, requestedSize)
  let lines = []
  let maxLineWidth
  while (size >= 10) {
    context.font = lyricFont(style, size)
    lines = []
    let currentLine = ''
    words.forEach((word) => {
      const candidate = currentLine ? `${currentLine} ${word}` : word
      if (currentLine && context.measureText(candidate).width > maxWidth) {
        lines.push(currentLine)
        currentLine = word
      } else {
        currentLine = candidate
      }
    })
    if (currentLine) lines.push(currentLine)
    const lineHeight = size * 1.18
    maxLineWidth = Math.max(...lines.map((line) => context.measureText(line).width), 0)
    if (lines.length * lineHeight <= maxHeight && maxLineWidth <= maxWidth) {
      return { font: context.font, lineHeight, lines, scaleX: 1, totalHeight: lines.length * lineHeight }
    }
    size *= 0.9
  }

  context.font = lyricFont(style, 10)
  maxLineWidth = Math.max(...lines.map((line) => context.measureText(line).width), 1)
  return {
    font: context.font,
    lineHeight: 12,
    lines,
    scaleX: Math.min(1, maxWidth / maxLineWidth),
    totalHeight: lines.length * 12,
  }
}

function Visualizer({ analyserRef, audioRef, isPlaying, lyrics, settings }) {
  const canvasRef = useRef(null)
  const captionRef = useRef({ index: -1, text: '', changedAt: 0 })
  const levelsRef = useRef({ bass: 0, mid: 0, overall: 0 })
  const beatStateRef = useRef({ averageBass: 0, lastBeatAt: -Infinity, pulse: 0 })
  const { mode, showCaptions, captionStyle, lyricSize, lyricX, lyricY, lyricReaction, beatSensitivity } = settings

  useEffect(() => {
    captionRef.current = { index: -1, text: '', changedAt: 0 }
    levelsRef.current = { bass: 0, mid: 0, overall: 0 }
    beatStateRef.current = { averageBass: 0, lastBeatAt: -Infinity, pulse: 0 }
  }, [lyrics])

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
    const average = (start, end) => frequencyData.slice(start, end).reduce((sum, value) => sum + value, 0) / ((end - start) * 255)
    const levels = levelsRef.current
    const targetLevels = {
      bass: average(0, Math.max(1, Math.floor(frequencyData.length * 0.12))),
      mid: average(Math.floor(frequencyData.length * 0.12), Math.max(1, Math.floor(frequencyData.length * 0.45))),
      overall: average(0, frequencyData.length),
    }
    levels.bass += (targetLevels.bass - levels.bass) * 0.14
    levels.mid += (targetLevels.mid - levels.mid) * 0.12
    levels.overall += (targetLevels.overall - levels.overall) * 0.1
    const beatState = beatStateRef.current
    beatState.pulse *= 0.86
    if (isPlaying) {
      beatState.averageBass += (targetLevels.bass - beatState.averageBass) * 0.035
      const threshold = Math.max(0.2, beatState.averageBass + 0.16 / Math.max(0.35, beatSensitivity))
      const now = performance.now()
      if (targetLevels.bass > threshold && now - beatState.lastBeatAt > 220) {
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
    if (showCaptions && audioRef.current && lyrics.length) {
      const currentTime = audioRef.current.currentTime || 0
      let lyricIndex = -1
      for (let index = 0; index < lyrics.length; index += 1) {
        if (lyrics[index].time > currentTime) break
        lyricIndex = index
      }
      if (lyricIndex >= 0 && captionRef.current.index !== lyricIndex) {
        captionRef.current = { index: lyricIndex, text: lyrics[lyricIndex].text, changedAt: performance.now() }
      }
      if (lyricIndex >= 0) {
      const elapsed = performance.now() - captionRef.current.changedAt
      const transition = Math.min(1, elapsed / 360)
      context.save()
      const lyricScale = 1 + levels.bass * 0.3 * lyricReaction + beatPulse * 0.13 * lyricReaction
      const maxWidth = width * 0.82
      const maxHeight = height * 0.3
      const lyricFontSize = Math.min(height * 0.2, lyricSize * pixelRatio * lyricScale)
      const lyricLayout = fitLyricText(context, captionRef.current.text, lyricFontSize, maxWidth, maxHeight, captionStyle)
      const movement = (levels.mid - 0.25) * width * 0.08 * lyricReaction
      const x = Math.max(width * 0.09, Math.min(width * 0.91, width * (lyricX / 100) + movement))
      const y = Math.max(lyricLayout.totalHeight / 2, Math.min(height - lyricLayout.totalHeight / 2, height * (lyricY / 100) - levels.mid * height * 0.035 * lyricReaction))
      context.globalAlpha = transition * Math.min(0.98, 0.72 + levels.overall * 0.26 + beatPulse * 0.16)
      context.fillStyle = captionStyle === 'technical' ? '#e8e8e8' : '#ffffff'
      context.font = lyricLayout.font
      context.textAlign = 'center'
      context.textBaseline = 'middle'
      const drawX = x + (1 - transition) * 10 * pixelRatio
      context.translate(drawX, y)
      context.scale(lyricLayout.scaleX, 1)
      lyricLayout.lines.forEach((line, index) => {
        const lineY = (index - (lyricLayout.lines.length - 1) / 2) * lyricLayout.lineHeight
        context.fillText(line, 0, lineY)
      })
      context.restore()
      }
    }
  }, [analyserRef, audioRef, beatSensitivity, captionStyle, isPlaying, lyricReaction, lyricSize, lyricX, lyricY, lyrics, mode, showCaptions])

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
