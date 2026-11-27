import { formatTime } from '../lib/time.js'

function SongList({ tracks, selectedId, playingId, onSelect, onPlay, onRemove }) {
  return (
    <div className="song-list">
      <table>
        <thead>
          <tr>
            <th className="col-status" aria-label="Playing" />
            <th>Name</th>
            <th className="col-time">Time</th>
            <th>Artist</th>
            <th>Album</th>
            <th className="col-remove" aria-label="Remove" />
          </tr>
        </thead>
        <tbody>
          {tracks.map((track) => (
            <tr key={track.id} className={track.id === selectedId ? 'selected' : ''} onClick={() => onSelect(track.id)} onDoubleClick={() => onPlay(track.id)}>
              <td className="col-status">{track.id === playingId ? '🔊' : ''}</td>
              <td>{track.title}</td>
              <td className="col-time">{formatTime(track.duration)}</td>
              <td>{track.artist}</td>
              <td>{track.album}</td>
              <td className="col-remove">
                <button type="button" onClick={(event) => { event.stopPropagation(); onRemove(track.id) }} aria-label={`Remove ${track.title}`}>×</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!tracks.length && <p className="song-list-empty">Your library is empty.</p>}
    </div>
  )
}

export default SongList
