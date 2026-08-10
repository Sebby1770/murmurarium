# Spectral Switchboard

**Package:** `spectral-switchboard` · **Module:** `murmurarium` · **Version:** 0.8.0

A deterministic generative radio / signal console. Python synthesizes transmission
state from a text seed; vanilla JavaScript paints a cyber oscilloscope, spectrum
analyzer, waterfall, radar packet map, and control desk. Zero required pip
dependencies at runtime (stdlib only).

---

## Architecture

```text
┌─────────────────────┐     JSON / SSE      ┌──────────────────────────┐
│  murmurarium        │ ──────────────────► │  web/ (vanilla JS)       │
│  simulation.py      │  build_transmission │  app.js · styles.css     │
│  server.py (stdlib) │ ◄────────────────── │  canvas UI + localStorage│
└─────────────────────┘     query params    └──────────────────────────┘
```

| Layer | Role |
| --- | --- |
| `src/murmurarium/simulation.py` | Pure deterministic signal math: waveforms, spectrum, packets, DNA, dreams, relay codecs, AM/FM/noise-burst modulation |
| `src/murmurarium/server.py` | `ThreadingHTTPServer` serving `web/` + JSON/SSE APIs, CORS, health, optional rate limits |
| `web/` | Vanilla JS console — no bundler, no framework |
| `tests/` | unittest / pytest suite (stdlib + optional pytest) |

Seeds hash to stable integers (`sha256` → int). The same seed + controls always
yields the same transmission payload.

---

## Quick Start

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -e .
python -m murmurarium --port 8765 --host 127.0.0.1
```

Open [http://127.0.0.1:8765](http://127.0.0.1:8765).

From a source checkout without install:

```bash
PYTHONPATH=src python -m murmurarium --port 8765 --host 127.0.0.1
```

### CLI

```text
python -m murmurarium [--host HOST] [--port PORT]
                      [--max-streams-per-ip N] [--no-rate-limit]
```

| Flag | Default | Meaning |
| --- | --- | --- |
| `--host` | `127.0.0.1` | Bind address |
| `--port` | `8000` | Bind port |
| `--max-streams-per-ip` | `3` | Cap concurrent `/api/stream` connections per client IP |
| `--no-rate-limit` | off | Disable sliding-window API throttle |

Also available as the console script `spectral-switchboard` after install.

---

## Features (0.8.0)

- **Deterministic stations** from any phrase (unicode, clamped length)
- **Transmission modes**: voice · numbers · morse · hex · SSTV
- **Modulation modes**: AM · FM · noise-burst (shapes waveform + spectrum)
- **Waterfall**, phosphor trails, Lissajous XY, constellation map
- **Station DNA**, dream log, decode challenges + leaderboard
- **Relay codes** (base64 station payloads)
- **Bookmark banks** (up to 12 favorites in `localStorage`)
- **Session export/import** of full console state as JSON
- **Share URL** with seed + mode in query and full state in hash
- **WAV** carrier export, gallery, mix/interference blending
- **Accessibility**: ARIA labels, skip link, `prefers-reduced-motion` pauses heavy animation
- **CI** on Python 3.10–3.12 + Node syntax check of `web/app.js`

---

## API

All JSON endpoints set `Access-Control-Allow-Origin: *` for local static hosting.

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Health probe (`ok`, `name`, `version`, `module`). Alias: `/health` |
| `GET` | `/api/transmission` | Full transmission payload for current controls |
| `GET` | `/api/stream` | SSE stream of transmissions (interval clamped 0.2–2.0s) |
| `GET` | `/api/presets` | Built-in + daily event presets |
| `GET` | `/api/relay` | Encode current station to compact relay code |
| `POST` | `/api/relay/decode` | Body `{ "code" }` → restored station fields |
| `POST` | `/api/dna/compare` | Body `{ "left", "right" }` → `{ score ∈ [0,1], overlap }` |
| `OPTIONS` | `*` | CORS preflight |

### `/api/transmission` query parameters

| Param | Default | Notes |
| --- | --- | --- |
| `seed` | `numbers station for houseplants` | Station phrase (max 256 chars) |
| `frequency` | `7.13` | Clamped 1.0–19.9 |
| `noise` | `0.32` | Clamped 0–1 |
| `packets` | `18` | Clamped 6–40 |
| `t` | `0` | Time offset (seconds) |
| `mode` | `voice` | `voice` \| `numbers` \| `morse` \| `hex` \| `sstv` |
| `modulation` | `am` | `am` \| `fm` \| `noise-burst` |
| `mix_seed` | _(empty)_ | Secondary station phrase |
| `mix_amount` | `0` | Blend 0–1 |

### Payload highlights

- `signal` — callsign, decoded phrase, carrier, stability, palette
- `waveform` — 160 normalized samples
- `spectrum` — 36 `{ hz, amp }` bins
- `analysis` — `signalGrade` (A–D), `bandPlan` (top 5), coherence, interference
- `packets` / `links` — radar bursts and gain-weighted connections
- `dna`, `dream`, `lissajous`, `constellation`, `challenge`, `timeline`, `vu`
- `modulation` — active carrier modulation

Example:

```bash
curl -s "http://127.0.0.1:8765/api/transmission?seed=glass%20antenna&modulation=fm" | head
curl -s "http://127.0.0.1:8765/api/health"
```

---

## Keyboard map

| Key | Action |
| --- | --- |
| `S` | Scan random station |
| `F` | Freeze / resume |
| `L` | Live SSE stream toggle |
| `A` | Auto-scan toggle |
| `C` | Capture stage PNG |
| `W` | Export carrier WAV |
| `B` | Bookmark current station |
| `E` | Export full session JSON |
| `?` | Show shortcut legend |

(Keys are ignored while focus is in an input, textarea, or select.)

---

## Screenshots (console regions)

When capturing the running console you should see:

1. **Stage (left)** — CRT grid backdrop, green/amber **waveform trace** along the top, **spectrum bars** mid-left, rotating **radar sweep** with packet glyphs, mini **constellation** and **Lissajous XY** scopes, scrolling **waterfall** underlay, vertical **VU meter**.
2. **Readout** — decoded sentence and packet hover text over the lower stage.
3. **Receiver desk (right)** — station phrase, transmission mode, **modulation selector**, mix controls, **bookmark bar**, preset chips, action toolbar, relay/DNA/dream panels, telemetry grade + band plan, packet stack, tape, timeline, scan log.

Palette names shift with seed (e.g. *ion orchard*, *midnight pager*).

---

## Tests

```bash
# unittest (no extra deps)
PYTHONPATH=src python -m unittest discover -s tests

# pytest (CI installs it)
PYTHONPATH=src pytest -q

# JS parse check
node --check web/app.js

# npm wrappers
npm test
npm run check:js
```

Coverage includes deterministic waveforms, API payload shape (`signalGrade`,
`bandPlan`, `spectrum`), relay encode/decode roundtrips, DNA scores in `[0, 1]`,
input clamping (empty / long / unicode seeds), and modulation mode differences.

---

## Project shape

```text
src/murmurarium/     Python simulation + HTTP server
web/                 Vanilla console UI (HTML/CSS/JS)
tests/               Unit tests
.github/workflows/   CI (pytest matrix + node --check)
```

---

## Why

Because it is more fun when a web app feels like tuning into a station that
should not be broadcasting yet.
