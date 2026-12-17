// M1 audio postcards. All payload data travels in PCM samples.
// Each 20 ms column carries a byte with four Hamming bits and overall parity.
import { RATE } from "./audio.js";
import { MODULATION_MODES, TRANSMISSION_MODES } from "./engine.js";
import { stationFrom } from "./receiver.js";

export const COLUMN = RATE / 50;
export const HEADER = 17;
export const NOTE_LIMIT = 240;
export const MAX_BYTES = HEADER + 2048 + NOTE_LIMIT + 4;
export const PREROLL = COLUMN * 7;
export const LANES = 26;
const TAU = 2 * Math.PI;
const SYNC = 4 * COLUMN;
const DATA_BITS = [2, 4, 5, 6, 8, 9, 10, 11];
const utf8 = new TextEncoder();

function crc32(bytes) {
  let sum = -1;
  for (const byte of bytes) {
    sum ^= byte;
    for (let i = 0; i < 8; i++) sum = (sum >>> 1) ^ (sum & 1 ? 0xedb88320 : 0);
  }
  return (sum ^ -1) >>> 0;
}

export function pack(station, note) {
  const s = stationFrom(station);
  const seed = utf8.encode(s.seed), mix = utf8.encode(s.mix_seed), message = utf8.encode(note);
  if (!note.trim() || message.length > NOTE_LIMIT) throw new Error("Write a message of 1–240 UTF-8 bytes.");
  const frame = new Uint8Array(HEADER + seed.length + mix.length + message.length + 4);
  const data = new DataView(frame.buffer);
  frame.set([0x4d, 0x31]);
  data.setUint16(2, frame.length);
  data.setUint16(4, seed.length);
  data.setUint16(6, mix.length);
  data.setUint16(8, Math.round(s.frequency * 1000));
  data.setUint16(10, Math.round(s.noise * 1000));
  frame[12] = s.packets;
  frame[13] = TRANSMISSION_MODES.indexOf(s.mode);
  frame[14] = MODULATION_MODES.indexOf(s.modulation);
  data.setUint16(15, Math.round(s.mix_amount * 1000));
  frame.set(seed, HEADER);
  frame.set(mix, HEADER + seed.length);
  frame.set(message, HEADER + seed.length + mix.length);
  data.setUint32(frame.length - 4, crc32(frame.subarray(0, -4)));
  return frame;
}

function unpack(frame) {
  const reader = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  const view = new DataView(frame.buffer, frame.byteOffset, frame.byteLength);
  const first = HEADER + view.getUint16(4);
  const second = first + view.getUint16(6);
  const remaining = frame.length - 4 - second;
  const seed = reader.decode(frame.subarray(HEADER, first));
  const mix_seed = reader.decode(frame.subarray(first, second));
  const station = {
    seed, mix_seed,
    frequency: view.getUint16(8) / 1000, noise: view.getUint16(10) / 1000,
    packets: frame[12], mode: TRANSMISSION_MODES[frame[13]],
    modulation: MODULATION_MODES[frame[14]], mix_amount: view.getUint16(15) / 1000,
  };
  const normalized = stationFrom(station);
  const note = reader.decode(frame.subarray(second, -4));
  if (!seed || !note.trim() || remaining < 1 || remaining > NOTE_LIMIT ||
      Object.keys(normalized).some((key) => station[key] !== normalized[key])) {
    throw new Error("The station or message is outside the M1 format.");
  }
  return { station, note };
}

// Hamming positions are one-based, with parity in lanes 1, 2, 4, 8 and 13.
export function protect(byte) {
  let word = 0, parity = 0;
  for (let i = 0; i < 8; i++) {
    if (byte & (1 << i)) {
      word |= 1 << DATA_BITS[i];
      parity ^= DATA_BITS[i] + 1;
    }
  }
  for (const p of [1, 2, 4, 8]) if (parity & p) word |= 1 << (p - 1);
  let odd = 0;
  for (let bits = word; bits; bits >>>= 1) odd ^= bits & 1;
  return word | (odd << 12);
}

