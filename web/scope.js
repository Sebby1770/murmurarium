import { spectrumAt } from "./engine.js";

const TAU = Math.PI * 2;
const amber = "#ff934f";
const trace = "#74fbc5";
const mono = '11px "Plex Mono", monospace';

// Stable high-frequency detail for a simulated receiver's phosphor and static.
function texture(x, y) {
  let n = Math.imul(x + 1, 1973) ^ Math.imul(y + 1, 9277);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function intensity(bins, fraction, row) {
  const x = fraction * (bins.length - 1);
  const i = Math.floor(x);
  const amp = bins[i].amp + (x - i) * ((bins[i + 1]?.amp ?? bins[i].amp) - bins[i].amp);
  const column = Math.round(fraction * 850);
  const signal = texture(column, 7) ** 6;
  return Math.min(1, amp * (0.65 + 0.22 * signal) + signal * 0.18 + texture(column, row) * 0.15);
}

const W = 850, H = 92;

function paintRow(image, bins, index, stamp) {
  const bytes = image.data;
  for (let x = 0; x < W; x++) {
    const a = intensity(bins, x / (W - 1), stamp);
    const energy = a * (0.41 + 0.73 * texture(x, stamp + 99));
    const i = 4 * (index * W + x);
    bytes[i] = 4 + 12 * energy + Math.max(0, energy - 0.59) * 585;
    bytes[i + 1] = 12 + 226 * energy;
    bytes[i + 2] = 18 + 210 * energy - 300 * Math.max(0, energy - 0.62);
    bytes[i + 3] = 255;
  }
}

class Waterfall {
  constructor() {
    this.canvas = document.createElement("canvas");
    this.canvas.width = W;
    this.canvas.height = H;
    this.ctx = this.canvas.getContext("2d");
    this.image = this.ctx.createImageData(W, H);
  }

  push(station, state, t, reset) {
    if (reset || !this.ready) {
      // Fill in preceding rows from this station's model, even on the first frame.
      for (let y = 1; y < H; y++) {
        const past = t - y * 0.16;
        paintRow(this.image, spectrumAt(station, past), y, Math.round(past * 1000));
      }
      this.ready = true;
    } else {
      this.image.data.copyWithin(4 * W, 0, 4 * W * (H - 1));
    }
    paintRow(this.image, state.spectrum, 0, Math.round(t * 1000));
    this.ctx.putImageData(this.image, 0, 0);
  }
}

function line(ctx, x, y, x2, y2, color, weight = 1) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x2, y2);
  ctx.lineWidth = weight;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function circle(ctx, x, y, r, color, fill = false) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.lineWidth = 1;
  ctx.fillStyle = ctx.strokeStyle = color;
  if (fill) ctx.fill();
  else ctx.stroke();
}

