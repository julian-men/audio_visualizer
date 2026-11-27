# Local Music Player (iTunes-style) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the single-file Pulse / Field visualizer into a personal, persistent local music library with an early-iTunes UI, Cover Flow, and a toggleable visualizer.

**Architecture:** Pure logic (LRC parsing, IndexedDB library, tag import, queue helpers) lives in `src/lib/` and is unit-tested with Vitest + fake-indexeddb. The existing canvas drawing code moves out of `App.jsx` into a `Visualizer` component. `App.jsx` becomes the orchestrator: library state, one persistent `<audio>` element plus Web Audio graph, and layout (Toolbar → Cover Flow *or* Visualizer → Song List).

**Tech Stack:** React 19, Vite 8, plain CSS, `music-metadata` (tag parsing), IndexedDB (no wrapper lib). Tests: `vitest`, `fake-indexeddb`.

**Spec:** `docs/superpowers/specs/2026-11-26-local-music-player-design.md`

## Global Constraints

- Target: Chrome, run via `npm run dev`. `vite.config.js` pins `server: { port: 5173, strictPort: true }`.
- Library size is dozens of tracks: load every record at startup, no virtualisation, no lazy blob loading.
- Accepted audio: `audio/*,.mp3,.wav,.ogg,.m4a`. Custom covers: `image/*`. Lyrics: `.lrc,text/plain`.
- Never modify the owner's files on disk. Only copies are stored.
- No Apple logos, icons or image assets. The iTunes feel comes only from CSS.
- YAGNI: no playlists, shuffle, repeat, search, sorting, tag editing, sharing, backend.
- Commits: plain messages, **no `Co-Authored-By` or any Claude attribution lines**.
- There is exactly one `<audio>` element for the app's lifetime. `createMediaElementSource` can only be called once per element, so the audio element must never unmount or remount, including when the visualizer is toggled.

## Review Focus

1. **Unparseable or tagless file:** if `music-metadata` throws or the file has no tags, the track is still added. Title = filename without extension, artist/album = `''`, cover = null. Test in Task 2.
2. **Deleting the playing or selected track:** playback stops, the audio src clears, and the selection moves to a neighbour (or to null if the library is empty). No crash. Test for `neighbourId` in Task 2, manual check in Task 5.
3. **Toggling the visualizer mid-playback:** the canvas mounts fresh, so the animation loop must start on the new canvas. When paused, the canvas shows a static frame, not blank. Manual check in Task 4.
4. **Switching tracks with lyrics:** the new track's own `.lrc` (or none) is used, and caption and beat state reset. A track's lyrics persist across reloads. Manual check in Task 4/5.
5. **Storage write failure (quota or other):** a readable error shows in the LCD/error bar, and in-memory state is not updated for the failed write. Manual check in Task 3 (simulate by throwing in `addTrack`).

---

### Task 1: Test tooling, port pin, extract LRC/time helpers

**Files:**
- Modify: `package.json` (add `"test": "vitest run"`, devDeps `vitest`, `fake-indexeddb`, dep `music-metadata`)
- Modify: `vite.config.js` (add `server: { port: 5173, strictPort: true }`, `test: { environment: 'node' }`)
- Create: `src/lib/lrc.js`
- Modify: `src/App.jsx` (import from `./lib/lrc.js`, delete local copies)
- Test: `src/lib/lrc.test.js`

**Interfaces:**
- Produces: `parseLrc(text: string) => Array<{ time: number, text: string }>` (sorted ascending), `formatTime(seconds: number) => string`. Moved unchanged from `App.jsx`.

- [ ] **Step 1:** `npm install music-metadata && npm install -D vitest fake-indexeddb`, add the `test` script and the vite config entries.
- [ ] **Step 2: Write failing tests** in `src/lib/lrc.test.js`:
  - `parseLrc('[00:12.50]hello\n[00:03]first\n[01:00.1][01:30]chorus\n[00:05]')` deep-equals `[{time:3,text:'first'},{time:12.5,text:'hello'},{time:60.1,text:'chorus'},{time:90,text:'chorus'}]` (the empty-lyric line is dropped).
  - `formatTime(0) === '0:00'`, `formatTime(65.9) === '1:05'`, `formatTime(NaN) === '0:00'`.