export function recover(word) {
  let syndrome = 0, odd = (word >> 12) & 1;
  for (let i = 0; i < 12; i++) {
    if (word & (1 << i)) { syndrome ^= i + 1; odd ^= 1; }
  }
  const invalid = syndrome > 12 || (!odd && syndrome !== 0);
  const repaired = !invalid && odd ? (syndrome || 13) : 0;
  const clean = repaired ? word ^ (1 << (repaired - 1)) : word;
  let byte = 0;
  for (let i = 0; i < 8; i++) byte |= ((clean >> DATA_BITS[i]) & 1) << i;
  return { byte, repaired, invalid };
}

const chirp = Float32Array.from({ length: SYNC }, (_, i) => {
  const t = i / RATE;
  return Math.sin(TAU * t * (450 + 1475 * i / SYNC)) * Math.min(1, i / 72, (SYNC - i) / 72);
});
const carriers = Array.from({ length: LANES }, (_, k) => {
  const omega = TAU * (600 + 100 * k) / RATE;
  const tone = Float32Array.from({ length: COLUMN }, (_, i) =>
    0.044 * Math.sin(omega * i + 0.37 * k * k) * Math.min(1, i / 20, (COLUMN - i) / 20));
  return { tone, coeff: 2 * Math.cos(omega) };
});

// Flips select the opposite audible frequency before synthesis. The receiver
// has no access to these choices, the original frame or any file metadata.
export function transmit(frame, flips = {}, staticLevel = 0) {
  const samples = new Float32Array(PREROLL + COLUMN * (frame.length + 3));
  for (let i = 0; i < SYNC; i++) samples[2 * COLUMN + i] = 0.22 * chirp[i];
  for (let i = 0; i < frame.length; i++) {
    const word = protect(frame[i]) ^ (flips[i] ?? 0);
    const start = PREROLL + i * COLUMN;
    for (let bit = 0; bit < 13; bit++) {
      const { tone } = carriers[2 * bit + ((word >> bit) & 1)];
      for (let j = 0; j < COLUMN; j++) samples[start + j] += tone[j];
    }
  }
  let noise = 1770;
  for (let i = 0; i < samples.length; i++) {
    noise = (Math.imul(noise, 1664525) + 1013904223) >>> 0;
    samples[i] = Math.max(-1, Math.min(1, samples[i] + staticLevel * (noise / 2147483648 - 1)));
  }
  return samples;
}

function locate(samples, searchSeconds) {
  // Rank sample offsets by their match to the sweep, regardless of gain or polarity.
  const limit = Math.min(searchSeconds * RATE, samples.length - SYNC - COLUMN);
  let peak = 0, offset = 0;
  for (let start = 0; start <= limit; start++) {
    let cross = 0, power = 0;
    for (let j = 0; j < SYNC; j += 13) {
      const value = samples[start + j];
      cross += value * chirp[j];
      power += value * value;
    }
    const score = cross * cross / (power + 1e-12);
    if (score > peak) { peak = score; offset = start; }
    if (score > 71) break;
  }
  if (peak < 23) throw new Error("No M1 sweep found. Choose an audio postcard WAV.");
  return offset + SYNC + COLUMN;
}

function readColumn(samples, start, levels) {
  // Goertzel energy at each physical carrier frequency.
  for (let k = 0; k < LANES; k++) {
    const { coeff } = carriers[k];
    let a = 0, b = 0;
    for (let j = 0; j < COLUMN; j++) {
      const q = samples[start + j] + coeff * a - b;
      b = a;
      a = q;
    }
    levels[k] = Math.sqrt(Math.max(0, a * a + b * b - coeff * a * b)) * 2 / COLUMN;
  }
  let word = 0;
  for (let k = 0; k < LANES; k += 2) {
    if (levels[k + 1] > levels[k]) word |= 1 << (k / 2);
  }
  return word;
}

