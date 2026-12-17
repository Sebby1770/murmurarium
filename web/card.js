export function drawQslCard(card, state) {
  const qctx = card.getContext("2d");
  const w = card.width;
  const h = card.height;
  const palette = state.signal.palette;
  qctx.fillStyle = palette.background;
  qctx.fillRect(0, 0, w, h);
  qctx.strokeStyle = palette.trace;
  qctx.globalAlpha = 0.18;
  for (let x = 0; x < w; x += 28) {
    qctx.beginPath();
    qctx.moveTo(x, 0);
    qctx.lineTo(x, h);
    qctx.stroke();
  }
  qctx.globalAlpha = 1;
  qctx.strokeStyle = palette.amber;
  qctx.lineWidth = 4;
  qctx.strokeRect(28, 28, w - 56, h - 56);
  qctx.fillStyle = palette.trace;
  qctx.font = "700 22px Plex Mono, ui-monospace, monospace";
  qctx.fillText("MURMURARIUM  ·  QSL", 56, 80);
  qctx.fillStyle = palette.amber;
  qctx.font = "700 64px Plex Mono, ui-monospace, monospace";
  qctx.fillText(state.qsl.callsign, 56, 160);
  qctx.fillStyle = "#f8f3d6";
  qctx.font = "28px Plex Mono, ui-monospace, monospace";
  qctx.fillText(`RST ${state.qsl.rst}   ${state.qsl.frequency} MHz   ${state.qsl.mode.toUpperCase()}`, 56, 220);
  qctx.font = "22px Plex Mono, ui-monospace, monospace";
  qctx.fillText(`Band ${state.qsl.band}   Locator ${state.qsl.locator}   SNR ${state.qsl.snr} dB`, 56, 268);
  qctx.fillStyle = palette.cool;
  qctx.fillText(`DNA ${state.qsl.dna}`, 56, 316);
  qctx.fillStyle = "#aeb8b1";
  qctx.font = "20px Space Grotesk, sans-serif";
  qctx.fillText(`Confirming reception of “${state.qsl.seed}”`, 56, 370, w - 112);
  qctx.fillText(new Date().toISOString().replace(".000", ""), 56, 404);
  qctx.beginPath();
  state.waveform.forEach((sample, index) => {
    const x = 56 + (index / (state.waveform.length - 1)) * (w - 112);
    const y = 520 + sample * 70;
    if (index === 0) qctx.moveTo(x, y);
    else qctx.lineTo(x, y);
  });
  qctx.strokeStyle = palette.trace;
  qctx.lineWidth = 2;
  qctx.stroke();
  qctx.fillStyle = palette.hot;
  qctx.font = "18px Plex Mono, ui-monospace, monospace";
  qctx.fillText("73   /   MURMURARIUM", 56, h - 56);
}
