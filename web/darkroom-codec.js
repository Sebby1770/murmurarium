// Two luminance images are carried by the sum and difference of a PCM stereo pair.
export const WIDTH = 288, HEIGHT = 128, RATE = 24000;
export const SIZE = 1024, FADE = 128, STEP = SIZE + FADE, FIRST = 10;
export const SAMPLES = STEP * WIDTH, SECONDS = SAMPLES / RATE;
const PILOT = 4, TAU = Math.PI * 2;
const cosine = Float64Array.from({length: SIZE}, (_, i) => Math.cos(TAU * i / SIZE));
const sine = Float64Array.from({length: SIZE}, (_, i) => Math.sin(TAU * i / SIZE));
const ramp = Float64Array.from({length: FADE}, (_, i) => .5 - .5 * Math.cos(Math.PI * i / FADE));

// Both directions are unscaled. Synthesis sets half-amplitude conjugate pairs,
// analysis divides by the reference tone measured in the same window.
function transform(re, im, sign) {
  for (let i = 1, j = 0; i < SIZE; ++i) {
    let bit = SIZE >> 1;
    while (j & bit) { j ^= bit; bit >>= 1; }
    j |= bit;
    if (i < j) {
      const a = re[i], b = im[i];
      re[i] = re[j]; im[i] = im[j];
      re[j] = a; im[j] = b;
    }
  }
  for (let half = 1; half < SIZE; half *= 2) {
    const step = SIZE / (2 * half);
    for (let i = 0; i < SIZE; i += 2 * half) {
      for (let j = i, k = 0; j < i + half; ++j, k += step) {
        const m = j + half, c = cosine[k], s = sign * sine[k];
        const a = re[m] * c - im[m] * s, b = re[m] * s + im[m] * c;
        re[m] = re[j] - a; im[m] = im[j] - b;
        re[j] += a; im[j] += b;
      }
    }
  }
}

function oscillators(pixels, side) {
  if (!(pixels instanceof Uint8Array) || pixels.length !== WIDTH * HEIGHT) {
    throw new Error("Expected a 288 × 128 luminance image.");
  }
  const re = new Float64Array(SIZE), im = new Float64Array(SIZE);
  const pcm = new Float32Array(SAMPLES);
  for (let x = 0; x < WIDTH; ++x) {
    re.fill(0); im.fill(0);
    const t = x * STEP;
    if (!side) {
      const angle = ((t + FADE / 2) * PILOT) % SIZE;
      re[PILOT] = re[SIZE - PILOT] = 127.5 * cosine[angle];
      im[PILOT] = 127.5 * sine[angle];
      im[SIZE - PILOT] = -im[PILOT];
    }
    for (let row = 0; row < HEIGHT; ++row) {
      const k = FIRST + HEIGHT - 1 - row;
      const amp = pixels[row * WIDTH + x] / 2;
      // Deterministic dispersion keeps the tones from peaking at the same time.
      const phase = (k * (t + FADE / 2) + k * k * (side ? 67 : 43) + (side ? 211 : 0)) % SIZE;
      re[k] = re[SIZE - k] = cosine[phase] * amp;
      im[k] = sine[phase] * amp;
      im[SIZE - k] = -im[k];
    }
    transform(re, im, 1);
    // The 1024 central samples never overlap. The guards between columns
    // crossfade periodic extensions of the two adjacent blocks.
    for (let j = -FADE; j < SIZE + FADE; ++j) {
      const p = t + FADE / 2 + j;
      if (p < 0 || p >= SAMPLES) continue;
      const weight = j < 0 ? ramp[j + FADE] : j >= SIZE ? 1 - ramp[j - SIZE] : 1;
      const edge = Math.min(1, p / (FADE / 2), (SAMPLES - 1 - p) / (FADE / 2));
      pcm[p] += re[(j + SIZE) % SIZE] * weight * edge;
    }
  }
  return pcm;
}

