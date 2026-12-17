// The receiver and PCM export use the same seeded eight-second score.
import { seedToInt } from "./engine.js";

export const RATE = 24000;
const TAU = 2 * Math.PI;

export function renderClip(state) {
  const samples = new Float32Array(8 * RATE);
  let rng = Number(seedToInt(state.seed) & 0xffffffffn);
  const step = { morse: 0.125, numbers: 0.25, hex: 0.2, beacon: 1, sstv: 0.1, fax: 0.4 }[state.mode] ?? 0.5;
  const root = 65 + state.frequency * 4;
  let low = 0;
  for (let base = 0, j = 0; base < samples.length; base += step * RATE, j++) {
    const packet = state.packets[j % state.packets.length];
    const pitch = 440 * 2 ** ((packet.tone - 69) / 12);
    const hz = state.mode === "morse" ? 600 : state.mode === "beacon" ? 440 : pitch;
    const gate = step * (state.mode === "morse" && packet.strength < 0.6 ? 0.32 : 0.85);
    for (let k = 0; k < step * RATE; k++) {
      const i = base + k;
      const t = i / RATE;
      const age = k / RATE;
      const envelope = Math.max(0, Math.min(1, age * 120, (gate - age) * 40));
      const mod = Math.sin(TAU * (3 + state.frequency) * t);
      const phase = TAU * hz * age + (state.modulation === "fm" ? mod * 1.6 : 0);
      const note = Math.sin(phase) + 0.22 * Math.sin(2 * phase);
      const key = note * envelope * packet.strength * (state.modulation === "am" ? 0.8 + 0.2 * mod : 1);
      const drone = Math.sin(TAU * root * t) + 0.7 * Math.sin(TAU * root * 1.5 * t);
      rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
      low += (rng / 2147483648 - 1 - low) * 0.47;
      const hiss = low * (0.22 * state.noise + (state.modulation === "noise-burst" ? 0.24 * envelope : 0));
      samples[i] = (0.36 * key + 0.072 * drone + hiss) * Math.min(1, t * 40, (8 - t) * 40);
    }
  }
  // A tape echo, kept quieter than the keyed notes.
  const delay = Math.round(RATE * 0.375);
  for (let i = delay; i < samples.length; i++) {
    const level = Math.min(1, (samples.length - 1 - i) / 1200);
    samples[i] = Math.tanh(samples[i] + samples[i - delay] * 0.31 * level);
  }
  return samples;
}

export function encodeWav(samples) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const tag = (offset, text) => [...text].forEach((c, i) => view.setUint8(offset + i, c.charCodeAt(0)));
  tag(0, "RIFF");
  view.setUint32(4, buffer.byteLength - 8, true);
  tag(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  tag(36, "data");
  view.setUint32(40, buffer.byteLength - 44, true);
  samples.forEach((sample, i) => view.setInt16(44 + i * 2, Math.round(sample * 32767), true));
  return buffer;
}

export class Monitor {
  constructor() {
    this.context = new AudioContext();
    this.master = this.context.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.context.destination);
  }

  volume(value) {
    this.master.gain.setTargetAtTime(value ** 2, this.context.currentTime, 0.02);
  }

  tune(state) {
    const ctx = this.context;
    const samples = renderClip(state);
    const source = ctx.createBufferSource();
    source.buffer = ctx.createBuffer(1, samples.length, RATE);
    source.buffer.copyToChannel(samples, 0);
    source.loop = true;
    const fade = ctx.createGain();
    source.connect(fade).connect(this.master);
    const time = ctx.currentTime;
    if (this.voice) {
      this.voice.fade.gain.setTargetAtTime(0, time, 0.013);
      this.voice.source.stop(time + 0.09);
    }
    fade.gain.value = 0;
    fade.gain.setTargetAtTime(1, time, 0.013);
    source.start();
    this.voice = { source, fade };
  }

  close() {
    this.volume(0);
    setTimeout(() => this.context.close(), 120);
  }
}
