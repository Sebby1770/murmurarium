import test from "node:test";
import assert from "node:assert/strict";
import { encodeWav, RATE } from "../web/audio.js";
import { stationFrom } from "../web/receiver.js";
import {
  COLUMN, PREROLL, MAX_BYTES, pack, protect, recover, transmit, receive, readWav,
} from "../web/postcard-codec.js";

const station = stationFrom({
  seed: "Night swimming 夜", mode: "morse", frequency: 13.275,
  mix_seed: "Fog 📡", mix_amount: 0.525, modulation: "fm",
});
const message = "We are still here. 🎙️";
const frame = pack(station, message);

test("all 256 symbols correct any single error and detect every pair of errors", () => {
  for (let byte = 0; byte < 256; byte++) {
    const word = protect(byte);
    assert.deepEqual(recover(word), { byte, repaired: 0, invalid: false });
    for (let i = 0; i < 13; i++) {
      const single = word ^ (1 << i);
      assert.deepEqual(recover(single), { byte, repaired: i + 1, invalid: false });
      for (let j = i + 1; j < 13; j++) assert.ok(recover(single ^ (1 << j)).invalid);
    }
  }
});

test("a note and station round trip through PCM alone, without custom WAV chunks", () => {
  const wav = encodeWav(transmit(frame));
  assert.equal(wav.byteLength, 44 + 2 * (PREROLL + COLUMN * (frame.length + 3)));
  const result = receive(readWav(wav));
  assert.equal(result.valid, true);
  assert.equal(result.note, message);
  assert.deepEqual(result.station, station);
  assert.equal(result.corrected, 0);
  assert.equal(result.count, frame.length);
  assert.deepEqual(Uint8Array.from(result.columns, (c) => c.byte), frame);
});

test("channel distortion changes measured bits, not the input frame", () => {
  const samples = readWav(encodeWav(transmit(frame, { 1: 8, 7: 16, 20: 4096 }, 0.12)));
  const result = receive(samples);
  assert.equal(result.corrected, 3);
  assert.equal(result.columns[20].repaired, 13);
  assert.equal(result.note, message);
  assert.deepEqual(result.station, station);
  assert.deepEqual(frame, pack(station, message));
});

test("unrecoverable or miscorrected words cannot supply a station or message", () => {
  for (const flip of [3, 7, 15]) {
    const result = receive(transmit(frame, { 20: flip }));
    assert.equal(result.valid, false);
    assert.equal(result.station, undefined);
    assert.equal(result.note, undefined);
  }
  assert.throws(() => receive(transmit(frame, { 2: 3 })), /header/);
});

test("a quiet, inverted signal can be located after unrelated leading sound", () => {
  const samples = transmit(frame);
  const padded = new Float32Array(samples.length + RATE * 3);
  for (let i = 0; i < RATE; i++) padded[i] = Math.sin(i * 0.16) * 0.13;
  padded.set(samples.map((x) => -0.14 * x), RATE * 3);
  assert.throws(() => receive(padded), /sweep/);
  assert.equal(receive(padded, 11).note, message);
});

test("stereo at 48 kHz resamples to the same 24 kHz symbols", () => {
  const samples = transmit(frame);
  const expanded = Float32Array.from({ length: samples.length * 4 }, (_, i) => samples[i >> 2]);
  const wav = encodeWav(expanded);
  const view = new DataView(wav);
  view.setUint16(22, 2, true);
  view.setUint32(24, 48000, true);
  view.setUint32(28, 192000, true);
  view.setUint16(32, 4, true);
  assert.equal(receive(readWav(wav)).note, message);
});

test("bounds cover the largest valid Unicode postcard and reject overlong notes", () => {
  const seed = "🌙".repeat(256);
  const note = "🌊".repeat(60);
  const largest = pack({ seed, mix_seed: seed }, note);
  assert.equal(largest.length, MAX_BYTES);
  assert.equal(receive(transmit(largest)).note, note);
  assert.throws(() => pack({}, note + "!"), /240/);
  assert.throws(() => pack({}, "  "), /240/);
});

test("silence, truncated packets, invalid chunks and incompatible audio fail cleanly", () => {
  assert.throws(() => receive(new Float32Array(24000)), /sweep/);
  assert.throws(() => receive(transmit(frame).slice(0, -COLUMN * 15)), /complete/);
  assert.throws(() => readWav(new ArrayBuffer(43)), /WAV/);
  const wav = encodeWav(transmit(frame));
  assert.throws(() => readWav(wav.slice(0, -2)), /Incomplete/);
  new DataView(wav).setUint16(32, 0, true);
  assert.throws(() => readWav(wav), /PCM/);
});
