# Murmurarium

**Spectral Switchboard 1.0** · deterministic generative radio console

Tune stations that should not be broadcasting yet. The same phrase always
unlocks the same callsign, waveform, DNA, and dream — in the browser and in
the Python CLI.

**Website:** [https://sebby1770.github.io/murmurarium/](https://sebby1770.github.io/murmurarium/)

No server required for the site. `web/engine.js` is a bit-identical port of
`src/murmurarium/simulation.py`.

---

## Open the console

| Path | How |
| --- | --- |
| GitHub Pages | [sebby1770.github.io/murmurarium](https://sebby1770.github.io/murmurarium/) |
| Local static | open `web/index.html` via any static server, or `python -m murmurarium` |
| Python API | `PYTHONPATH=src python -m murmurarium --port 8765` |

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -e .
python -m murmurarium --port 8765 --host 127.0.0.1
```

Open [http://127.0.0.1:8765](http://127.0.0.1:8765).

Dump one transmission without serving:

```bash
PYTHONPATH=src python -m murmurarium --json --seed "glass antenna" --t 1.25
```

---

## What's new in 1.0

- **Onboard engine** — the website runs fully static (GitHub Pages)
- **Python ↔ JS parity** — same seed, same station
- **Night hunt** — five UTC-daily targets with hints and confirmations
- **QSL cards** — download a confirmation PNG (callsign, RST, DNA, trace)
- **Logbook** — local QSO log
- **Fax + beacon** modes
- **Ionosphere / RST / S-meter / band** in the HUD
- **Click the spectrum to tune**, arrow keys to nudge frequency and noise
- **Mobile desk** — stage first, slide-up receiver
- **Relative assets** so project Pages actually loads

Kept from 0.8: AM/FM/noise-burst, waterfall, phosphor, Lissajous, DNA, dreams,
relay codes, bookmarks, session I/O, WAV, challenges, gallery.

---

## Architecture

```text
┌──────────────────────────┐     identical math      ┌──────────────────────────┐
│  src/murmurarium         │ ◄─────────────────────► │  web/engine.js           │
│  simulation.py + rng.py  │   SplitMix64 + SHA-256  │  (GitHub Pages)          │
│  server.py (optional)    │                         │  app.js console          │
└──────────────────────────┘                         └──────────────────────────┘
```

Seeds hash with SHA-256. A SplitMix64 stream shared by Python and JavaScript
means the CLI and the website emit the same packets.

---

## Features

- Deterministic stations from any phrase (unicode, max 256 chars)
- Modes: voice · numbers · morse · hex · SSTV · fax · beacon
- Modulation: AM · FM · noise-burst
- Waterfall, phosphor trails, Lissajous XY, constellation, fax roll
- Station DNA, dream log, decode challenges, leaderboard
- Relay codes (v1 compact payloads; 0.8 JSON codes still decode)
- Night hunt, QSL cards, logbook
- Bookmark banks, session export/import, shareable URLs
- WAV export, gallery, mix/interference blending
- Accessibility: ARIA, skip link, `prefers-reduced-motion`

---

## Keyboard

| Key | Action |
| --- | --- |
| `S` | Scan random station |
| `A` | Auto-scan |
| `F` | Freeze / resume |
| `L` | Live tick |
| `C` | Capture PNG |
| `W` | Export WAV |
| `B` | Bookmark |
| `E` | Export session |
| `Q` | QSL card |
| `H` | Tune next hunt target |
| `↑` `↓` | Nudge frequency |
| `←` `→` | Nudge noise |
| `?` | Keyboard map |
| `Esc` | Close overlays |

Click the spectrum to tune. Click a packet to inspect.

---

## API (optional Python server)

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Health probe |
| `GET` | `/api/transmission` | Full transmission payload |
| `GET` | `/api/stream` | SSE stream |
| `GET` | `/api/presets` | Built-in + daily event presets |
| `GET` | `/api/hunt` | UTC night-hunt targets |
| `GET` | `/api/relay` | Encode station to relay code |
| `POST` | `/api/relay/decode` | Restore a station |
| `POST` | `/api/dna/compare` | Hash overlap score |

---

## Tests

```bash
PYTHONPATH=src python -m unittest discover -s tests
PYTHONPATH=src pytest -q
node --check web/engine.js
node --check web/app.js
npm test
```

Parity tests compare Python and `web/engine.js` on callsign, DNA, phrases,
waveforms, relay codes, and the daily hunt.

---

## Project shape

```text
src/murmurarium/     Python simulation, RNG, optional HTTP server
web/                 Static GitHub Pages console (engine.js + app.js)
tests/               unittest + JS dump helper for parity
.github/workflows/   CI + Pages deploy
```