function label(ctx, text, x, y, color = "#8ca6a4", align = "left") {
  ctx.font = mono;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function grid(ctx, w, h) {
  ctx.fillStyle = "#071112";
  ctx.fillRect(0, 0, w, h);
  const columns = Math.max(6, Math.round(w / 60));
  for (let x = 1; x < columns * 2; x++) {
    const xx = Math.round(x * w / columns / 2) + 0.5;
    line(ctx, xx, 0, xx, h, x % 2 ? "#102121" : "#162d2d");
  }
  for (let y = 1; y < 16; y++) {
    const yy = Math.round(y * h / 16) + 0.5;
    line(ctx, 0, yy, w, yy, y % 2 ? "#102121" : "#162d2d");
  }
}

function waveform(ctx, wave, w, h, color) {
  const y = (i) => h * (0.5 - wave[i] * 0.55);
  const step = w / (wave.length - 1);
  ctx.beginPath();
  ctx.moveTo(0, y(0));
  for (let i = 1; i < wave.length; i++) {
    const x = i * step;
    const slope = (y(i) - y(Math.max(0, i - 2))) / 6;
    const next = (y(Math.min(i + 1, wave.length - 1)) - y(i - 1)) / 6;
    ctx.bezierCurveTo(x - step * 2 / 3, y(i - 1) + slope, x - step / 3, y(i) - next, x, y(i));
  }
  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 8;
  ctx.lineJoin = "round";
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.shadowBlur = 0;
}

function spectrum(ctx, state, w, h, stamp, waterfall, wave) {
  const split = Math.round(h * 0.47);
  const top = split + 1;
  const base = Math.round(h * 0.72);
  const floor = base + 25;
  const color = state.signal.palette.trace;
  ctx.save();
  ctx.rect(0, 0, w, split);
  ctx.clip();
  ctx.setLineDash([3, 4]);
  line(ctx, 0, split / 2, w, split / 2, "#395b55");
  ctx.setLineDash([]);
  waveform(ctx, wave, w, split, color);
  label(ctx, "WAVEFORM", 14, 19);
  label(ctx, state.modulation.toUpperCase() + "  /  " + state.mode.toUpperCase(), w - 14, 19, "#8ca6a4", "right");
  ctx.restore();
  line(ctx, 0, split, w, split, "#294341");
  const gradient = ctx.createLinearGradient(0, top, 0, base);
  gradient.addColorStop(0, "#9efdd7ce");
  gradient.addColorStop(0.5, "#47bf9c85");
  gradient.addColorStop(1, "#236d6850");
  ctx.beginPath();
  for (let i = 0; i < W; i++) {
    const u = i / (W - 1);
    const level = intensity(state.spectrum, u, stamp);
    const y = base - (base - top - 6) * level;
    ctx.lineTo(u * w, y);
  }
  ctx.strokeStyle = "#63d9b8";
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.lineTo(w, base);
  ctx.lineTo(0, base);
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.fillStyle = "#0d1a1c";
  ctx.fillRect(0, base, w, 25);
  line(ctx, 0, base, w, base, "#35574e");
  for (let i = 0; i <= 189; i++) {
    const x = i * w / 189;
    line(ctx, x, base, x, base + (i % 10 ? 3 : 6), "#45605f");
    const mhz = i / 10 + 1;
    if (mhz % (w < 560 ? 4 : 2) === 0) {
      label(ctx, String(mhz), x, base + 19, "#a1b8b4", "center");
    }
  }
  label(ctx, "MHz", w - 9, base + 19, "#a1b8b4", "right");
  ctx.drawImage(waterfall, 0, floor, w, h - floor);
  const tuned = (state.frequency - 1) * w / 18.9;
  ctx.fillStyle = "#ff914813";
  ctx.fillRect(tuned - w * 0.012, top, w * 0.024, h - top);
  line(ctx, tuned, top, tuned, h, amber, 1.5);
  ctx.fillStyle = amber;
  ctx.beginPath();
  ctx.moveTo(tuned - 6, top);
  ctx.lineTo(tuned, top + 8);
  ctx.lineTo(tuned + 6, top);
  ctx.fill();
}

function coordinates(packet, w, h) {
  const size = Math.min(w, h) * 0.96;
  return [w / 2 + (packet.x - 0.5) * size, h / 2 + (packet.y - 0.5) * size];
}

function radar(ctx, state, w, h, t, lock, stars) {
  const r = Math.min(w, h) * 0.46;
  const cx = w / 2, cy = h / 2;
  for (let i = 1; i <= 4; i++) circle(ctx, cx, cy, i * r / 4, "#285048");
  for (let i = 0; i < 60; i++) {
    const a = i * TAU / 60;
    const from = i % 5 ? r - 3 : r - 9;
    line(ctx, cx + from * Math.cos(a), cy + from * Math.sin(a), cx + r * Math.cos(a), cy + r * Math.sin(a), "#6e9d8b");
  }
  const angle = t * 0.64;
  line(ctx, cx, cy, cx + Math.cos(angle) * r, cy + Math.sin(angle) * r, amber);
  const packets = stars ? state.constellation.stars : state.packets;
  const byId = new Map(packets.map((p) => [p.id, coordinates(p, w, h)]));
  for (const edge of stars ? state.constellation.edges : state.links) {
    if (!byId.has(edge.from) || !byId.has(edge.to)) continue;
    line(ctx, ...byId.get(edge.from), ...byId.get(edge.to), "#77ead948");
  }
  for (const packet of packets) {
    const [x, y] = byId.get(packet.id);
    const active = packet.id === lock;
    const color = active ? amber : trace;
    ctx.shadowBlur = 12;
    ctx.shadowColor = color;
    circle(ctx, x, y, 2 + packet.strength * 4, color, true);
    ctx.shadowBlur = 0;
    if (active) circle(ctx, x, y, 11, amber);
    label(ctx, packet.glyph ?? packet.id, x + 8, y - 6, color);
  }
}

function phase(ctx, state, w, h, t, lock) {
  ctx.save();
  const width = w > 280 ? w / 2 : w;
  ctx.beginPath();
  state.lissajous.forEach((point) => ctx.lineTo(...coordinates(point, width, h)));
  ctx.strokeStyle = state.signal.palette.trace;
  ctx.lineWidth = 1.6;
  ctx.shadowBlur = 6;
  ctx.shadowColor = trace;
  ctx.stroke();
  ctx.restore();
  label(ctx, "XY PHASE", 14, 20);
  if (w > 280) {
    ctx.save();
    ctx.translate(w / 2, 0);
    radar(ctx, state, w / 2, h, t, lock, true);
    ctx.restore();
    label(ctx, "CONSTELLATION", w / 2 + 14, 20);
    line(ctx, w / 2, 0, w / 2, h, "#28423a");
  }
}

function imageScan(ctx, state, w, h, t) {
  const fax = state.mode === "fax";
  const seed = parseInt(state.dna.hash.slice(0, 6), 16);
  const rows = Math.max(1, Math.round(h / 3));
  const size = Math.max(1, w / 240);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < 240; x++) {
      const u = x / 240 - 0.5, v = y / rows - 0.5;
      const sample = state.waveform[Math.floor(x / 240 * 159)];
      const z = Math.hypot(u, v) + 0.08 * Math.sin(u * 16 + v * 8 + seed) + sample * 0.01;
      const power = 0.44 + 0.35 * Math.sin(z * 73 + t * 0.6) + texture(x, y + seed) * 0.18;
      ctx.fillStyle = fax ? (power > 0.74 ? "#132524" : "#c5d8bc") : `hsl(${seed % 360 + z * 150} 72% ${power * 65}%)`;
      ctx.fillRect(size * x, y * 3, size + 1, 2.5);
    }
  }
  line(ctx, 0, t * 43 % h, w, t * 43 % h, amber, 2);
}

