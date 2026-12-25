# Changelog

## Unreleased

- Added The Singing Sea, a second Deepfield expedition with hydrophone localization, six animated species, a living reef and a portable illustrated book.
- Added sonar navigation, underwater photography, playable animal calls, three Lost Fleet recorders, four hull finishes, an offline aquarium and video export.
- Added separate storage for ocean records and resumable edits to earlier stages. Opening a Moonfall mission can pass its moon, radio notes and crew to the sea.

- Added Moonfall to Deepfield. Fit a simulated moon in StatLab, fly an approach through six gates, build a station in Aether Atlas and open an interactive exhibition in Asteria Studio.
- Added touch and keyboard piloting, autopilot, chase and cockpit cameras, replay, ghost racing, PNG captures and CSV telemetry. Fly now can run the instruments automatically.
- Protected unfinished downstream drafts when revising an earlier result. Kept v1 flight and Lost Fleet campaign support.

- Added The lost fleet, a six-system Deepfield expedition with a rotating star chart, optional spectroscopy, first contact, rover exploration and a scored film.
- Measured a five-note call directly from each simulated recording. Added a playable receiver, three musical replies and stereo duets.
- Added The Choir, a multivoice sequencer with stereo export. Answer all six worlds to unlock Homecoming, a steerable fleet and a station generated from the voyage.
- Added offline campaign backups, preserved earlier drafts when branching and kept support for original v1 flights.

- Connected StatLab, Murmurarium, Aether Atlas and Asteria Studio into Deepfield, a four-stage offline expedition with saved branches, data exchange and journal export.
- Added audio synthesis, spectral measurements, pilot tracking, two-tone decoding and stereo mission souvenirs.

- Added an eight-planet explorer with interactive globes, sixteen featured views, expanded flight controls, view links, synthesized loops and receiver beacons.
- Added true relative diameter comparisons, a light-time slider, PNG captures and single- or dual-channel transfers into the stereo editor.
- Added a self-contained HTML build of the explorer and darkroom. Planet maps are credited to Solar System Scope under CC BY 4.0.

- Added Spectral darkroom with two editable images per stereo recording, generated landscapes, drawing tools, image and text import, monitor mixing, undo and redo.
- Added portable HTML playback, WAV and PNG exports, and a standalone Python scanner. Tests cover pixel recovery, mono cancellation, channel swaps, invalid inputs and cross-language decoding.
- Added M1 audio postcards. The browser and Python CLI exchange short notes and tuned stations through the sound in a WAV file.
- Added a spectrum and bit inspector with audible interference, single-bit repair, double-bit detection and CRC-32 verification. Added optional local microphone reception in supported browsers.
- Rebuilt the console with a seven-segment dial, separate scope views, a scrolling waterfall, accessible packet controls and station previews.
- Added direct frequency entry, drag tuning, a searchable library and a volume control. Listening and WAV downloads use the same seeded score.
- Replaced label-only tape playback with time-stamped settings, seeking and replay. Version 2 sessions include the tape and support version 1 imports.
- Updated the night hunt to check the frequency, mode and modulation. Fixed missing challenge markers in mixed signals.
- Improved session and API validation, legacy relay handling and Unicode parity. Added receiver, audio and HTTP regression tests.

## 1.0.0 — 2026-09-02

### Added
- **GitHub Pages website** at `web/` — relative assets, 404, manifest, Open Graph image
- **`web/engine.js`** — bit-identical port of the Python simulation (SplitMix64 + SHA-256)
- **Night hunt** — five UTC-daily targets with hints, one-click tune, and local confirmations
- **QSL cards** — designed PNG with callsign, RST, band, locator, DNA, and trace
- **Logbook** — persist QSOs in `localStorage`
- **Fax** and **beacon** transmission modes
- **HUD** — UTC clock, S-meter, RST, SNR, ionosphere layer/skip, hunt progress
- **Click-to-tune** on the spectrum analyzer; arrow keys nudge frequency/noise
- **Mobile desk** — stage-first layout with a slide-up receiver
- **`--json`** CLI dump of a single transmission
- **`GET /api/hunt`** on the optional Python server
- Python ↔ JS **parity tests**

### Changed
- Shared SplitMix64 generator (stations from 0.8 reseeds — this is a major version)
- Relay codes use a v1 string-array payload; 0.8 JSON relays still decode
- Event seeds and hunts keyed to **UTC** date
- Branding: Murmurarium 1.0 (Spectral Switchboard remains the desk subtitle)
- Live stream on the website is a fast local tick (no SSE required)

### Improved
- Receiver HUD, scanline overlay, Share Tech Mono + IBM Plex Sans
- Folding desk sections so the control rail is less overwhelming
- Keyboard map overlay (`?`)
- CI checks `engine.js` / `app.js` and runs parity

## 0.8.0 — 2026-08-10

