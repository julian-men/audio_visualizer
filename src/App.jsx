import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import CoverFlow from './components/CoverFlow.jsx'
import SongList from './components/SongList.jsx'
import Toolbar from './components/Toolbar.jsx'
import { trackFromFile } from './lib/importTrack.js'
import { addTrack, deleteTrack, listTracks, requestPersistence, updateTrack } from './lib/library.js'
import { parseLrc } from './lib/lrc.js'
import { neighbourId, nextId, previousId } from './lib/tracks.js'
import Visualizer from './visualizer/Visualizer.jsx'
import VisualizerSettings from './visualizer/VisualizerSettings.jsx'

const DEFAULT_VISUALIZER_SETTINGS = {
  mode: 'bars',
  showCaptions: true,
  captionStyle: 'minimal',
  lyricSize: 24,
  lyricX: 50,
  lyricY: 82,
  lyricReaction: 1,
  beatSensitivity: 1,
}

const AUDIO_EXTENSIONS = /\.(mp3|wav|ogg|m4a)$/i

function isAudioFile(file) {
  return file.type.startsWith('audio/') || AUDIO_EXTENSIONS.test(file.name)
}

function App() {
  const audioRef = useRef(null)
  const audioUrlRef = useRef(null)
  const audioContextRef = useRef(null)
  const analyserRef = useRef(null)
  const [tracks, setTracks] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [playingId, setPlayingId] = useState(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [volume, setVolume] = useState(0.8)
  const [progress, setProgress] = useState(0)
  const [duration, setDuration] = useState(0)
  const [showVisualizer, setShowVisualizer] = useState(false)
  const [visualizerSettings, setVisualizerSettings] = useState(DEFAULT_VISUALIZER_SETTINGS)
  const [error, setError] = useState('')

  const playingTrack = tracks.find((track) => track.id === playingId) ?? null
  const playingLrc = playingTrack?.lrc ?? ''
  const lyrics = useMemo(() => parseLrc(playingLrc), [playingLrc])

  const replaceTrack = (updated) => {
    setTracks((current) => current.map((track) => (track.id === updated.id ? updated : track)))
  }

  useEffect(() => {
    requestPersistence()
    listTracks()
      .then((stored) => {
        setTracks(stored)
        setSelectedId((current) => current ?? stored[0]?.id ?? null)
      })
      .catch((loadError) => setError(`Could not load your library: ${loadError.message}`))
  }, [])

  const setupAudioGraph = useCallback(() => {
    if (audioContextRef.current) return audioContextRef.current
    const AudioContext = window.AudioContext || window.webkitAudioContext
    if (!AudioContext || !audioRef.current) {
      setError('This browser does not support the Web Audio API.')
      return null
    }
    const audioContext = new AudioContext()
    const source = audioContext.createMediaElementSource(audioRef.current)
    const analyser = audioContext.createAnalyser()
    analyser.fftSize = 256
    analyser.smoothingTimeConstant = 0.82
    source.connect(analyser)
    analyser.connect(audioContext.destination)
    audioContextRef.current = audioContext
    analyserRef.current = analyser
    return audioContext
  }, [])

  const releaseAudioUrl = () => {
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current)
    audioUrlRef.current = null
  }

  const playTrack = async (id) => {
    const track = tracks.find((candidate) => candidate.id === id)
    const audio = audioRef.current
    if (!track || !audio) return
    setError('')
    const audioContext = setupAudioGraph()
    if (!audioContext) return
    if (audioContext.state === 'suspended') await audioContext.resume()
    releaseAudioUrl()
    audioUrlRef.current = URL.createObjectURL(track.audio)
    audio.src = audioUrlRef.current
    setPlayingId(id)
    setSelectedId(id)
    setProgress(0)
    setDuration(track.duration)
    try {
      await audio.play()
    } catch {
      setError(`"${track.title}" could not be played.`)
    }
  }

  const stopPlayback = () => {
    const audio = audioRef.current
    if (audio) {
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
    }
    releaseAudioUrl()
    setPlayingId(null)
    setIsPlaying(false)
    setProgress(0)
    setDuration(0)
  }

  const togglePlayPause = async () => {
    const audio = audioRef.current
    if (!audio) return
    if (!playingId) {
      const id = selectedId ?? tracks[0]?.id
      if (id) await playTrack(id)
      return
    }
    if (audio.paused) {
      const audioContext = setupAudioGraph()
      if (audioContext?.state === 'suspended') await audioContext.resume()
      try {
        await audio.play()
      } catch {
        setError('This track could not be played.')
      }
    } else {
      audio.pause()
    }
  }

  const playRelative = (findId) => {
    const id = findId(tracks, playingId)
    if (id) playTrack(id)
  }

  const handleEnded = () => {
    const id = nextId(tracks, playingId)
    if (id) playTrack(id)
    else stopPlayback()
  }

  const addFiles = async (files) => {
    for (const file of files) {
      if (!isAudioFile(file)) {
        setError(`Skipped ${file.name}: not an audio file.`)
        continue
      }
      try {
        const track = await trackFromFile(file)
        await addTrack(track)
        setTracks((current) => [...current, track])
        setSelectedId((current) => current ?? track.id)
      } catch (saveError) {
        setError(`Could not save ${file.name}: ${saveError.message}`)
      }
    }
  }

  const removeTrack = async (id) => {
    const fallback = neighbourId(tracks, id)
    try {
      await deleteTrack(id)
    } catch (deleteError) {
      setError(`Could not remove track: ${deleteError.message}`)
      return
    }
    if (id === playingId) stopPlayback()
    setTracks((current) => current.filter((track) => track.id !== id))
    if (id === selectedId) setSelectedId(fallback)
  }

  const attachLyrics = async (file) => {
    if (!playingId) return
    const text = await file.text()
    if (!parseLrc(text).length) {
      setError('This .lrc file did not contain readable timestamped lyrics.')
      return
    }
    try {
      replaceTrack(await updateTrack(playingId, { lrc: text }))
      setError('')
    } catch (saveError) {
      setError(`Could not save lyrics: ${saveError.message}`)
    }
  }

  const setCustomCover = async (id, file) => {
    try {
      replaceTrack(await updateTrack(id, { customCover: file }))
    } catch (saveError) {
      setError(`Could not save cover: ${saveError.message}`)
    }
  }

  const handleDrop = (event) => {
    event.preventDefault()
    addFiles([...event.dataTransfer.files])
  }

  const seek = (value) => {
    setProgress(value)
    if (audioRef.current) audioRef.current.currentTime = value
  }

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume
  }, [volume])

  useEffect(() => () => {
    releaseAudioUrl()
    audioContextRef.current?.close()
  }, [])

  return (
    <div className="itunes-window" onDragOver={(event) => event.preventDefault()} onDrop={handleDrop}>
      <Toolbar
        isPlaying={isPlaying}
        canPlay={tracks.length > 0}
        onPlayPause={togglePlayPause}
        onPrevious={() => playRelative(previousId)}
        onNext={() => playRelative(nextId)}
        volume={volume}
        onVolume={setVolume}
        nowPlaying={playingTrack}
        progress={progress}
        duration={duration}
        onSeek={seek}
        showVisualizer={showVisualizer}
        onToggleVisualizer={() => setShowVisualizer((value) => !value)}
        onAddFiles={addFiles}
      />
      {error && (
        <div className="error-bar" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} aria-label="Dismiss">×</button>
        </div>
      )}
      <section className="browser-pane">
        {showVisualizer ? (
          <>
            <Visualizer analyserRef={analyserRef} audioRef={audioRef} isPlaying={isPlaying} lyrics={lyrics} settings={visualizerSettings} />
            {!playingTrack && <p className="pane-placeholder">Play a song to start the visualizer</p>}
          </>
        ) : (
          <CoverFlow tracks={tracks} selectedId={selectedId} onSelect={setSelectedId} onPlay={playTrack} onSetCover={setCustomCover} />
        )}
      </section>
      {showVisualizer && (
        <VisualizerSettings
          settings={visualizerSettings}
          onChange={(patch) => setVisualizerSettings((current) => ({ ...current, ...patch }))}
          hasTrack={Boolean(playingTrack)}
          hasLyrics={lyrics.length > 0}
          onLyricFile={attachLyrics}
        />
      )}
      <SongList tracks={tracks} selectedId={selectedId} playingId={playingId} onSelect={setSelectedId} onPlay={playTrack} onRemove={removeTrack} />
      <audio
        ref={audioRef}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
        onTimeUpdate={(event) => setProgress(event.currentTarget.currentTime)}
        onEnded={handleEnded}
      />
    </div>
  )
}

export default App
