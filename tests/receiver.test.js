import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildTransmission, dailyHunt, decodeRelay, encodeRelay, normalizeSeed, spectrumAt,
} from "../web/engine.js";
import {
  MAX_FRAMES, appendFrame, nextFrameDelay, huntMatch, parseSession, stationFrom,
  stationFromURL, stationMatches, validateBank,
} from "../web/receiver.js";
import { RATE, encodeWav, renderClip } from "../web/audio.js";

const day = "2026-12-17";
const station = stationFrom({ seed: "Violet 📻", mode: "morse", mix_seed: "Lantern", mix_amount: 0.78 });

test("URLs accept old query links and prefer new hash settings", () => {
  const url = new URL("https://example.org/?seed=old&frequency=11&mode=hex#seed=new&noise=0");
  assert.deepEqual(stationFromURL(url), stationFrom({ seed: "new", frequency: 11, noise: 0, mode: "hex" }));
  url.hash = new URLSearchParams(station);
  assert.deepEqual(stationFromURL(url), station);
  assert.equal(stationFrom({ frequency: 21 }).frequency, 19.9);
  assert.equal(stationFrom({ mode: "invalid" }).mode, "voice");
  assert.deepEqual(stationFromURL(new URL("https://example.org/#frequency=Infinity")), stationFrom());
});

test("relays round trip mixed Unicode, accept legacy objects, reject malformed payloads", () => {
  const legacy = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  assert.equal(normalizeSeed("📻".repeat(300)), "📻".repeat(256));
  assert.deepEqual(decodeRelay(encodeRelay(station)), station);
  assert.deepEqual(decodeRelay(legacy({ seed: "old" })), stationFrom({ seed: "old" }));
  for (const value of [null, [], {}, ["2", "seed"], { seed: "x", noise: "NaN" }, { seed: "x", packets: 2.5 }]) {
    assert.throws(() => decodeRelay(legacy(value)));
  }
});

test("waterfall pre-roll agrees with the full receiver in all modulations", () => {
  for (const modulation of ["am", "fm", "noise-burst"]) {
    for (const mix_amount of [0, 0.35, 1]) {
      const s = { ...station, modulation, mix_amount, frequency: 19.85 };
      const live = buildTransmission({ ...s, t: -3 });
      assert.deepEqual(spectrumAt(s, -3), live.spectrum);
      assert.ok(live.packets.some((p) => p.id === live.challenge.markerPacket));
    }
  }
});

test("night hunt needs the right frequency, mode and modulation", () => {
  const target = dailyHunt(day).targets[0];
  assert.ok(huntMatch(stationFrom(target), target));
  for (const override of [{ frequency: target.frequency + 0.01 }, { mode: "other" }, { modulation: "other" }]) {
    assert.ok(!huntMatch({ ...target, ...override }, target));
  }
});

test("a tape is bounded and each frame reconstructs the entire signal", () => {
  const tape = [];
  for (let i = 0; i <= MAX_FRAMES; i++) appendFrame(tape, { station, at: i * 120, t: i / 10 });
  assert.equal(tape.length, MAX_FRAMES);
  assert.equal(tape[0].at, 120);
  assert.equal(nextFrameDelay(tape, 0), 120);
  assert.equal(nextFrameDelay(tape, MAX_FRAMES - 1), 0);
  const session = parseSession(JSON.stringify({ version: 2, station, tape, frozen: true, t: 1.4 }), day);
  const frame = session.tape[9];
  assert.deepEqual(buildTransmission({ ...frame.station, t: frame.t }), buildTransmission({ ...station, t: 1 }));
  assert.equal(session.t, 1.4);
  assert.ok(session.frozen);
});

test("v1 sessions normalize old string controls and only keep same-day confirmations", () => {
  const old = {
    version: 1, station: { seed: "old", packets: "14", noise: "0", frequency: "4.8" },
    bookmarks: [{ ...station, callsign: "A" }],
    exportedAt: day + "T03:00:00Z", huntFound: ["H1", "H1", "H8", "H2"], liveStream: true,
  };
  const session = parseSession(JSON.stringify(old), day);
  assert.equal(session.station.noise, 0);
  assert.equal(session.station.packets, 14);
  assert.deepEqual(session.hunt, ["H1", "H2"]);
  assert.ok(session.fast);
  assert.deepEqual(parseSession(JSON.stringify(old), "2026-12-18").hunt, []);
  assert.ok(stationMatches(station, session.banks.bookmarks[0]));
  assert.equal(stationMatches({ ...station, noise: 0 }, session.banks.bookmarks[0]), false);
});

test("reject invalid sessions as a unit and discard unrelated nested entry data", () => {
  const base = { version: 2, station };
  for (const fields of [
    { version: 99 }, { gallery: [null] }, { station: { seed: "ok", noise: "x" } },
    { bookmarks: [{ callsign: "bad" }] }, { tape: [{ at: 4, t: 0, station }, { at: 2, t: 1, station }] },
  ]) assert.throws(() => parseSession(JSON.stringify({ ...base, ...fields }), day));
  const [entry] = validateBank("bookmarks", [{ ...station, callsign: "ok", other: { data: [1] } }]);
  assert.equal(entry.other, undefined);
});

test("monitor audio is seeded, bounded and exported as signed PCM with a valid header", () => {
  const sample = renderClip(buildTransmission(station));
  assert.equal(sample.length, RATE * 8);
  assert.deepEqual(sample, renderClip(buildTransmission({ ...station, t: 10 })));
  const fm = renderClip(buildTransmission({ ...station, modulation: "fm" }));
  assert.notDeepEqual(sample.slice(100, 200), fm.slice(100, 200));
  assert.ok(sample.every((x) => Math.abs(x) <= 1));
  assert.ok(sample.some((x) => Math.abs(x) > 0.1));
  const wav = Buffer.from(encodeWav(sample));
  assert.equal(wav.toString("ascii", 0, 4), "RIFF");
  assert.equal(wav.readUInt32LE(4), wav.length - 8);
  assert.equal(wav.toString("ascii", 8, 12), "WAVE");
  assert.equal(wav.readUInt32LE(24), RATE);
  assert.equal(wav.readUInt32LE(40), RATE * 16);
  assert.equal(wav.readInt16LE(244), Math.round(sample[100] * 32767));
});