- [ ] **Step 3:** Run `npm test`. Expected: FAIL (module not found).
- [ ] **Step 4:** Move `parseLrc` and `formatTime` into `src/lib/lrc.js` as named exports, then import them in `App.jsx`.
- [ ] **Step 5:** Run `npm test && npm run lint && npm run build`. Expected: all pass, and the app still works via `npm run dev`.
- [ ] **Step 6:** Commit: `git commit -m "Add vitest, pin dev port, extract lrc helpers"`

---

### Task 2: Library storage, track import, queue helpers

**Files:**
- Create: `src/lib/library.js`, `src/lib/importTrack.js`, `src/lib/tracks.js`
- Test: `src/lib/library.test.js`, `src/lib/importTrack.test.js`, `src/lib/tracks.test.js`

**Interfaces:**
- Track record shape (stored and in-memory):
  `{ id: string, audio: Blob, fileName: string, title: string, artist: string, album: string, duration: number, cover: Blob|null, customCover: Blob|null, lrc: string|null, addedAt: number }`
- `library.js` (DB name `'local-music-player'`, version 1, object store `'tracks'`, keyPath `'id'`):
  - `listTracks() => Promise<Track[]>`, sorted by `addedAt` ascending
  - `addTrack(track: Track) => Promise<void>`
  - `updateTrack(id: string, patch: Partial<Track>) => Promise<Track>` (returns the merged record, rejects if the id is missing)
  - `deleteTrack(id: string) => Promise<void>`
  - `requestPersistence() => Promise<void>` (calls `navigator.storage?.persist?.()`, swallows errors)