export function receive(samples, searchSeconds = 2) {
  const offset = locate(samples, searchSeconds);
  const room = Math.floor((samples.length - offset) / COLUMN);
  if (room < HEADER + 4) throw new Error("Incomplete audio postcard.");
  const levels = new Float32Array(LANES * Math.min(room, MAX_BYTES));
  const columns = [];
  let count = 4, corrected = 0, damaged = 0;
  for (let i = 0; i < count; i++) {
    const word = readColumn(samples, offset + i * COLUMN, levels.subarray(i * LANES, (i + 1) * LANES));
    const result = recover(word);
    if (result.repaired) corrected++;
    if (result.invalid) damaged++;
    columns.push({ ...result, word });
    if (i === 3) {
      count = columns[2].byte * 256 + columns[3].byte;
      if (damaged || columns[0].byte !== 0x4d || columns[1].byte !== 0x31 ||
          count < HEADER + 6 || count > MAX_BYTES) throw new Error("Cannot read the M1 header.");
      if (count > room) throw new Error("This WAV ends before the postcard is complete.");
    }
  }
  const frame = Uint8Array.from(columns, (entry) => entry.byte);
  const checksum = new DataView(frame.buffer).getUint32(count - 4);
  const valid = !damaged && crc32(frame.subarray(0, -4)) === checksum;
  const payload = valid ? unpack(frame) : {};
  return { ...payload, valid, offset, count, corrected, damaged, checksum, columns, levels: levels.slice(0, count * LANES) };
}

// Accept uncompressed integer PCM. Resample the first two channels to a mono
// 24 kHz stream. Ancillary chunks can be stripped without affecting the message.
export function readWav(buffer) {
  const view = new DataView(buffer);
  const name = (p) => String.fromCharCode(...new Uint8Array(buffer, p, 4));
  if (buffer.byteLength < 44 || name(0) !== "RIFF" || name(8) !== "WAVE") throw new Error("Choose a PCM WAV file.");
  let format, channels, rate, bits, block, data, size;
  for (let p = 12; p + 8 <= buffer.byteLength;) {
    const n = view.getUint32(p + 4, true);
    if (p + 8 + n > buffer.byteLength) throw new Error("Incomplete WAV chunk.");
    if (name(p) === "fmt " && n >= 16) {
      format = view.getUint16(p + 8, true);
      channels = view.getUint16(p + 10, true);
      rate = view.getUint32(p + 12, true);
      block = view.getUint16(p + 20, true);
      bits = view.getUint16(p + 22, true);
    } else if (name(p) === "data") {
      data = p + 8;
      size = n;
    }
    p += n + 8 + (n & 1);
  }
  if (format !== 1 || !data || ![1, 2].includes(channels) || ![8, 16, 24, 32].includes(bits) ||
      block !== channels * bits / 8 || rate < 8000 || rate > 96000 || !size || size % block) {
    throw new Error("Use mono or stereo PCM WAV at 8–96 kHz.");
  }
  const length = size / block;
  if (length > rate * 60) throw new Error("Choose a WAV of up to 60 seconds.");
  function sample(p) {
    if (bits === 8) return (view.getUint8(p) - 128) / 128;
    if (bits === 16) return view.getInt16(p, true) / 32768;
    if (bits === 24) return (view.getInt16(p + 1, true) * 256 + view.getUint8(p)) / 8388608;
    return view.getInt32(p, true) / 2147483648;
  }
  const mono = (i) => {
    const p = data + i * block;
    return channels === 1 ? sample(p) : (sample(p) + sample(p + bits / 8)) / 2;
  };
  const output = new Float32Array(Math.round(length * RATE / rate));
  for (let i = 0; i < output.length; i++) {
    const pos = i * rate / RATE;
    const j = Math.min(length - 1, Math.floor(pos));
    const a = mono(j);
    output[i] = a + (mono(Math.min(j + 1, length - 1)) - a) * (pos - j);
  }
  return output;
}
