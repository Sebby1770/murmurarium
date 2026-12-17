import { SeededRng, seedToInt } from "./engine.js";
import { LANES, COLUMN, HEADER } from "./postcard-codec.js";

const TAU = 2 * Math.PI;

function line(ctx, a, b, color, weight = 1) {
  ctx.beginPath();
  ctx.moveTo(...a);
  ctx.lineTo(...b);
  ctx.lineWidth = weight;
  ctx.strokeStyle = color;
  ctx.stroke();
}

// A small, seed-specific print for the transmitting station.
export function printStamp(canvas, station) {
  const ctx = canvas.getContext("2d");
  const rng = new SeededRng(seedToInt(station.seed));
  const dark = "#181c21";
  const paper = "#ffd7a6";
  const ink = ["#ff9656", "#8cd7c2", "#bfb4ff", "#edaa9f"][rng.randrange(4)];
  ctx.clearRect(0, 0, 320, 380);
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, 320, 380);
  ctx.globalCompositeOperation = "destination-out";
  for (let i = 10; i < 380; i += 20) {
    for (const [x, y] of [[i, 0], [i, 380], [0, i], [320, i]]) {
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, TAU);
      ctx.fill();
    }
  }
  ctx.globalCompositeOperation = "source-over";
  ctx.save();
  ctx.beginPath();
  ctx.rect(18, 18, 284, 344);
  ctx.clip();
  ctx.fillStyle = ink;
  ctx.fillRect(18, 18, 284, 344);
  ctx.fillStyle = paper;
  ctx.beginPath();
  ctx.arc(165 + rng.uniform(-42, 42), 150, 105, 0, TAU);
  ctx.fill();
  for (let y = 148; y < 255; y += 9) {
    line(ctx, [20, y], [300, y], ink, (y - 140) / 20);
  }
  for (let layer = 0; layer < 3; layer++) {
    ctx.fillStyle = dark;
    ctx.globalAlpha = 0.32 + layer * 0.34;
    ctx.beginPath();
    ctx.moveTo(0, 370);
    const phase = rng.uniform(0, TAU);
    for (let x = 0; x <= 325; x += 5) {
      const y = 215 + layer * 31 + 21 * Math.sin(x / 68 + phase) + 10 * Math.cos(x / 26) + rng.uniform(-4, 4);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(325, 370);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 4; i++) {
    for (const side of [0, Math.PI]) {
      ctx.beginPath();
      ctx.arc(160, 121, 21 + 18 * i, side - 0.78, side + 0.78);
      ctx.lineWidth = 7;
      ctx.strokeStyle = dark;
      ctx.stroke();
    }
  }
  ctx.beginPath();
  ctx.arc(160, 121, 12, 0, TAU);
  ctx.fill();
  for (const side of [-1, 1]) {
    line(ctx, [160, 127], [160 + side * 45, 286], dark, 9);
    for (let i = 1; i < 5; i++) {
      line(ctx, [160 + i * side * 7, 128 + i * 28], [160 - (i + 1) * side * 7, 156 + i * 28], dark, 5);
    }
  }
  ctx.fillStyle = paper;
  ctx.font = '500 31px "Plex Mono", monospace';
  ctx.textAlign = "center";
  ctx.fillText(station.frequency.toFixed(3) + " MHz", 160, 340);
  ctx.restore();
}

const LEFT = 48, RIGHT = 14;
export function columnAt(canvas, clientX, count) {
  const rect = canvas.getBoundingClientRect();
  const ratio = (clientX - rect.x - LEFT) / (rect.width - LEFT - RIGHT);
  return Math.max(0, Math.min(count - 1, Math.floor(ratio * count)));
}

export function markColumn(element, index, count) {
  const available = element.parentElement.clientWidth - LEFT - RIGHT;
  element.style.transform = "translateX(" + (LEFT + available * (index + 0.5) / count) + "px)";
}

export function paintSpectrum(canvas, packet) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const ratio = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  const ctx = canvas.getContext("2d");
  ctx.scale(ratio, ratio);
  ctx.fillStyle = "#081011";
  ctx.fillRect(0, 0, w, h);
  const width = w - LEFT - RIGHT;
  const height = h - 96;
  const top = 18;
  const dy = height / LANES;
  ctx.font = '500 10px "Plex Mono", monospace';
  ctx.textAlign = "right";
  for (let k = 0; k < LANES; k += 5) {
    const y = top + (LANES - k - 0.5) * dy;
    line(ctx, [LEFT, y], [w - RIGHT, y], "#25413e");
    ctx.fillStyle = "#99b8b2";
    ctx.fillText((600 + k * 100) / 1000 + "k", LEFT - 9, y + 3);
  }
  if (!packet) return;
  const { result, samples } = packet;
  const { count, levels, columns, offset } = result;
  const dx = width / count;
  // Scale by the loudest measured tone so an attenuated WAV stays legible.
  let peak = 1e-6;
  for (const level of levels) peak = Math.max(level, peak);
  for (let i = 0; i < count; i++) {
    const x = LEFT + i * dx;
    const column = columns[i];
    const accent = column.invalid ? "#ff6176" : column.repaired ? "#ffad5e" : null;
    if (accent) {
      ctx.fillStyle = accent;
      ctx.fillRect(x, top - 8, Math.max(dx, 2), 4);
    }
    for (let k = 0; k < LANES; k++) {
      const energy = levels[i * LANES + k] / peak;
      const strength = Math.min(1, 0.06 + energy ** 0.9);
      const y = top + (LANES - 1 - k) * dy;
      ctx.fillStyle = accent ?? (i < HEADER ? "#67aec2" : i >= count - 4 ? "#ffa769" : "#69e5ba");
      ctx.globalAlpha = strength * 0.83;
      ctx.fillRect(x, y, Math.max(dx - 1, dx * 0.82), dy - 1);
      ctx.globalAlpha = strength * 0.27;
      ctx.fillRect(x, y + dy * 0.24, dx, dy * 0.4);
    }
  }
  ctx.globalAlpha = 1;
  const y = top + height;
  const middle = y + 28;
  ctx.fillStyle = "#9ab5b0";
  ctx.fillText("PCM", LEFT - 9, middle + 4);
  const step = count * COLUMN / width;
  ctx.fillStyle = "#8ab9a9";
  for (let x = 0; x < width; x++) {
    let lo = 0, hi = 0;
    const end = Math.min(samples.length, offset + Math.floor((x + 1) * step));
    for (let i = offset + Math.floor(x * step); i < end; i++) {
      lo = Math.min(lo, samples[i]);
      hi = Math.max(hi, samples[i]);
    }
    ctx.fillRect(LEFT + x, middle - Math.min(20, hi * 44), 1, Math.min(20, hi * 44) - Math.max(-20, lo * 44));
  }
  const ticks = Math.max(2, Math.floor(width / 88));
  ctx.textAlign = "center";
  for (let i = 0; i <= ticks; i++) {
    const x = LEFT + width * i / ticks;
    line(ctx, [x, y + 50], [x, y + 54], "#689390");
    ctx.textAlign = i === ticks ? "right" : i ? "center" : "left";
    ctx.fillText(((offset / COLUMN + count * i / ticks) * 0.02).toFixed(2) + "s", x, h - 8);
  }
}