export function expose(a, b) {
  const mid = oscillators(a, false), side = oscillators(b, true);
  let peak = 1;
  for (let i = 0; i < SAMPLES; ++i) peak = Math.max(peak, Math.abs(mid[i]) + Math.abs(side[i]));
  const gain = Math.min(10, 29000 / peak);
  const wav = new ArrayBuffer(44 + 4 * SAMPLES);
  const data = new DataView(wav);
  const tag = (pos, s) => [...s].forEach((c, j) => data.setUint8(pos + j, c.charCodeAt(0)));
  tag(0, "RIFF"); tag(8, "WAVEfmt "); tag(36, "data");
  for (const [pos, n] of [[4, wav.byteLength - 8], [16, 16], [24, RATE], [28, RATE * 4], [40, 4 * SAMPLES]]) {
    data.setUint32(pos, n, true);
  }
  for (const [pos, n] of [[20, 1], [22, 2], [32, 4], [34, 16]]) data.setUint16(pos, n, true);
  for (let i = 0; i < SAMPLES; ++i) {
    data.setInt16(44 + i * 4, Math.round((mid[i] + side[i]) * gain), true);
    data.setInt16(46 + i * 4, Math.round((mid[i] - side[i]) * gain), true);
  }
  return wav;
}

function findAudio(data) {
  const invalid = () => { throw new Error("Choose an intact 13.824 s stereo WAV exported from Spectral darkroom."); };
  const tag = (p) => String.fromCharCode(...new Uint8Array(data.buffer, p, 4));
  if (data.byteLength < 44 || tag(0) !== "RIFF" || tag(8) !== "WAVE") invalid();
  const end = data.getUint32(4, true) + 8;
  if (end > data.byteLength) invalid();
  let format = false, offset = 0;
  for (let p = 12; p + 8 <= end;) {
    const size = data.getUint32(p + 4, true);
    if (p + 8 + size > end) invalid();
    if (tag(p) === "fmt ") {
      if (size < 16 || data.getUint16(p + 8, true) !== 1 || data.getUint16(p + 10, true) !== 2 ||
          data.getUint32(p + 12, true) !== RATE || data.getUint16(p + 20, true) !== 4 ||
          data.getUint16(p + 22, true) !== 16) invalid();
      format = true;
    } else if (tag(p) === "data") {
      if (size !== 4 * SAMPLES || offset) invalid();
      offset = p + 8;
    }
    p += 8 + size + size % 2;
  }
  if (!format || !offset) invalid();
  return offset;
}

// The receiver takes only a WAV. It never sees the drawn pixels.
export function develop(wav) {
  const data = new DataView(wav), start = findAudio(data);
  const re = new Float64Array(SIZE), im = new Float64Array(SIZE);
  const layers = [new Uint8Array(WIDTH * HEIGHT), new Uint8Array(WIDTH * HEIGHT)];
  const samples = [new Float32Array(SAMPLES), new Float32Array(SAMPLES)];
  for (let i = 0; i < SAMPLES; ++i) {
    const l = data.getInt16(start + 4 * i, true), r = data.getInt16(start + 4 * i + 2, true);
    samples[0][i] = (l + r) / 65536;
    samples[1][i] = (l - r) / 65536;
  }
  let reference = 0;
  for (let x = 0; x < WIDTH; ++x) {
    for (let layer = 0; layer < 2; ++layer) {
      const pos = x * STEP + FADE / 2;
      re.set(samples[layer].subarray(pos, pos + SIZE)); im.fill(0);
      transform(re, im, -1);
      if (!layer) {
        const pilot = Math.hypot(re[PILOT], im[PILOT]);
        if (pilot < .05 || (x && Math.abs(pilot / reference - 1) > .03)) {
          throw new Error("Missing or unstable reference tone. Try the original darkroom recording.");
        }
        if (!x) reference = pilot;
      }
      for (let row = 0; row < HEIGHT; ++row) {
        const k = FIRST + HEIGHT - 1 - row;
        layers[layer][row * WIDTH + x] = Math.min(255, Math.round(255 * Math.hypot(re[k], im[k]) / reference));
      }
    }
  }
  return { layers, samples };
}
