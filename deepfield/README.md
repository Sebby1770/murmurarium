# Deepfield instrument interface

The hub loads one instrument at a time from the self-contained document. Each instrument runs in a sandboxed iframe without access to the hub’s origin or flight log. To replace an instrument, supply a standalone HTML page with a literal `<head>`, inline assets and no required network requests. Keep the stage identifier stable.

Before the instrument runs, its document receives `window.deepfieldMission`. The hub includes a single draft for this stage. Standalone partner pages can provide their own demonstration when the property is absent. The host accepts messages only from its active frame for the active stage.

```js
parent.postMessage({type:"deepfield:draft",stage:"listen",value:{pitch:1600,drift:0}}, "*");
parent.postMessage({type:"deepfield:complete",stage:"listen",value:result}, "*");
```

## Flight record v1

`version` is 1. The system `name` seeds a 32-bit generator. The seed is derived from trimmed NFC text in lowercase using an FNV-style multiply and XOR over code points. Each completed stage contributes the following fields.

| Stage | Fields |
| --- | --- |
| discover | Candidate index 0 or 1, name, period in days, depth and holdout as fractions, duration in hours, repeat count and light curve JPEG |
| listen | Frequency in MHz, code, decoded message, spectrum JPEG and mono WAV |
| land | Site title, elevation in meters, normalized site coordinates and surface JPEG |
| publish | Journal title after HTML export |

Unfinished stages are null. A compact `drafts` object stores editing state keyed by stage. See [mission.js](mission.js) for limits and validation. A changed upstream result clears later stages on the new branch. An identical replay keeps later stages. Exported flights include only one branch and no browser history.

## Receiver

[radio.js](radio.js) synthesizes a mono 8 kHz signal with 256 symbols of 320 samples each. A drifting pilot marks the carrier. A data tone 100 Hz above it carries a one and a tone 100 Hz below carries a zero. The last of 32 bytes holds a checksum. A low musical layer depends on the orbital period.

The spectrogram evaluates Hann-windowed Goertzel power at 25 Hz intervals. Auto-tune interpolates each pilot peak and estimates a straight line by least squares. The decoder measures energy at the chosen carrier and side frequencies, assembles bytes and checks signal quality and the checksum. The checksum detects accidental errors. All data and messages are fictional. A separate stereo export uses Murmurarium’s image codec for the discovery and survey photographs.

## Build inputs

The generated HTML includes the exact bytes of the three standalone partner files, base64-encoded for safe inclusion. The manifest records their source paths and digests. Keep a copy of the tracked `web/deepfield.html` to rebuild from one checkout. A fresh rebuild without the tracked bundle requires the three sibling repositories. The integration check compares each partner document with the corresponding payload.

- StatLab builds `web/deepfield.html` with `npm run build:deepfield`.
- Aether Atlas builds `docs/deepfield.html` with `python3 -m aether_atlas.deepfield --output docs/deepfield.html`.
- Asteria Studio builds `docs/deepfield.html` as part of `python scripts/freeze.py`.
- Murmurarium assembles the bundle with `python3 scripts/deepfield.py --refresh ..` and verifies it with `python3 scripts/deepfield.py --check`.
