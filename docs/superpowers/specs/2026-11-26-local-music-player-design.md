# Local Music Player (iTunes-style) — Design

Date: 2026-11-26

## Intent

Repurpose the Pulse / Field audio visualizer into a **personal player for the owner's own unreleased tracks**. Inspiration: untitled (a home for unreleased music), but local-only: no accounts, no sharing, no server. The look is early iTunes (the Cover Flow era, ~2006–2008). The existing visualizer stays, and you can turn it on and off.

Success: the owner drops in their MP3s, they're still there after closing the browser, and they can browse them in Cover Flow, play them, and switch on the visualizer.

## Goals

- Add local audio files (MP3, plus the formats already accepted: WAV, OGG, M4A) to a library that persists across sessions.
- Read title / artist / album / duration / embedded cover art from each file's tags.
- Early-iTunes UI: brushed-metal/gradient toolbar with transport controls, an LCD-style "now playing" display (title, artist, progress), Cover Flow, and a song list.
- Cover Flow: the selected cover faces forward in the center, neighbours are angled in 3D on each side, and covers have a reflection underneath. You can move through it with a click, the arrow keys, or a scrubber/slider beneath it. Selecting a cover selects its track in the list (and vice versa).
- Visualizer toggle button in the toolbar. When it's on, the visualizer canvas replaces the Cover Flow area. When it's off, Cover Flow shows. The song list stays visible either way.
- Keep the existing visualizer features: the 4 presets, beat detection + sensitivity, and `.lrc` synced lyrics with style/size/position/reaction controls.
- Custom cover image: for a track with no embedded art, the owner can replace that track's placeholder with their own image file (per track).
- Remove a track from the library.

## Non-goals (YAGNI)

- Playlists, shuffle, repeat, search, sorting columns, ratings, play counts.
- Editing tags/metadata (a missing title falls back to the filename, and a missing artist/album to blank/"Unknown").
- Sharing, accounts, any backend, syncing between devices.
- Mobile-first layout (it just has to not break on narrow screens).

## Anti-goals

- Never modify or delete the owner's original files on disk.
- Don't reproduce Apple's actual logos, icons or image assets. Recreate the *feel* with CSS gradients, typography and layout.

## Constraints

- Existing stack: React 19 + Vite 8, plain CSS, no router. Keep it.
- Browsers can't remember disk file paths, so the library stores **copies** of the audio in the browser.
- Storage can be wiped if the user clears site data. That's acceptable.
- Target browser: **Chrome**, run locally via `npm run dev`. Pin the Vite dev server port (`strictPort: true`) so the IndexedDB origin, and with it the library, never changes.
- Library size: **dozens of tracks**. Loading all records at startup is fine. No virtualisation or lazy blob loading.
- Build on the current working copy of `src/App.jsx` / `App.css` (presets + beat detection are uncommitted), not `HEAD`.

## Approaches considered

| Approach | Trade-off |
|---|---|
| **A. Copy tracks into IndexedDB** (picked) | Works in all browsers, survives restarts, least code. Uses extra disk space, and clearing site data loses the library. |
| B. File System Access API folder link | No copies, mirrors a real folder. Chrome/Edge only, permission prompt each visit. |
| C. Local Node server watching a folder | Most "real". Two processes to run, overkill for a personal player. |

The owner picked **A**. B remains a cheap later swap if the library grows large.

## Decided

- **Storage:** IndexedDB. One record per track: `id`, audio `Blob`, `title`, `artist`, `album`, `duration`, embedded cover `Blob` (or null), custom cover `Blob` (or null), `.lrc` text (or null), `addedAt`. Call `navigator.storage.persist()` once. Show a readable error if a write fails (e.g. quota).
- **Cover Flow is one cover per track.** Tracks are individual songs, not albums. Cover image priority: custom image → embedded art → default placeholder.
- **Tag parsing:** use a small existing library (`music-metadata`'s `parseBlob`), not a hand-written ID3 parser.
- **Visualizer toggle:** a toolbar button. The visualizer takes over the Cover Flow area. The visualizer's settings (preset, beat sensitivity, lyric controls) appear only while it's on.
- **Lyrics:** an `.lrc` file is attached to a specific track and saved with it, so it reloads when that track plays.
- **Playback:** double-clicking a song in the list or the centered cover plays it. Toolbar has previous / play-pause / next and volume. When a track ends, the next track in the list plays. Stop after the last.
- **Song list columns:** Name, Time, Artist, Album, in the order tracks were added. The playing track is marked with a speaker glyph.
- **Adding tracks:** an "Add" button (multi-file picker) and drag-and-drop onto the window.
- **Old UI:** the magazine layout (masthead, intro, editorial sections) is removed.

## Builder's calls

- Component/file split (e.g. moving visualizer drawing, IndexedDB helpers and Cover Flow into their own modules).
- Exact Cover Flow geometry, animation timing, reflection technique.
- Visualizer canvas colours/background to suit the iTunes look (the current magazine red accent can change).
- Exact iTunes-style styling details (gradients, fonts, LCD look) within the anti-goal above.
- Default placeholder artwork design (CSS or a generated SVG, not an Apple asset).
- How the custom-cover and remove-track actions are exposed (context menu, buttons, etc.).