export class Scope {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.waterfall = new Waterfall();
    this.view = "spectrum";
    this.resize = new ResizeObserver(() => this.draw());
    this.resize.observe(canvas);
  }

  update(station, state, t, reset, animate) {
    this.waterfall.push(station, state, t, reset);
    this.previous = animate && !reset ? this.state?.waveform : null;
    this.state = state;
    this.t = t;
    this.started = performance.now();
    this.draw();
  }

  hit(x, y) {
    if (!this.state) return null;
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (this.view === "spectrum" && y >= h * 0.47) {
      return { frequency: Math.min(19.9, Math.max(1, 1 + 18.9 * x / w)).toFixed(2) };
    }
    if (this.view !== "radar") return null;
    let closest = 20;
    let hit = null;
    for (const packet of this.state.packets) {
      const [px, py] = coordinates(packet, w, h);
      const distance = Math.hypot(px - x, py - y);
      if (distance < closest) {
        closest = distance;
        hit = { packet };
      }
    }
    return hit;
  }

  draw() {
    const { ctx, canvas, state, view, t } = this;
    if (!state) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(dpr * w) || canvas.height !== Math.round(dpr * h)) {
      canvas.width = Math.round(dpr * w);
      canvas.height = Math.round(dpr * h);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    grid(ctx, w, h);
    const progress = Math.min(1, (performance.now() - this.started) / 290);
    if (view === "spectrum") {
      const wave = this.previous && progress < 1
        ? state.waveform.map((s, i) => this.previous[i] + (s - this.previous[i]) * progress)
        : state.waveform;
      spectrum(ctx, state, w, h, Math.round(t * 1000), this.waterfall.canvas, wave);
    } else if (view === "radar") {
      radar(ctx, state, w, h, t, this.lock, false);
      label(ctx, "SELECT A CONTACT", 14, 21);
    } else if (view === "phase") {
      phase(ctx, state, w, h, t, this.lock);
    } else imageScan(ctx, state, w, h, t);
    cancelAnimationFrame(this.frame);
    if (view === "spectrum" && this.previous && progress < 1) {
      this.frame = requestAnimationFrame(() => this.draw());
    }
  }
}
