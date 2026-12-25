# Deepfield instrument interface

The hub loads one instrument at a time from the self-contained document. Each instrument runs in a sandboxed iframe without access to the hub’s origin or flight log. To replace an instrument, supply a standalone HTML page with a literal `<head>`, inline assets and no required network requests. Keep the stage identifier stable.

Before the instrument runs, its document receives `window.deepfieldMission`. The hub includes a single draft for this stage. Standalone partner pages can provide their own demonstration when the property is absent. The host accepts messages only from its active frame for the active stage.

```js
parent.postMessage({type:"deepfield:draft",stage:"listen",value:{pitch:1600,drift:0}}, "*");
parent.postMessage({type:"deepfield:complete",stage:"listen",value:result}, "*");
```

## Ocean record v1

Set `mode` to `ocean` and keep the star's name and seed. A separate `moon` field names the destination. The optional `source` carries five radio note indices and a crew count from a flight. The two expeditions have independent progress. Older builds skip the ocean records in IndexedDB.

| Stage | Contents |
| --- | --- |
| echo | Normalized x and y, depth in metres, frequency in Hz, confidence, five note indices and a JPEG chart |
| dive | One to six distinct finds, each with a transparent PNG, name, identifier and depth, plus a JPEG, up to 160 normalized route points, elapsed time and whether the player answered the call |
| reef | Name, diversity percentage, cycle, visitor and coral counts, JPEG |
| book | Title and author of the exported story |

The player can request `?view=ocean` or `?view=dive`. The latter requests `quickStart: "dive"` on a fresh hydrophone survey. Both accept `system` in the URL. See [ocean.js](ocean.js) for data limits and [trench.js](trench.js) for navigation. The reduced-size pending photograph and optional search progress belong to the dive draft.

[expedition.js](expedition.js) isolates edits to an earlier instrument while later work exists. A pending revision survives a reload in the `edits` object. Confirming a changed result offers to branch and keeps the original record's drafts intact. Only the active instrument receives its working draft.

## Flight record v1

`version` is 1. The system `name` seeds a 32-bit generator. The seed is derived from trimmed NFC text in lowercase using an FNV-style multiply and XOR over code points. Each completed stage contributes the following fields.

| Stage | Fields |
| --- | --- |
| discover | Candidate index 0 or 1, name, period in days, depth and holdout as fractions, duration in hours, repeat count and light curve JPEG |
| listen | Frequency in MHz, code, decoded message, spectrum JPEG and mono WAV |
| land | Site title, elevation in meters, normalized site coordinates and surface JPEG |
| publish | Journal title after HTML export |

Unfinished stages are null. A compact `drafts` object stores editing state keyed by stage. See [mission.js](mission.js) for limits and validation. A changed upstream result clears later stages on the new branch. An identical replay keeps later stages. During an earlier-stage replay with completed downstream stages, edits stay temporary until submission so the old branch retains its draft.

The new measurements are optional. Files from the first release load without them.

| Field | Contents |
| --- | --- |
| `discover.spectrum` | Detected `gases`, selected `target`, exposure in seconds and a 0–1 confidence score. Gas keys are H2O, CO2, CH4, O2, NH3 and CO. |
| `listen.contact` | Five integer `notes` from 0 to 7, a `reply` of greet, trace or echo, and the fictional `answer`. The pads are numbered 1 to 8. |
| `land.samples` | Up to eight objects with name, detail and normalized x and y coordinates. The rover currently records seven. |
| `discover.moon` | Name, period in days, phase in cycles, relative radius, confidence and selected launch window in hours. |
| `listen.flight` | Destination, elapsed time in seconds, remaining fuel percentage, beacons captured (0–3), assisted flag and optional track of up to 180 equally spaced [x, y, z] positions in metres. |
| `land.outpost` | Name, crew, power, days, stable flag and up to 36 modules with type and normalized x and y coordinates. |

## Moonfall

With `?view=flight`, the host passes `quickStart: "moon"` to the telescope and radio to run their automatic solutions. With a measured moon the receiver creates a pending launch in `drafts.approach`. The simulator runs in the host between Listen and Land. Leaving mid-flight preserves the launch, not the running physics. Accepting a dock updates Listen and opens Land. Skipping the approach is also allowed.

[trajectory.js](trajectory.js) derives gates and rocks from the system, candidate, moon, window and radio code. Motion advances at 90 steps per simulated second. The flight desk exports more detailed telemetry than the compact track used for ghost playback and exhibitions. The model uses arcade physics. A changed route prompts for a branch whenever later work exists, including a partial survey. Confirming an unchanged radio result preserves the recorded approach.

The ordinary offline flight and JSON export contain a single branch. The separate campaign HTML carries a validated list of answered chart systems under `campaign`, one record per system, with at most six records. Opening it imports these flights into the local log. No photographs beyond those included in the flight records are stored.

## Receiver

[radio.js](radio.js) synthesizes a mono 8 kHz signal with 256 symbols of 320 samples each. A drifting pilot marks the carrier. A data tone 100 Hz above it carries a one and a tone 100 Hz below carries a zero. The last of 32 bytes holds a checksum. A low musical layer depends on the orbital period.

The spectrogram evaluates Hann-windowed Goertzel power at 25 Hz intervals. Auto-tune interpolates each pilot peak and estimates a straight line by least squares. The decoder measures energy at the chosen carrier and side frequencies, assembles bytes and checks signal quality and the checksum. The checksum detects accidental errors. All data and messages are fictional. A separate stereo export uses Murmurarium’s image codec for the discovery and survey photographs.

## Build inputs

The five low tones occupy alternating 640 ms slots starting at 0.64 s. The receiver sums energy in the first ten 40 ms windows per slot across eight pitches in an A major pentatonic scale. It measures the actual PCM independently of the system seed. The atmospheric target selects the call, and orbital data shapes the accompanying radio signal.

[choir.js](choir.js) generates the reply and quantizes the selected melodies into an eight-bar arrangement. The mixer renders 16 kHz, 16-bit stereo in a worker where supported. The ship engines in [fleet.js](fleet.js) follow the same event list as the finale soundtrack.

### Bundled instruments

The generated HTML includes the exact bytes of the three standalone partner files, base64-encoded for safe inclusion. The manifest records their source paths and digests. Keep a copy of the tracked `web/deepfield.html` to rebuild from one checkout. A fresh rebuild without the tracked bundle requires the three sibling repositories. The integration check compares each partner document with the corresponding payload.

- StatLab builds `web/deepfield.html` with `npm run build:deepfield`.
- Aether Atlas builds `docs/deepfield.html` with `python3 -m aether_atlas.deepfield --output docs/deepfield.html`.
- Asteria Studio builds `docs/deepfield.html` as part of `python scripts/freeze.py`.
- Murmurarium assembles the bundle with `python3 scripts/deepfield.py --refresh ..` and verifies it with `python3 scripts/deepfield.py --check`.