### Added
- **Modulation modes** — `am` / `fm` / `noise-burst` selectable; reshapes waveform synthesis and spectrum sidebands in `simulation.py`
- **Bookmark banks** — save up to 12 favorite stations in `localStorage` with one-click recall (`B` shortcut)
- **Session export/import** — full console state (station, gallery, bookmarks, leaderboard, dreams) as a JSON file
- **Share URL** — seed + mode (+ modulation) mirrored into query string; full controls remain in the hash
- **Accessibility** — ARIA labels on controls/canvas, skip link, toast `role="status"`, `prefers-reduced-motion` pauses phosphor trails and continuous animation
- **Toast notifications** on save, export, bookmark, share, relay, and session actions
- **CI** — `.github/workflows/ci.yml` runs pytest on Python 3.10–3.12 and `node --check web/app.js`
- **Health** — `GET /api/health` (keeps `/health` alias) reports version from package metadata
- **Rate limiting** — optional sliding-window API throttle + per-IP concurrent SSE stream cap (`--max-streams-per-ip`, `--no-rate-limit`)
- **CORS** — `Access-Control-Allow-Origin: *` and `OPTIONS` preflight on all responses for local static hosting

### Improved
- CLI: `python -m murmurarium --port 8765 --host 127.0.0.1` with clearer startup banner
- Seed clamping: empty/whitespace → default station; length capped at 256; unicode seeds stay deterministic
- Relay encode/decode includes `modulation`
- Expanded unit tests for deterministic waveforms, payload shape (`signalGrade`, `bandPlan`, `spectrum`), relay roundtrips, DNA scores in `[0, 1]`, and input clamping
- README rewrite: architecture, API table, keyboard map, screenshot region guide

### Docs / packaging
- Version bump to **0.8.0** (`pyproject.toml`, package `__version__`, `package.json`)

## 0.7.0 — 2026-07-07

### Added
- **Relay codes** — compact base64 station payloads via `/api/relay` encode and `/api/relay/decode`
- **Dream journal** — save dreams to localStorage with callsign, mood, and coherence
- **DNA compare** — paste another hash to score overlap via `/api/dna/compare`
- Animated **Lissajous** scope drift tied to live time

### Improved
- Relay import restores full station state including mix parameters

## 0.6.0 — 2026-07-07

### Added
- **Station DNA** fingerprint with codon bars, resonance score, and hybrid overlap when mixing
- **Dream log** — procedural surreal narratives woven from strongest packet phrases
- **Lissajous XY scope** mini-plot on the signal canvas
- **WAV export** — download the current carrier as an 8 kHz audio snippet (`W` shortcut)

### Improved
- Mixed stations now report DNA hybrid compatibility scores

## 0.5.0 — 2026-07-07

### Added
- **Waterfall spectrogram** canvas overlay scrolling spectrum history
- **Live SSE toggle** button wiring the existing `/api/stream` endpoint
- **Keyboard shortcuts**: S scan, F freeze, L live, A auto-scan, C capture, ? help
- **Challenge leaderboard** persisted in localStorage with grade and coherence
- **Gallery export** downloads saved stations as JSON
- **Band plan** panel showing top five spectrum bins
- **Signal grade** (A–D) and **interference** telemetry in analysis

### Improved
- Analysis payload now includes `signalGrade`, `interference`, and `bandPlan`
- Waterfall rendering blends trace/amber/hot palette by amplitude

## 0.4.0 — 2026-07-07

### Added
- **Decode challenge** mode with hidden word guessing per station
- **Constellation map** mini-graph of packet stars and link edges
- **Daily event seed** preset via `/api/presets` and Event button
- **Auto-scan** mode cycling random stations every 4.2s
- **Tape recorder** capturing coherence frames with playback

### Improved
- Presets API for programmatic station loading
- Challenge hint panel and solve status in UI

## 0.3.0 — 2026-07-07

### Added
- **Station mixing**: blend a second station phrase with adjustable interference amount
- **SSTV slowscan mode** with dedicated decode output and scanline visualization
- **SSE stream endpoint** (`/api/stream`) for server-pushed signal updates
- **Phosphor persistence** canvas layer for CRT-style trails
- **VU meter** tied to signal level
- **Station gallery** saved to localStorage with one-click recall
- **Fullscreen** stage mode

### Improved
- Mix-aware analysis metadata (`mixAmount`, `mixSeed`)
- Shareable URL state now includes mix parameters

## 0.2.0 — 2026-07-07

### Added
- **Transmission modes**: voice decode, numbers station, morse relay, and hex dump — each with unique packet phrases, bands, and decoded output
- **Tape timeline** panel showing coherence history across recent signal snapshots
- **Shareable station links** via URL hash state (seed, frequency, noise, packets, mode)
- **Share button** copies the current station URL to clipboard
- **Cipher preset** and expanded palette library
- **Noise-floor audio synthesis** tied to the noise slider

### Improved
- Signal analysis telemetry (coherence, dominant frequency, strongest packet, link density)
- Packet stack and scan log UI panels
- Health endpoint now reports version `0.2.0`

### Tests
- Mode-specific decode output tests
- Invalid mode fallback test