- `importTrack.js`: `trackFromFile(file: File, parse = parseBlob) => Promise<Track>`. `id` from `crypto.randomUUID()`, `addedAt` = `Date.now()`. Cover = first `common.picture` as `new Blob([data], { type: format })`. Duration = `format.duration ?? 0`.
- `tracks.js`:
  - `coverFor(track) => Blob|null` (customCover → cover → null)
  - `nextId(tracks, id) => string|null`, `previousId(tracks, id) => string|null` (null at the ends, or when id isn't found)
  - `neighbourId(tracks, id) => string|null` (the id after `id`, else the one before, else null; for use after deletion)

- [ ] **Step 1: Write failing tests:**
  - `library.test.js` (`import 'fake-indexeddb/auto'`; reset between tests with `indexedDB = new IDBFactory()` from `fake-indexeddb`, then re-import or open fresh). Cases:
    - adding records with `addedAt` 2 then 1 makes `listTracks()` return them ordered 1, 2
    - `updateTrack(id, { lrc: 'x' })` returns the record with `lrc === 'x'` and the other fields kept; a later `listTracks()` reflects it
    - `updateTrack('missing', {})` rejects
    - after `deleteTrack(id)`, `listTracks()` no longer contains it
    - a stored `audio` Blob round-trips: `await (await listTracks())[0].audio.text() === 'abc'`
  - `importTrack.test.js` (pass a fake `parse`):
    - with `parse` resolving `{ common: { title:'T', artist:'A', album:'B', picture:[{ data:new Uint8Array([1,2]), format:'image/png' }] }, format: { duration: 12 } }`, the result has `title 'T'`, `artist 'A'`, `album 'B'`, `duration 12`, `cover.type === 'image/png'`, `cover.size === 2`, `customCover null`, `lrc null`, `fileName 'song.mp3'`, `audio` equal to the file
    - with `parse` rejecting, for `new File(['x'], 'My Demo v2.mp3')`: `title 'My Demo v2'`, `artist ''`, `album ''`, `duration 0`, `cover null`
    - with `parse` resolving `{ common: {}, format: {} }`: title falls back to the filename stem
  - `tracks.test.js`, using `t = [{id:'a'},{id:'b'},{id:'c'}]`:
    - `nextId(t,'a') === 'b'`, `nextId(t,'c') === null`, `previousId(t,'a') === null`, `previousId(t,'c') === 'b'`, `nextId(t,'zz') === null`
    - `neighbourId(t,'b') === 'c'`, `neighbourId(t,'c') === 'b'`, `neighbourId([{id:'a'}],'a') === null`
    - `coverFor({customCover:X, cover:Y}) === X`, `coverFor({customCover:null, cover:Y}) === Y`, `coverFor({customCover:null, cover:null}) === null`
- [ ] **Step 2:** Run `npm test`. Expected: the new tests FAIL.
- [ ] **Step 3:** Implement the three modules to the interfaces above. `library.js` opens the DB lazily, caching the promise, and wraps IDB requests in promises.
- [ ] **Step 4:** Run `npm test && npm run lint`. Expected: PASS.
- [ ] **Step 5:** Commit: `git commit -m "Add IndexedDB track library, tag import, queue helpers"`

---

### Task 3: App shell: library state, toolbar, song list, playback

Replaces the magazine layout. After this task the app is a working player with no Cover Flow or visualizer yet (that space shows a placeholder).

**Files:**
- Create: `src/components/Toolbar.jsx`, `src/components/SongList.jsx`
- Modify: `src/App.jsx` (remove all magazine JSX; keep the audio graph and drawing code in place for now but don't render the canvas)
- Modify: `src/App.css` (rewrite: iTunes window chrome, toolbar, LCD, list)

**Interfaces:**
- Consumes: `library.js`, `importTrack.js`, `tracks.js`, `formatTime`.
- `Toolbar` props: `{ isPlaying, canPlay, onPlayPause, onPrevious, onNext, volume, onVolume, nowPlaying: Track|null, progress, duration, onSeek, showVisualizer, onToggleVisualizer, onAddFiles(files: File[]) }`. The LCD shows title, artist, elapsed/total and a seek bar. When nothing is loaded it shows a neutral idle message.
- `SongList` props: `{ tracks, selectedId, playingId, onSelect(id), onPlay(id), onRemove(id) }`. Columns: Name, Time, Artist, Album. The playing row gets a `🔊` glyph. Double-click plays. The remove action is the builder's choice (e.g. a × button on hover, or the Delete key on the selected row).
- App state produced for later tasks: `tracks: Track[]`, `selectedId`, `playingId`, `setTracks`, `replaceTrack(track)` (swaps the record by id in state), `error` / `setError`, `audioRef`, `analyserRef`, `isPlaying`.

- [ ] **Step 1:** In `App.jsx`, load with `listTracks()` on mount, call `requestPersistence()`, and select the first track.
- [ ] **Step 2:** For adding: both the Toolbar's Add (multi-file `<input>`, `accept` from Global Constraints) and drag-and-drop on the window go through `addFiles(files)`. It runs `trackFromFile` then `addTrack` for each file. On success it appends to state; on a thrown error it calls `setError('Could not save <fileName>: <message>')` and skips that file.
- [ ] **Step 3:** For playback: `playTrack(id)` revokes the previous object URL, sets the audio src to `URL.createObjectURL(track.audio)`, sets up the audio graph (existing `setupAudioGraph`), and plays. `onEnded` calls `nextId` → `playTrack` or stops. Previous/Next use `previousId`/`nextId`.
- [ ] **Step 4:** For removing: `removeTrack(id)` calls `deleteTrack`. If `id === playingId` it pauses, clears the src and sets `playingId` to null. It then sets the selection to `neighbourId(tracks, id)` (computed before removal) and drops the track from state.
- [ ] **Step 5:** Write the CSS. Brushed-metal gradient toolbar with round aqua-ish transport buttons, a rounded LCD panel in pale yellow-green, and a white list with alternating light-blue stripes, a blue selected row and Lucida Grande/system-ui 11–12px type. The middle area is a fixed-height dark panel; Cover Flow will go there in Task 5.
- [ ] **Step 6: Verify manually** with `npm run dev` in Chrome:
  1. Add 3 MP3s (one without tags); they appear in order, and the tagless one shows its filename.
  2. Double-click plays; the LCD updates; seek and volume work.
  3. Next/Previous work, and a track ending moves to the next one.
  4. Reload the page: the tracks are still listed and still play.
  5. Remove the playing track: playback stops and the selection moves.
  6. Review Focus 5: temporarily make `addTrack` throw, add a file, see the error and confirm it isn't listed. Then revert.
- [ ] **Step 7:** Run `npm test && npm run lint && npm run build`. Expected: PASS.
- [ ] **Step 8:** Commit: `git commit -m "Replace magazine layout with iTunes-style library and playback"`

---

### Task 4: Visualizer component, toggle, per-track lyrics

**Files:**
- Create: `src/visualizer/Visualizer.jsx` (canvas + draw loop + `fitLyricText`/`lyricFont`, moved from `App.jsx`), `src/visualizer/VisualizerSettings.jsx`
- Modify: `src/App.jsx`, `src/App.css`

**Interfaces:**
- `Visualizer` props: `{ analyserRef, audioRef, isPlaying, lyrics: Array<{time,text}>, settings }`. It owns its canvas ref, rAF loop, and the caption, level and beat refs. It resets the caption and beat refs when `lyrics` changes identity. On mount it starts the loop if `isPlaying`, otherwise it draws one frame if the analyser exists. On unmount it cancels the loop.
- `settings`: `{ mode, showCaptions, captionStyle, lyricSize, lyricX, lyricY, lyricReaction, beatSensitivity }`. Defaults stay as in the current `App.jsx`: `'bars', true, 'minimal', 24, 50, 82, 1, 1`. These live in App state (not persisted).
- `VisualizerSettings` props: `{ settings, onChange(patch), hasTrack, hasLyrics, onLyricFile(file: File) }`. It holds the preset buttons (`VISUAL_PRESETS`), the caption toggle and style, the lyric sliders, beat sensitivity, and an "Attach .lrc" input. Show it only while the visualizer is on.
- App: `showVisualizer` state (default false) swaps the middle panel between the Cover Flow area and `<Visualizer>`. `<audio>` stays outside both. Lyrics are `useMemo(() => parseLrc(playingTrack?.lrc ?? ''), [playingTrack?.lrc])`. On an attached `.lrc`, `updateTrack(playingId, { lrc: text })` then `replaceTrack`. If parsing gives nothing, show the existing "did not contain readable timestamped lyrics" error and don't save.
- Canvas colours: adapt to the dark panel (builder's call). Keep the drawing math as-is.

- [ ] **Step 1:** Move the drawing code into `Visualizer.jsx` and wire the toggle and settings.
- [ ] **Step 2: Verify manually:**
  1. Toggle on while playing: it animates immediately (Review Focus 3). Toggle off and on again: still animating. The audio never cuts out.
  2. Toggle on while paused: a static frame, not blank.
  3. All 4 presets work and beat sensitivity changes the pulse.
  4. Attach an `.lrc` to track A: lyrics sync. Play track B: no lyrics from A. Reload and play A: lyrics are back (Review Focus 4).
- [ ] **Step 3:** Run `npm test && npm run lint && npm run build`. Expected: PASS.
- [ ] **Step 4:** Commit: `git commit -m "Move visualizer into toggleable panel with per-track lyrics"`

---

### Task 5: Cover Flow and custom covers

**Files:**
- Create: `src/components/CoverFlow.jsx`, `src/hooks/useObjectUrl.js`
- Modify: `src/App.jsx`, `src/App.css`

**Interfaces:**
- `useObjectUrl(blob: Blob|null) => string|null`. Creates the URL in an effect and revokes it on change or unmount.
- `CoverFlow` props: `{ tracks, selectedId, onSelect(id), onPlay(id), onSetCover(id, file: File) }`.
  - One cover per track, with the image from `coverFor(track)`. If that's null, a default placeholder (CSS/SVG, no Apple assets).
  - The selected cover is centred and facing forward. Others are offset left or right, rotated about Y (±~60°), and slightly recessed. All covers have a CSS reflection (e.g. `-webkit-box-reflect`, fine in Chrome). Transitions are animated.
  - Navigation: click a side cover to select it; ←/→ keys while focused; a range slider underneath (0…n-1). Double-clicking the centre cover plays it. The selected title/artist shows under the covers.
  - Custom cover: the builder chooses how it's exposed (e.g. a "Set cover…" button under the centre cover, shown only when `track.cover` is null, per the spec). Picking an image calls `onSetCover`.
- App: `onSetCover` calls `updateTrack(id, { customCover: file })` then `replaceTrack`, with errors going to `setError`. Selection is shared with `SongList`, so selecting in one moves the other.
- An empty library shows an empty state ("Add music to get started") instead of covers.

- [ ] **Step 1:** Implement `useObjectUrl` and `CoverFlow`, then mount it in the middle panel when `showVisualizer` is false.
- [ ] **Step 2: Verify manually:**
  1. Cover Flow shows the embedded art. The tagless track shows the placeholder.
  2. Arrow keys, clicking and the slider all move it, and the song list selection follows. Clicking a list row moves Cover Flow.
  3. Double-clicking the centre cover plays it.
  4. Set a custom cover on the tagless track: it shows immediately and survives a reload. Tracks with embedded art don't offer the option.
  5. Remove the selected track while it's centred: Cover Flow settles on its neighbour (Review Focus 2). With an empty library you get the empty state.
- [ ] **Step 3:** Run `npm test && npm run lint && npm run build`. Expected: PASS.
- [ ] **Step 4:** Commit: `git commit -m "Add Cover Flow with per-track custom covers"`
