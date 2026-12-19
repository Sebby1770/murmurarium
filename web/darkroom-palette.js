// Two display tints for the same eight-bit brightness scale. No colors or
// artwork are stored in the WAV, so each tint can be changed after the scan.
const tints = [
  ["080d1a","20203f","532657","9e3653","e95040","ff853f","ffbd61","ffe899","fffbe1"],
  ["030b19","101b3b","233274","3655aa","408cdc","53c2ec","74eee0","c2ffe8","f7ffff"],
];
function palette(stops) {
  const table = stops.map(s => s.match(/../g).map(v => parseInt(v, 16)));
  return Array.from({length:256}, (_, v) => {
    const f = v / 255 * (table.length - 1);
    const i = Math.min(table.length - 2, Math.floor(f));
    return table[i].map((a, c) => Math.round(a + (table[i+1][c] - a) * (f - i)));
  });
}
const [warm, cold] = tints.map(palette);

export function display(canvas, layers, mix, monochrome = false) {
  const ctx = canvas.getContext("2d");
  const { width: W, height: H } = canvas;
  const image = ctx.createImageData(W, H);
  for (let i = 0; i < W * H; i++) {
    const a = layers[0][i], b = layers[1][i];
    for (let c = 0; c < 3; c++) {
      image.data[4*i+c] = (1-mix) * (monochrome ? a : warm[a][c]) + mix * (monochrome ? b : cold[b][c]);
    }
    image.data[4*i+3] = 255;
  }
  ctx.putImageData(image, 0, 0);
}
