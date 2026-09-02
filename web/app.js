import {
  HUNT_POOL,
  buildTransmission,
  compareDna,
  dailyHunt,
  decodeRelay,
  encodeRelay,
  eventSeed,
  listPresets,
  utcDateISO,
} from "./engine.js";

const canvas = document.querySelector("#signal-canvas");
const ctx = canvas.getContext("2d");
const phosphorCanvas = document.querySelector("#phosphor-canvas");
const phosphorCtx = phosphorCanvas.getContext("2d");
const waterfallCanvas = document.querySelector("#waterfall-canvas");
const waterfallCtx = waterfallCanvas.getContext("2d");
const seedInput = document.querySelector("#seed");
const frequencyInput = document.querySelector("#frequency");
const noiseInput = document.querySelector("#noise");
const packetsInput = document.querySelector("#packets");
const frequencyValue = document.querySelector("#frequency-value");
const noiseValue = document.querySelector("#noise-value");
const packetsValue = document.querySelector("#packets-value");
const decoded = document.querySelector("#decoded");
const hoverText = document.querySelector("#hover-text");
const callsignLabel = document.querySelector("#callsign");
const stabilityLabel = document.querySelector("#stability");
const carrierLabel = document.querySelector("#carrier");
const paletteName = document.querySelector("#palette-name");
const coherenceLabel = document.querySelector("#coherence");
const linkCountLabel = document.querySelector("#link-count");
const dominantFrequencyLabel = document.querySelector("#dominant-frequency");
const strongestPacketLabel = document.querySelector("#strongest-packet");
const packetCountLabel = document.querySelector("#packet-count");
const packetList = document.querySelector("#packet-list");
const scanLog = document.querySelector("#scan-log");
const scanCount = document.querySelector("#scan-count");
const scanButton = document.querySelector("#scan");
const freezeButton = document.querySelector("#freeze");
const soundButton = document.querySelector("#sound");
const captureButton = document.querySelector("#capture");
const exportButton = document.querySelector("#export-json");
const shareButton = document.querySelector("#share");
const modeInput = document.querySelector("#mode");
const modulationInput = document.querySelector("#modulation");
const timelinePanel = document.querySelector("#timeline");
const timelineMode = document.querySelector("#timeline-mode");
const presetButtons = document.querySelectorAll(".preset");
const mixSeedInput = document.querySelector("#mix-seed");
const mixAmountInput = document.querySelector("#mix-amount");
const mixValue = document.querySelector("#mix-value");
const vuFill = document.querySelector("#vu-fill");
const vuMeter = document.querySelector(".vu-meter");
const fullscreenButton = document.querySelector("#fullscreen");
const gallerySaveButton = document.querySelector("#gallery-save");
const galleryList = document.querySelector("#gallery-list");
const galleryCount = document.querySelector("#gallery-count");
const GALLERY_KEY = "murmurarium-gallery";
const BOOKMARK_KEY = "murmurarium-bookmarks";
const BOOKMARK_MAX = 12;
const autoScanButton = document.querySelector("#auto-scan");
const eventSeedButton = document.querySelector("#event-seed");
const tapeRecordButton = document.querySelector("#tape-record");
const tapePlayButton = document.querySelector("#tape-play");
const tapeClearButton = document.querySelector("#tape-clear");
const tapeCount = document.querySelector("#tape-count");
const challengeHint = document.querySelector("#challenge-hint");
const challengeStatus = document.querySelector("#challenge-status");
const challengeForm = document.querySelector("#challenge-form");
const challengeGuess = document.querySelector("#challenge-guess");
const liveStreamButton = document.querySelector("#live-stream");
const galleryExportButton = document.querySelector("#gallery-export");
const signalGradeLabel = document.querySelector("#signal-grade");
const interferenceLabel = document.querySelector("#interference-level");
const bandPlanList = document.querySelector("#band-plan");
const leaderboardList = document.querySelector("#leaderboard-list");
const leaderboardCount = document.querySelector("#leaderboard-count");
const LEADERBOARD_KEY = "murmurarium-leaderboard";
const LOGBOOK_KEY = "murmurarium-logbook";
const exportWavButton = document.querySelector("#export-wav");
const dnaHash = document.querySelector("#dna-hash");
const dnaBars = document.querySelector("#dna-bars");
const dnaResonance = document.querySelector("#dna-resonance");
const dnaHybrid = document.querySelector("#dna-hybrid");
const dreamText = document.querySelector("#dream-text");
const dreamMood = document.querySelector("#dream-mood");
const dreamSaveButton = document.querySelector("#dream-save");
const dreamJournal = document.querySelector("#dream-journal");
const relayCode = document.querySelector("#relay-code");
const relayCopyButton = document.querySelector("#relay-copy");
const relayImportForm = document.querySelector("#relay-import");
const relayPasteInput = document.querySelector("#relay-paste");
const dnaCompareForm = document.querySelector("#dna-compare-form");
const dnaCompareInput = document.querySelector("#dna-compare-input");
const dnaCompareResult = document.querySelector("#dna-compare-result");
const bookmarkBar = document.querySelector("#bookmark-bar");
const bookmarkCount = document.querySelector("#bookmark-count");
const bookmarkSaveButton = document.querySelector("#bookmark-save");
const sessionExportButton = document.querySelector("#session-export");
const sessionImportButton = document.querySelector("#session-import");
const sessionFileInput = document.querySelector("#session-file");
const toastEl = document.querySelector("#toast");
const DREAM_JOURNAL_KEY = "murmurarium-dream-journal";
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const utcClock = document.querySelector("#utc-clock");
const hudCall = document.querySelector("#hud-call");
const hudBand = document.querySelector("#hud-band");
const sMeterEl = document.querySelector("#s-meter");
const rstCodeEl = document.querySelector("#rst-code");
const snrValueEl = document.querySelector("#snr-value");
const ionLayerEl = document.querySelector("#ion-layer");
const huntHud = document.querySelector("#hunt-hud");
const huntList = document.querySelector("#hunt-list");
const huntProgress = document.querySelector("#hunt-progress");
const huntDateEl = document.querySelector("#hunt-date");
const huntNextButton = document.querySelector("#hunt-next");
const logQsoButton = document.querySelector("#log-qso");
const logbookList = document.querySelector("#logbook-list");
const logbookCount = document.querySelector("#logbook-count");
const qslOpenButton = document.querySelector("#qsl-open");
const qslOverlay = document.querySelector("#qsl-overlay");
const qslCanvas = document.querySelector("#qsl-canvas");
const qslClose = document.querySelector("#qsl-close");
const qslDownload = document.querySelector("#qsl-download");
const helpOverlay = document.querySelector("#help-overlay");
const helpOpen = document.querySelector("#help-open");
const helpClose = document.querySelector("#help-close");
const deskToggle = document.querySelector("#desk-toggle");

const stations = [...HUNT_POOL];

let state = null;
let pointer = { x: -1, y: -1 };
let lastFetch = 0;
let start = performance.now();
let audio = null;
let isFrozen = false;
let scanHistory = [];
let autoScanTimer = null;
let tapeFrames = [];
let tapePlaying = false;
let challengeSolved = false;
let waterfallHistory = [];
let liveStreamActive = false;
let toastTimer = null;
let animationFrameId = null;
let reducedMotion = prefersReducedMotion.matches;
let spectrumLayout = null;
let huntState = dailyHunt();
let lockedPacketId = null;

function showToast(message, duration = 2400) {
  if (!toastEl) return;
  toastEl.hidden = false;
  toastEl.textContent = message;
  toastEl.classList.add("toast-visible");
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove("toast-visible");
    toastEl.hidden = true;
  }, duration);
}

function currentStationSnapshot() {
  return {
    seed: seedInput.value,
    frequency: frequencyInput.value,
    noise: noiseInput.value,
    packets: packetsInput.value,
    mode: modeInput.value,
    modulation: modulationInput?.value || "am",
    mix_seed: mixSeedInput.value,
    mix_amount: mixAmountInput.value,
  };
}

function applyStationSnapshot(entry) {
  if (!entry) return;
  if (entry.seed != null) seedInput.value = entry.seed;
  if (entry.frequency != null) frequencyInput.value = String(entry.frequency);
  if (entry.noise != null) noiseInput.value = String(entry.noise);
  if (entry.packets != null) packetsInput.value = String(entry.packets);
  if (entry.mode != null) modeInput.value = entry.mode;
  if (entry.modulation != null && modulationInput) modulationInput.value = entry.modulation;
  if (entry.mix_seed != null) mixSeedInput.value = entry.mix_seed;
  if (entry.mix_amount != null) mixAmountInput.value = String(entry.mix_amount);
}

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const ratio = Math.max(1, window.devicePixelRatio || 1);
  const width = Math.round(rect.width * ratio);
  const height = Math.round(rect.height * ratio);
  canvas.width = width;
  canvas.height = height;
  phosphorCanvas.width = width;
  phosphorCanvas.height = height;
  waterfallCanvas.width = width;
  waterfallCanvas.height = height;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  phosphorCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
  waterfallCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function renderPhosphor(width, height) {
  phosphorCtx.globalAlpha = 0.88;
  phosphorCtx.drawImage(canvas, 0, 0, width, height);
  phosphorCtx.globalAlpha = 0.14;
  phosphorCtx.fillStyle = "#05070c";
  phosphorCtx.fillRect(0, 0, width, height);
  phosphorCtx.globalAlpha = 1;
  ctx.globalAlpha = 0.42;
  ctx.drawImage(phosphorCanvas, 0, 0, width, height);
  ctx.globalAlpha = 1;
}

function syncUrlState() {
  const params = new URLSearchParams({
    seed: seedInput.value,
    frequency: frequencyInput.value,
    noise: noiseInput.value,
    packets: packetsInput.value,
    mode: modeInput.value,
    modulation: modulationInput?.value || "am",
    mix_seed: mixSeedInput.value,
    mix_amount: mixAmountInput.value,
  });
  const query = new URLSearchParams({
    seed: seedInput.value,
    mode: modeInput.value,
    modulation: modulationInput?.value || "am",
  });
  const nextPath = `${window.location.pathname}?${query.toString()}#${params.toString()}`;
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (current !== nextPath) {
    history.replaceState(null, "", nextPath);
  }
}

function loadUrlState() {
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const queryParams = new URLSearchParams(window.location.search);
  const params = new URLSearchParams([...queryParams.entries(), ...hashParams.entries()]);
  if (params.get("seed")) seedInput.value = params.get("seed");
  if (params.get("frequency")) frequencyInput.value = params.get("frequency");
  if (params.get("noise")) noiseInput.value = params.get("noise");
  if (params.get("packets")) packetsInput.value = params.get("packets");
  if (params.get("mode")) modeInput.value = params.get("mode");
  if (params.get("modulation") && modulationInput) modulationInput.value = params.get("modulation");
  if (params.get("mix_seed")) mixSeedInput.value = params.get("mix_seed");
  if (params.get("mix_amount")) mixAmountInput.value = params.get("mix_amount");
}

function loadState(force = false) {
  const now = performance.now();
  if (isFrozen && !force) return;
  const gap = liveStreamActive ? 120 : 520;
  if (!force && now - lastFetch < gap) return;
  lastFetch = now;
  updateControlLabels();
  const t = (now - start) / 1000;
  state = buildTransmission({
    seed: seedInput.value,
    frequency: Number(frequencyInput.value),
    noise: Number(noiseInput.value),
    packets: Number(packetsInput.value),
    t,
    mode: modeInput.value,
    modulation: modulationInput?.value || "am",
    mixSeed: mixSeedInput.value,
    mixAmount: Number(mixAmountInput.value),
  });
  applyPalette();
  updateLabels();
  updatePacketList();
  updateScanLog();
  updateTimeline();
  updateChallenge();
  updateDna();
  updateDream();
  updateRelayCode();
  updateBandPlan();
  updateSignalTelemetry();
  updateHud();
  pushWaterfallRow();
  updateAudio();
  recordTapeFrame();
  checkHuntMatch();
  syncUrlState();
}

function applyPalette() {
  if (!state?.signal?.palette) return;
  const palette = state.signal.palette;
  document.documentElement.style.setProperty("--trace", palette.trace);
  document.documentElement.style.setProperty("--amber", palette.amber);
  document.documentElement.style.setProperty("--hot", palette.hot);
  document.documentElement.style.setProperty("--cool", palette.cool);
  document.documentElement.style.setProperty("--bg", palette.background);
  paletteName.textContent = palette.name;
}

function updateControlLabels() {
  frequencyValue.textContent = Number(frequencyInput.value).toFixed(2);
  noiseValue.textContent = Number(noiseInput.value).toFixed(2);
  packetsValue.textContent = packetsInput.value;
  mixValue.textContent = Number(mixAmountInput.value).toFixed(2);
}

function updateLabels() {
  if (!state) return;
  decoded.textContent = state.signal.decoded;
  callsignLabel.textContent = state.signal.callsign;
  stabilityLabel.textContent = `${Math.round(state.signal.stability * 100)}%`;
  carrierLabel.textContent = `${state.signal.carrier.toFixed(2)} MHz`;
  coherenceLabel.textContent = `${Math.round(state.analysis.coherence * 100)}%`;
  linkCountLabel.textContent = String(state.analysis.linkCount);
  dominantFrequencyLabel.textContent = `${Number(state.analysis.dominantFrequency).toFixed(2)} Hz`;
  strongestPacketLabel.textContent = state.analysis.strongestPacket.label;
  if (state.vu != null) {
    const pct = Math.round(state.vu * 100);
    vuFill.style.height = `${pct}%`;
    if (vuMeter) vuMeter.setAttribute("aria-valuenow", String(pct));
  }
}

function updateHud() {
  if (!state) return;
  if (hudCall) hudCall.textContent = state.signal.callsign;
  if (hudBand) hudBand.textContent = state.band || "—";
  if (sMeterEl) sMeterEl.textContent = state.sMeter || "S0";
  if (rstCodeEl) rstCodeEl.textContent = `RST ${state.rst?.code ?? "—"}`;
  if (snrValueEl) {
    const snr = Number(state.snr ?? 0);
    snrValueEl.textContent = `${snr >= 0 ? "+" : ""}${snr.toFixed(1)} dB`;
  }
  if (ionLayerEl) {
    const ion = state.ionosphere;
    ionLayerEl.textContent = ion ? `${ion.layer} · ${Math.round(ion.skipKm)} km` : "—";
  }
}

function updateUtcClock() {
  if (!utcClock) return;
  const now = new Date();
  utcClock.textContent = `${now.toISOString().slice(11, 19)}Z`;
}

function updateSignalTelemetry() {
  if (!state?.analysis) return;
  const grade = state.analysis.signalGrade || "—";
  signalGradeLabel.textContent = grade;
  signalGradeLabel.dataset.grade = grade;
  const interference = state.analysis.interference ?? 0;
  interferenceLabel.textContent = `${Math.round(interference * 100)}%`;
}

function updateBandPlan() {
  if (!state?.analysis?.bandPlan) return;
  bandPlanList.innerHTML = state.analysis.bandPlan
    .map(
      (band) => `
        <li>
          <span>${Number(band.hz).toFixed(0)} Hz</span>
          <div class="band-bar"><span style="--amp:${band.amp}"></span></div>
          <b>${Math.round(band.amp * 100)}%</b>
        </li>
      `
    )
    .join("");
}

function pushWaterfallRow() {
  if (!state?.spectrum) return;
  waterfallHistory.push(state.spectrum.map((bin) => bin.amp));
  waterfallHistory = waterfallHistory.slice(-120);
  renderWaterfall();
}

function renderWaterfall() {
  const width = waterfallCanvas.clientWidth;
  const height = waterfallCanvas.clientHeight;
  if (!width || !height || !waterfallHistory.length) return;
  waterfallCtx.clearRect(0, 0, width, height);
  const rowHeight = Math.max(1, height / waterfallHistory.length);
  const binCount = waterfallHistory[0].length;
  const binWidth = width / binCount;
  waterfallHistory.forEach((row, rowIndex) => {
    row.forEach((amp, binIndex) => {
      const hue = amp > 0.66 ? cssVar("--hot") : amp > 0.33 ? cssVar("--amber") : cssVar("--trace");
      waterfallCtx.fillStyle = alpha(hue, 0.12 + amp * 0.72);
      waterfallCtx.fillRect(binIndex * binWidth, rowIndex * rowHeight, Math.max(1, binWidth), Math.max(1, rowHeight));
    });
  });
}

function updateChallenge() {
  if (!state?.challenge) return;
  challengeHint.textContent = state.challenge.hint;
  if (challengeSolved) challengeStatus.textContent = "solved";
}

function updateDna() {
  if (!state?.dna) return;
  dnaHash.textContent = state.dna.hash;
  dnaResonance.textContent = `${Math.round(state.dna.resonance * 100)}% resonance`;
  dnaBars.innerHTML = state.dna.bars.map((bar) => `<span style="--h:${bar}"></span>`).join("");
  if (state.dna.hybrid?.secondaryHash) {
    dnaHybrid.textContent = `Hybrid overlap ${state.dna.hybrid.overlap}/6 · score ${Math.round(state.dna.hybrid.score * 100)}%`;
  } else {
    dnaHybrid.textContent = "";
  }
}

function updateDream() {
  if (!state?.dream) return;
  dreamMood.textContent = state.dream.mood;
  dreamText.textContent = state.dream.text;
}

function loadDreamJournal() {
  return readStore(DREAM_JOURNAL_KEY, "spectral-switchboard-dream-journal");
}

function renderDreamJournal() {
  const entries = loadDreamJournal();
  dreamJournal.innerHTML = entries
    .map(
      (entry) => `
        <li>
          <strong>${entry.callsign}</strong>
          <span>${entry.mood} · ${entry.coherence}%</span>
          <em>${entry.text}</em>
        </li>
      `
    )
    .join("");
}

function saveDreamEntry() {
  if (!state?.dream) return;
  const entries = loadDreamJournal();
  const entry = {
    callsign: state.signal.callsign,
    mood: state.dream.mood,
    text: state.dream.text,
    coherence: Math.round((state.dream.coherence ?? state.analysis.coherence) * 100),
    savedAt: Date.now(),
  };
  const duplicate = entries.some((item) => item.text === entry.text && item.callsign === entry.callsign);
  if (!duplicate) {
    entries.unshift(entry);
    localStorage.setItem(DREAM_JOURNAL_KEY, JSON.stringify(entries.slice(0, 10)));
    renderDreamJournal();
    hoverText.textContent = "Dream saved to journal.";
    showToast("Dream saved");
  }
}

function updateRelayCode() {
  const snap = currentStationSnapshot();
  relayCode.textContent = encodeRelay({
    seed: snap.seed,
    frequency: snap.frequency,
    noise: snap.noise,
    packets: snap.packets,
    mode: snap.mode,
    modulation: snap.modulation,
    mixSeed: snap.mix_seed,
    mixAmount: snap.mix_amount,
  });
}

function importRelayCode(code) {
  try {
    const station = decodeRelay(code);
    applyStationSnapshot(station);
    start = performance.now();
    loadState(true);
    hoverText.textContent = "Station restored from relay code.";
    showToast("Relay station restored");
  } catch {
    hoverText.textContent = "Invalid relay code.";
    showToast("Invalid relay code");
  }
}

function compareDnaHashes(rightHash) {
  if (!state?.dna?.hash || !rightHash.trim()) return;
  const payload = compareDna(state.dna.hash, rightHash.trim());
  dnaCompareResult.textContent = `Match ${Math.round(payload.score * 100)}% · ${payload.overlap} chars overlap`;
}

function huntStorageKey() {
  return `murmurarium-hunt-${huntState.date}`;
}

function loadHuntFound() {
  try {
    return JSON.parse(localStorage.getItem(huntStorageKey()) || "[]");
  } catch {
    return [];
  }
}

function saveHuntFound(ids) {
  localStorage.setItem(huntStorageKey(), JSON.stringify(ids));
}

function renderHunt() {
  const found = new Set(loadHuntFound());
  huntDateEl.textContent = `UTC ${huntState.date}`;
  huntProgress.textContent = `${found.size} / ${huntState.targets.length}`;
  if (huntHud) huntHud.textContent = `hunt ${found.size}/${huntState.targets.length}`;
  huntList.innerHTML = huntState.targets
    .map((target) => {
      const done = found.has(target.id);
      return `
        <li class="${done ? "found" : ""}">
          <button type="button" data-hunt="${target.id}">
            <strong>${target.id}${done ? " · confirmed" : ""}</strong>
            <span>${target.hint}</span>
            <em>${target.mode} · ${Number(target.frequency).toFixed(2)} MHz</em>
          </button>
        </li>
      `;
    })
    .join("");
  huntList.querySelectorAll("button[data-hunt]").forEach((button) => {
    button.addEventListener("click", () => {
      const target = huntState.targets.find((item) => item.id === button.dataset.hunt);
      if (!target) return;
      applyStationSnapshot({
        seed: target.seed,
        frequency: target.frequency,
        noise: 0.22,
        packets: 18,
        mode: target.mode,
        modulation: target.modulation,
        mix_seed: "",
        mix_amount: 0,
      });
      start = performance.now();
      loadState(true);
      showToast(`Hunting ${target.id}`);
    });
  });
}

function checkHuntMatch() {
  if (!state) return;
  const found = loadHuntFound();
  const match = huntState.targets.find((target) => target.seed === state.seed);
  if (match && !found.includes(match.id)) {
    found.push(match.id);
    saveHuntFound(found);
    renderHunt();
    showToast(`QSL ${match.id} confirmed`);
  } else if (huntHud) {
    huntHud.textContent = `hunt ${found.length}/${huntState.targets.length}`;
  }
}

function tuneNextHunt() {
  const found = new Set(loadHuntFound());
  const next = huntState.targets.find((target) => !found.has(target.id)) || huntState.targets[0];
  if (!next) return;
  applyStationSnapshot({
    seed: next.seed,
    frequency: next.frequency,
    noise: 0.22,
    packets: 18,
    mode: next.mode,
    modulation: next.modulation,
    mix_seed: "",
    mix_amount: 0,
  });
  start = performance.now();
  loadState(true);
  showToast(`Hunt ${next.id}`);
}

function loadLogbook() {
  return readStore(LOGBOOK_KEY);
}

function renderLogbook() {
  const entries = loadLogbook();
  logbookCount.textContent = `${entries.length} QSOs`;
  logbookList.innerHTML = entries
    .map(
      (entry) => `
        <li>
          <strong>${entry.callsign}</strong>
          <span>${entry.rst} · ${entry.frequency} MHz · ${entry.mode}</span>
          <em>${entry.utc}</em>
        </li>
      `
    )
    .join("");
}

function logQso() {
  if (!state?.qsl) return;
  const entries = loadLogbook();
  const entry = {
    callsign: state.qsl.callsign,
    rst: state.qsl.rst,
    frequency: state.qsl.frequency,
    mode: state.qsl.mode,
    seed: state.qsl.seed,
    utc: new Date().toISOString(),
    dna: state.qsl.dna,
  };
  entries.unshift(entry);
  localStorage.setItem(LOGBOOK_KEY, JSON.stringify(entries.slice(0, 40)));
  renderLogbook();
  showToast(`Logged ${entry.callsign}`);
}

function openQsl() {
  if (!state?.qsl) return;
  drawQslCard();
  qslOverlay.hidden = false;
}

function closeQsl() {
  qslOverlay.hidden = true;
}

function drawQslCard() {
  const card = qslCanvas;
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
  qctx.font = "700 22px Share Tech Mono, ui-monospace, monospace";
  qctx.fillText("MURMURARIUM  ·  QSL", 56, 80);
  qctx.fillStyle = palette.amber;
  qctx.font = "700 64px Share Tech Mono, ui-monospace, monospace";
  qctx.fillText(state.qsl.callsign, 56, 160);
  qctx.fillStyle = "#f8f3d6";
  qctx.font = "28px Share Tech Mono, ui-monospace, monospace";
  qctx.fillText(`RST ${state.qsl.rst}   ${state.qsl.frequency} MHz   ${state.qsl.mode.toUpperCase()}`, 56, 220);
  qctx.font = "22px Share Tech Mono, ui-monospace, monospace";
  qctx.fillText(`Band ${state.qsl.band}   Locator ${state.qsl.locator}   SNR ${state.qsl.snr} dB`, 56, 268);
  qctx.fillStyle = palette.cool;
  qctx.fillText(`DNA ${state.qsl.dna}`, 56, 316);
  qctx.fillStyle = "#aeb8b1";
  qctx.font = "20px IBM Plex Sans, sans-serif";
  qctx.fillText(`Confirming reception of “${state.qsl.seed}”`, 56, 370);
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
  qctx.font = "18px Share Tech Mono, ui-monospace, monospace";
  qctx.fillText("73  ·  spectral switchboard 1.0", 56, h - 56);
}

function downloadQsl() {
  const link = document.createElement("a");
  link.download = `qsl-${state?.signal?.callsign || "station"}-${Date.now()}.png`;
  link.href = qslCanvas.toDataURL("image/png");
  link.click();
  showToast("QSL card downloaded");
}

function recordTapeFrame() {
  if (!tapeRecordButton || tapeRecordButton.getAttribute("aria-pressed") !== "true" || !state) return;
  tapeFrames.push({
    coherence: state.analysis.coherence,
    callsign: state.signal.callsign,
    t: performance.now(),
  });
  tapeFrames = tapeFrames.slice(-40);
  tapeCount.textContent = `${tapeFrames.length} frames`;
  tapePlayButton.disabled = tapeFrames.length < 2;
  tapeClearButton.disabled = tapeFrames.length === 0;
}

function updatePacketList() {
  if (!state) return;
  const packets = [...state.packets].sort((left, right) => right.strength - left.strength).slice(0, 6);
  packetCountLabel.textContent = `${state.packets.length} bursts`;
  packetList.innerHTML = packets
    .map((packet) => {
      const strength = Math.round(packet.strength * 100);
      return `
        <li>
          <span class="packet-rank">${packet.glyph}</span>
          <span>
            <strong>${packet.label}</strong>
            <em>${packet.band} / tone ${packet.tone}</em>
          </span>
          <b>${strength}%</b>
        </li>
      `;
    })
    .join("");
}

function updateTimeline() {
  if (!state?.timeline) return;
  timelineMode.textContent = state.mode || "voice";
  timelinePanel.innerHTML = state.timeline
    .map(
      (point) => `
        <div class="timeline-point" style="--coherence:${point.coherence}">
          <span>${point.t}s</span>
          <b>${Math.round(point.coherence * 100)}%</b>
        </div>
      `
    )
    .join("");
}

function updateScanLog() {
  if (!state) return;
  const entry = {
    callsign: state.signal.callsign,
    seed: state.seed,
    coherence: Math.round(state.analysis.coherence * 100),
  };
  const last = scanHistory[0];
  if (!last || last.callsign !== entry.callsign || last.seed !== entry.seed) {
    scanHistory = [entry, ...scanHistory].slice(0, 5);
  }
  scanCount.textContent = String(scanHistory.length);
  scanLog.innerHTML = scanHistory
    .map(
      (item) => `
        <li>
          <strong>${item.callsign}</strong>
          <span>${item.coherence}% / ${item.seed}</span>
        </li>
      `
    )
    .join("");
}

function draw() {
  resizeCanvas();
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  ctx.clearRect(0, 0, width, height);
  drawConsole(width, height);
  if (state) {
    drawWaveform(width, height);
    drawSpectrum(width, height);
    drawRadar(width, height);
    if (state.mode === "sstv") drawSstv(width, height);
    if (state.mode === "fax") drawFax(width, height);
    drawConstellation(width, height);
    drawLissajous(width, height);
    if (!reducedMotion) renderPhosphor(width, height);
  }
  if (reducedMotion) {
    animationFrameId = null;
    return;
  }
  animationFrameId = requestAnimationFrame(draw);
}

function ensureAnimationLoop() {
  if (reducedMotion) {
    draw();
    return;
  }
  if (animationFrameId == null) animationFrameId = requestAnimationFrame(draw);
}

function onReducedMotionChange() {
  reducedMotion = prefersReducedMotion.matches;
  document.documentElement.classList.toggle("reduced-motion", reducedMotion);
  if (reducedMotion) {
    if (animationFrameId != null) {
      cancelAnimationFrame(animationFrameId);
      animationFrameId = null;
    }
    if (!isFrozen) {
      isFrozen = true;
      freezeButton.setAttribute("aria-pressed", "true");
      freezeButton.textContent = "Resume";
    }
    if (liveStreamActive) toggleLiveStream();
    if (autoScanTimer) toggleAutoScan();
    draw();
    showToast("Reduced motion: heavy animation paused");
  } else {
    isFrozen = false;
    freezeButton.setAttribute("aria-pressed", "false");
    freezeButton.textContent = "Freeze";
    ensureAnimationLoop();
  }
}

function drawLissajous(width, height) {
  if (!state?.lissajous?.length) return;
  const size = Math.min(width, height) * 0.18;
  const cx = width * 0.18;
  const cy = height * 0.42;
  ctx.fillStyle = "rgba(5, 7, 12, 0.62)";
  ctx.fillRect(cx - size / 2 - 8, cy - size / 2 - 8, size + 16, size + 16);
  ctx.strokeStyle = alpha(cssVar("--cool"), 0.35);
  ctx.strokeRect(cx - size / 2 - 8, cy - size / 2 - 8, size + 16, size + 16);
  ctx.beginPath();
  const drift = Math.sin(performance.now() / 1400) * 0.04;
  state.lissajous.forEach((point, index) => {
    const x = cx + (point.x - 0.5 + drift) * size;
    const y = cy + (point.y - 0.5 - drift) * size;
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = alpha(cssVar("--trace"), 0.82);
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = cssVar("--amber");
  ctx.font = "700 11px Share Tech Mono, ui-monospace, monospace";
  ctx.fillText("XY", cx - size / 2, cy - size / 2 - 10);
}

function drawConstellation(width, height) {
  if (!state?.constellation) return;
  const left = width * 0.04;
  const top = height * 0.72;
  const mapWidth = width * 0.28;
  const mapHeight = height * 0.2;
  ctx.fillStyle = "rgba(5, 7, 12, 0.55)";
  ctx.fillRect(left, top, mapWidth, mapHeight);
  ctx.strokeStyle = alpha(cssVar("--cool"), 0.35);
  ctx.strokeRect(left, top, mapWidth, mapHeight);
  const byId = new Map(state.constellation.stars.map((star) => [star.id, star]));
  for (const edge of state.constellation.edges) {
    const from = byId.get(edge.from);
    const to = byId.get(edge.to);
    if (!from || !to) continue;
    ctx.strokeStyle = alpha(cssVar("--trace"), 0.08 + edge.gain * 0.35);
    ctx.beginPath();
    ctx.moveTo(left + from.x * mapWidth, top + from.y * mapHeight);
    ctx.lineTo(left + to.x * mapWidth, top + to.y * mapHeight);
    ctx.stroke();
  }
  for (const star of state.constellation.stars) {
    ctx.fillStyle = alpha(cssVar("--amber"), 0.35 + star.strength * 0.5);
    ctx.beginPath();
    ctx.arc(left + star.x * mapWidth, top + star.y * mapHeight, 2 + star.strength * 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSstv(width, height) {
  const left = width * 0.08;
  const top = height * 0.62;
  const frameWidth = width * 0.34;
  const frameHeight = height * 0.22;
  const lines = 18;
  ctx.fillStyle = "rgba(5, 7, 12, 0.72)";
  ctx.fillRect(left, top, frameWidth, frameHeight);
  ctx.strokeStyle = alpha(cssVar("--amber"), 0.5);
  ctx.strokeRect(left, top, frameWidth, frameHeight);
  for (let line = 0; line < lines; line += 1) {
    const y = top + (line / lines) * frameHeight;
    const drift = Math.sin(performance.now() / 900 + line * 0.4) * 0.5;
    ctx.fillStyle = line % 2 === 0 ? alpha(cssVar("--trace"), 0.35) : alpha(cssVar("--hot"), 0.22);
    ctx.fillRect(left + 4, y + drift, frameWidth - 8, Math.max(1.5, frameHeight / lines - 1));
  }
}

function drawFax(width, height) {
  const left = width * 0.62;
  const top = height * 0.68;
  const frameWidth = width * 0.3;
  const frameHeight = height * 0.18;
  ctx.fillStyle = "rgba(5, 7, 12, 0.7)";
  ctx.fillRect(left, top, frameWidth, frameHeight);
  ctx.strokeStyle = alpha(cssVar("--cool"), 0.5);
  ctx.strokeRect(left, top, frameWidth, frameHeight);
  const roll = (performance.now() / 40) % frameHeight;
  for (let y = 0; y < frameHeight; y += 3) {
    const amp = 0.2 + 0.6 * Math.abs(Math.sin((y + roll) * 0.08));
    ctx.fillStyle = alpha(cssVar("--trace"), amp * 0.45);
    ctx.fillRect(left + 3, top + y, frameWidth - 6, 2);
  }
  ctx.fillStyle = cssVar("--amber");
  ctx.font = "700 11px Share Tech Mono, ui-monospace, monospace";
  ctx.fillText("FAX", left + 8, top + 16);
}

function drawConsole(width, height) {
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, cssVar("--bg"));
  gradient.addColorStop(0.55, "#101711");
  gradient.addColorStop(1, "#090610");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = "rgba(248, 243, 214, 0.06)";
  ctx.lineWidth = 1;
  for (let x = 0; x < width; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y < height; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
}

function drawWaveform(width, height) {
  const top = height * 0.12;
  const bandHeight = Math.max(130, height * 0.26);
  const baseline = top + bandHeight / 2;
  ctx.fillStyle = "rgba(5, 7, 12, 0.58)";
  ctx.fillRect(28, top, width - 56, bandHeight);
  ctx.strokeStyle = alpha(cssVar("--trace"), 0.22);
  ctx.strokeRect(28, top, width - 56, bandHeight);
  ctx.beginPath();
  state.waveform.forEach((sample, index) => {
    const x = 42 + (index / (state.waveform.length - 1)) * (width - 84);
    const y = baseline + sample * bandHeight * 0.38;
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.lineWidth = 2.2;
  ctx.shadowBlur = 18;
  ctx.shadowColor = alpha(cssVar("--trace"), 0.55);
  ctx.strokeStyle = cssVar("--trace");
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = cssVar("--amber");
  ctx.font = "700 12px Share Tech Mono, ui-monospace, monospace";
  ctx.fillText(`TRACE ${state.signal.callsign}`, 44, top + 23);
}

function drawSpectrum(width, height) {
  const left = 32;
  const bottom = height * 0.57;
  const graphWidth = Math.max(220, width * 0.38);
  const graphHeight = Math.max(90, height * 0.18);
  const barWidth = graphWidth / state.spectrum.length;
  spectrumLayout = { left, top: bottom - graphHeight, width: graphWidth, height: graphHeight };
  ctx.fillStyle = alpha(cssVar("--amber"), 0.08);
  ctx.fillRect(left, bottom - graphHeight, graphWidth, graphHeight);
  state.spectrum.forEach((bin, index) => {
    const h = bin.amp * graphHeight;
    const hueColor = index % 3 === 0 ? cssVar("--hot") : index % 3 === 1 ? cssVar("--amber") : cssVar("--cool");
    ctx.fillStyle = hueColor;
    ctx.globalAlpha = 0.35 + bin.amp * 0.52;
    ctx.fillRect(left + index * barWidth, bottom - h, Math.max(2, barWidth - 2), h);
  });
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "rgba(248, 243, 214, 0.18)";
  ctx.strokeRect(left, bottom - graphHeight, graphWidth, graphHeight);
  ctx.fillStyle = cssVar("--muted") || "#aeb8b1";
  ctx.font = "700 11px Share Tech Mono, ui-monospace, monospace";
  ctx.fillText("CLICK TO TUNE", left + 8, bottom - graphHeight - 8);
}

function drawRadar(width, height) {
  const radius = Math.min(width, height) * 0.29;
  const cx = width * 0.64;
  const cy = height * 0.48;
  const hovered = findHovered(width, height, cx, cy, radius);
  ctx.strokeStyle = alpha(cssVar("--trace"), 0.18);
  ctx.lineWidth = 1;
  for (let ring = 1; ring <= 4; ring += 1) {
    ctx.beginPath();
    ctx.arc(cx, cy, (radius * ring) / 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  const sweep = (performance.now() / 1600) % (Math.PI * 2);
  ctx.strokeStyle = alpha(cssVar("--amber"), 0.72);
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(sweep) * radius, cy + Math.sin(sweep) * radius);
  ctx.stroke();
  drawLinks(cx, cy, radius);
  for (const packet of state.packets) {
    const x = cx + (packet.x - 0.5) * radius * 2;
    const y = cy + (packet.y - 0.5) * radius * 2;
    const isHovered = (hovered && hovered.id === packet.id) || lockedPacketId === packet.id;
    const size = 6 + packet.strength * 13;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((performance.now() / 900) * packet.drift);
    ctx.shadowBlur = isHovered ? 26 : 14;
    ctx.shadowColor = alpha(cssVar("--trace"), 0.6);
    ctx.fillStyle = isHovered ? cssVar("--amber") : cssVar("--trace");
    ctx.strokeStyle = "rgba(5, 7, 12, 0.75)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.rect(-size / 2, -size / 2, size, size);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = isHovered ? "#f8f3d6" : "rgba(248, 243, 214, 0.72)";
    ctx.font = "700 11px Share Tech Mono, ui-monospace, monospace";
    ctx.fillText(packet.glyph, x + size * 0.68, y + 4);
  }
  const inspect = hovered || state.packets.find((packet) => packet.id === lockedPacketId);
  if (inspect) {
    hoverText.textContent = `${inspect.label}: ${inspect.phrase}. Band: ${inspect.band}. Tone ${inspect.tone}.`;
  } else {
    hoverText.textContent = isFrozen
      ? "Signal frozen. Resume scanning to animate new drift."
      : "Move over a packet to inspect the burst. Click the spectrum to tune.";
  }
}

function drawLinks(cx, cy, radius) {
  const byId = new Map(state.packets.map((packet) => [packet.id, packet]));
  for (const link of state.links) {
    const from = byId.get(link.from);
    const to = byId.get(link.to);
    if (!from || !to) continue;
    ctx.strokeStyle = alpha(cssVar("--cool"), 0.07 + link.gain * 0.28);
    ctx.lineWidth = 1 + link.gain * 1.4;
    ctx.beginPath();
    ctx.moveTo(cx + (from.x - 0.5) * radius * 2, cy + (from.y - 0.5) * radius * 2);
    ctx.lineTo(cx + (to.x - 0.5) * radius * 2, cy + (to.y - 0.5) * radius * 2);
    ctx.stroke();
  }
}

function findHovered(width, height, cx, cy, radius) {
  if (!state || pointer.x < 0) return null;
  let winner = null;
  let winnerDistance = Infinity;
  for (const packet of state.packets) {
    const x = cx + (packet.x - 0.5) * radius * 2;
    const y = cy + (packet.y - 0.5) * radius * 2;
    const distance = Math.hypot(pointer.x - x, pointer.y - y);
    if (distance < 18 && distance < winnerDistance) {
      winner = packet;
      winnerDistance = distance;
    }
  }
  return winner;
}

function inLayout(layout, x, y) {
  if (!layout) return false;
  return x >= layout.left && x <= layout.left + layout.width && y >= layout.top && y <= layout.top + layout.height;
}

function loadEventSeed() {
  const event = listPresets().find((preset) => preset.name === "Event") || {
    seed: eventSeed(),
    frequency: 9.8,
    noise: 0.27,
    packets: 20,
    mode: "sstv",
    modulation: "am",
  };
  applyStationSnapshot(event);
  challengeSolved = false;
  challengeStatus.textContent = "listening";
  start = performance.now();
  loadState(true);
  showToast("Daily event station");
}

function toggleAutoScan() {
  const enabled = autoScanButton.getAttribute("aria-pressed") !== "true";
  autoScanButton.setAttribute("aria-pressed", String(enabled));
  if (autoScanTimer) {
    clearInterval(autoScanTimer);
    autoScanTimer = null;
  }
  if (enabled) {
    autoScanTimer = setInterval(scan, 4200);
    scan();
  }
}

function toggleTapeRecord() {
  const enabled = tapeRecordButton.getAttribute("aria-pressed") !== "true";
  tapeRecordButton.setAttribute("aria-pressed", String(enabled));
  tapeRecordButton.textContent = enabled ? "Rec" : "Tape";
}

function playTape() {
  if (tapeFrames.length < 2 || tapePlaying) return;
  tapePlaying = true;
  let index = 0;
  const timer = setInterval(() => {
    const frame = tapeFrames[index];
    coherenceLabel.textContent = `${Math.round(frame.coherence * 100)}%`;
    callsignLabel.textContent = frame.callsign;
    index += 1;
    if (index >= tapeFrames.length) {
      clearInterval(timer);
      tapePlaying = false;
    }
  }, 280);
}

function clearTape() {
  tapeFrames = [];
  tapeCount.textContent = "0 frames";
  tapePlayButton.disabled = true;
  tapeClearButton.disabled = true;
}

function scan() {
  seedInput.value = stations[Math.floor(Math.random() * stations.length)];
  challengeSolved = false;
  challengeStatus.textContent = "listening";
  frequencyInput.value = (2 + Math.random() * 16).toFixed(2);
  noiseInput.value = (Math.random() * 0.72).toFixed(2);
  packetsInput.value = String(12 + Math.floor(Math.random() * 24));
  start = performance.now();
  loadState(true);
}

function usePreset(event) {
  const button = event.currentTarget;
  seedInput.value = button.dataset.seed;
  frequencyInput.value = button.dataset.frequency;
  noiseInput.value = button.dataset.noise;
  packetsInput.value = button.dataset.packets;
  if (button.dataset.mode) modeInput.value = button.dataset.mode;
  if (button.dataset.modulation && modulationInput) modulationInput.value = button.dataset.modulation;
  start = performance.now();
  loadState(true);
  showToast(`Preset: ${button.textContent.trim()}`);
}

function readStore(key, legacyKey) {
  try {
    const raw = localStorage.getItem(key) || (legacyKey ? localStorage.getItem(legacyKey) : null) || "[]";
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function loadBookmarks() {
  return readStore(BOOKMARK_KEY, "spectral-switchboard-bookmarks");
}

function renderBookmarks() {
  if (!bookmarkBar) return;
  const items = loadBookmarks();
  if (bookmarkCount) bookmarkCount.textContent = `${items.length} / ${BOOKMARK_MAX}`;
  bookmarkBar.innerHTML = items
    .map(
      (item, index) => `
        <div class="bookmark-slot" role="listitem">
          <button type="button" class="bookmark-load" data-index="${index}" title="${item.seed}">
            <span class="bookmark-call">${item.callsign || `B${index + 1}`}</span>
            <span class="bookmark-meta">${item.mode || "voice"} · ${item.modulation || "am"}</span>
          </button>
          <button type="button" class="bookmark-clear" data-index="${index}" aria-label="Remove bookmark ${index + 1}">×</button>
        </div>
      `
    )
    .join("");
  bookmarkBar.querySelectorAll(".bookmark-load").forEach((button) => {
    button.addEventListener("click", () => {
      const entry = items[Number(button.dataset.index)];
      applyStationSnapshot(entry);
      start = performance.now();
      loadState(true);
      showToast(`Recalled ${entry.callsign || "bookmark"}`);
    });
  });
  bookmarkBar.querySelectorAll(".bookmark-clear").forEach((button) => {
    button.addEventListener("click", () => {
      const next = loadBookmarks().filter((_, i) => i !== Number(button.dataset.index));
      localStorage.setItem(BOOKMARK_KEY, JSON.stringify(next));
      renderBookmarks();
      showToast("Bookmark removed");
    });
  });
}

function saveBookmark() {
  if (!state) return;
  const items = loadBookmarks();
  if (items.length >= BOOKMARK_MAX) {
    showToast("Bookmark bank full (12 max)");
    hoverText.textContent = "Bookmark bank is full — clear a slot first.";
    return;
  }
  const snapshot = { ...currentStationSnapshot(), callsign: state.signal.callsign, savedAt: Date.now() };
  const duplicate = items.some(
    (item) =>
      item.seed === snapshot.seed &&
      item.mode === snapshot.mode &&
      item.modulation === snapshot.modulation &&
      item.frequency === snapshot.frequency
  );
  if (duplicate) {
    showToast("Already bookmarked");
    return;
  }
  items.unshift(snapshot);
  localStorage.setItem(BOOKMARK_KEY, JSON.stringify(items.slice(0, BOOKMARK_MAX)));
  renderBookmarks();
  showToast("Station bookmarked");
}

function exportSession() {
  const session = {
    version: 1,
    exportedAt: new Date().toISOString(),
    station: currentStationSnapshot(),
    gallery: loadGallery(),
    bookmarks: loadBookmarks(),
    leaderboard: loadLeaderboard(),
    dreams: loadDreamJournal(),
    logbook: loadLogbook(),
    huntFound: loadHuntFound(),
    frozen: isFrozen,
    liveStream: liveStreamActive,
  };
  const blob = new Blob([JSON.stringify(session, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.download = `murmurarium-session-${Date.now()}.json`;
  link.href = URL.createObjectURL(blob);
  link.click();
  URL.revokeObjectURL(link.href);
  showToast("Session exported");
}

function importSessionFromFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const session = JSON.parse(String(reader.result || "{}"));
      if (session.station) applyStationSnapshot(session.station);
      if (Array.isArray(session.gallery)) {
        localStorage.setItem(GALLERY_KEY, JSON.stringify(session.gallery.slice(0, 12)));
        renderGallery();
      }
      if (Array.isArray(session.bookmarks)) {
        localStorage.setItem(BOOKMARK_KEY, JSON.stringify(session.bookmarks.slice(0, BOOKMARK_MAX)));
        renderBookmarks();
      }
      if (Array.isArray(session.leaderboard)) {
        localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(session.leaderboard.slice(0, 8)));
        renderLeaderboard();
      }
      if (Array.isArray(session.dreams)) {
        localStorage.setItem(DREAM_JOURNAL_KEY, JSON.stringify(session.dreams.slice(0, 10)));
        renderDreamJournal();
      }
      if (Array.isArray(session.logbook)) {
        localStorage.setItem(LOGBOOK_KEY, JSON.stringify(session.logbook.slice(0, 40)));
        renderLogbook();
      }
      start = performance.now();
      loadState(true);
      showToast("Session imported");
    } catch {
      showToast("Invalid session file");
    }
  };
  reader.readAsText(file);
}

function loadGallery() {
  return readStore(GALLERY_KEY, "spectral-switchboard-gallery");
}

function renderGallery() {
  const items = loadGallery();
  galleryCount.textContent = `${items.length} saved`;
  galleryList.innerHTML = items
    .map(
      (item, index) => `
        <li>
          <button type="button" data-index="${index}" class="gallery-load">${item.callsign}</button>
          <span>${item.seed}</span>
        </li>
      `
    )
    .join("");
  galleryList.querySelectorAll(".gallery-load").forEach((button) => {
    button.addEventListener("click", () => {
      const entry = items[Number(button.dataset.index)];
      if (!entry) return;
      applyStationSnapshot(entry);
      start = performance.now();
      loadState(true);
      showToast(`Gallery: ${entry.callsign || "station"}`);
    });
  });
}

function loadLeaderboard() {
  return readStore(LEADERBOARD_KEY, "spectral-switchboard-leaderboard");
}

function renderLeaderboard() {
  const entries = loadLeaderboard();
  leaderboardCount.textContent = `${entries.length} solves`;
  leaderboardList.innerHTML = entries
    .map(
      (entry, index) => `
        <li>
          <span class="leaderboard-rank">${index + 1}</span>
          <span>
            <strong>${entry.callsign}</strong>
            <em>${entry.word} · ${entry.grade}</em>
          </span>
          <b>${entry.coherence}%</b>
        </li>
      `
    )
    .join("");
}

function recordLeaderboardSolve() {
  if (!state?.challenge || !challengeSolved) return;
  const entries = loadLeaderboard();
  const entry = {
    callsign: state.signal.callsign,
    word: state.challenge.secretWord,
    grade: state.analysis.signalGrade || "—",
    coherence: Math.round(state.analysis.coherence * 100),
    solvedAt: Date.now(),
  };
  const duplicate = entries.some((item) => item.word === entry.word && item.callsign === entry.callsign);
  if (!duplicate) {
    entries.unshift(entry);
    localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(entries.slice(0, 8)));
    renderLeaderboard();
  }
}

function exportGallery() {
  const items = loadGallery();
  if (!items.length) {
    hoverText.textContent = "Gallery is empty — save a station first.";
    return;
  }
  const blob = new Blob([JSON.stringify(items, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.download = `murmurarium-gallery-${Date.now()}.json`;
  link.href = URL.createObjectURL(blob);
  link.click();
  URL.revokeObjectURL(link.href);
  showToast(`Exported ${items.length} station(s)`);
}

function toggleLiveStream() {
  const enabled = liveStreamButton.getAttribute("aria-pressed") !== "true";
  liveStreamButton.setAttribute("aria-pressed", String(enabled));
  liveStreamActive = enabled;
  if (enabled) {
    isFrozen = false;
    freezeButton.setAttribute("aria-pressed", "false");
    freezeButton.textContent = "Freeze";
    hoverText.textContent = "Live local stream — fast ticks from the onboard engine.";
    showToast("Live stream on");
  } else {
    hoverText.textContent = "Live stream stopped.";
    showToast("Live stream off");
  }
}

function saveToGallery() {
  if (!state) return;
  const items = loadGallery();
  items.unshift({ callsign: state.signal.callsign, ...currentStationSnapshot(), savedAt: Date.now() });
  localStorage.setItem(GALLERY_KEY, JSON.stringify(items.slice(0, 12)));
  renderGallery();
  showToast("Saved to gallery");
}

function toggleFullscreen() {
  const target = document.querySelector(".stage");
  if (!document.fullscreenElement) target.requestFullscreen?.();
  else document.exitFullscreen?.();
}

async function shareStation() {
  syncUrlState();
  const url = `${window.location.origin}${window.location.pathname}${window.location.search}${window.location.hash}`;
  try {
    await navigator.clipboard.writeText(url);
    hoverText.textContent = "Station link copied to clipboard.";
    showToast("Share URL copied");
  } catch {
    hoverText.textContent = url;
    showToast("Copy failed — URL in hover text");
  }
}

function capture() {
  const link = document.createElement("a");
  link.download = `murmurarium-${Date.now()}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

function exportJson() {
  if (!state) return;
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.download = `murmurarium-${state.signal.callsign}.json`;
  link.href = URL.createObjectURL(blob);
  link.click();
  URL.revokeObjectURL(link.href);
  showToast("Transmission JSON exported");
}

function exportWav() {
  if (!state?.waveform?.length) return;
  const sampleRate = 8000;
  const samples = state.waveform.flatMap((sample, index) => {
    const tone = state.packets[index % state.packets.length]?.tone ?? 60;
    const hz = 440 * 2 ** ((tone - 69) / 12);
    const wobble = Math.sin((index / state.waveform.length) * Math.PI * 2 * (hz / 120));
    return [Math.max(-1, Math.min(1, sample * 0.7 + wobble * 0.25))];
  });
  const repeated = [];
  const stretch = Math.max(1, Math.floor(sampleRate / 40));
  samples.forEach((sample) => {
    for (let index = 0; index < stretch; index += 1) repeated.push(sample);
  });
  const buffer = new ArrayBuffer(44 + repeated.length * 2);
  const view = new DataView(buffer);
  const writeString = (offset, text) => {
    for (let index = 0; index < text.length; index += 1) view.setUint8(offset + index, text.charCodeAt(index));
  };
  writeString(0, "RIFF");
  view.setUint32(4, 36 + repeated.length * 2, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, repeated.length * 2, true);
  repeated.forEach((sample, index) => {
    view.setInt16(44 + index * 2, sample * 0x7fff, true);
  });
  const link = document.createElement("a");
  link.download = `murmurarium-${state.signal.callsign}-${Date.now()}.wav`;
  link.href = URL.createObjectURL(new Blob([buffer], { type: "audio/wav" }));
  link.click();
  URL.revokeObjectURL(link.href);
  showToast("WAV exported");
}

function toggleFreeze() {
  isFrozen = !isFrozen;
  freezeButton.setAttribute("aria-pressed", String(isFrozen));
  freezeButton.textContent = isFrozen ? "Resume" : "Freeze";
  if (!isFrozen) {
    start = performance.now();
    loadState(true);
  }
}

function toggleSound() {
  if (audio) {
    audio.oscillators.forEach((osc) => osc.stop());
    audio.noiseSource?.stop();
    audio.context.close();
    audio = null;
    soundButton.setAttribute("aria-pressed", "false");
    return;
  }
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext || !state) return;
  const context = new AudioContext();
  const gain = context.createGain();
  gain.gain.value = 0.032;
  const noiseGain = context.createGain();
  noiseGain.gain.value = Number(noiseInput.value) * 0.018;
  const noiseBuffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const noiseData = noiseBuffer.getChannelData(0);
  for (let index = 0; index < noiseData.length; index += 1) noiseData[index] = (Math.random() * 2 - 1) * 0.35;
  const noiseSource = context.createBufferSource();
  noiseSource.buffer = noiseBuffer;
  noiseSource.loop = true;
  noiseSource.connect(noiseGain);
  noiseGain.connect(gain);
  gain.connect(context.destination);
  noiseSource.start();
  const oscillators = state.packets.slice(0, 5).map((packet, index) => {
    const osc = context.createOscillator();
    const localGain = context.createGain();
    osc.type = index % 2 === 0 ? "sawtooth" : "sine";
    osc.frequency.value = midiToHz(packet.tone);
    localGain.gain.value = 0.16;
    osc.connect(localGain);
    localGain.connect(gain);
    osc.start();
    return osc;
  });
  audio = { context, oscillators, noiseGain, noiseSource };
  soundButton.setAttribute("aria-pressed", "true");
}

function updateAudio() {
  if (!audio || !state) return;
  audio.noiseGain.gain.setTargetAtTime(Number(noiseInput.value) * 0.018, audio.context.currentTime, 0.15);
  state.packets.slice(0, audio.oscillators.length).forEach((packet, index) => {
    audio.oscillators[index].frequency.setTargetAtTime(midiToHz(packet.tone), audio.context.currentTime, 0.12);
  });
}

function midiToHz(note) {
  return 440 * 2 ** ((note - 69) / 12);
}

function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function alpha(hex, opacity) {
  const value = hex.replace("#", "");
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}

function nudge(input, delta, min, max, digits) {
  const next = Math.min(max, Math.max(min, Number(input.value) + delta));
  input.value = digits == null ? String(Math.round(next)) : next.toFixed(digits);
  loadState(true);
}

canvas.addEventListener("pointermove", (event) => {
  const rect = canvas.getBoundingClientRect();
  pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
});
canvas.addEventListener("pointerleave", () => {
  pointer = { x: -1, y: -1 };
});
canvas.addEventListener("pointerdown", (event) => {
  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  if (inLayout(spectrumLayout, x, y)) {
    const u = (x - spectrumLayout.left) / spectrumLayout.width;
    const hz = 1.0 + u * (35 * 0.54);
    frequencyInput.value = Math.min(19.9, Math.max(1, hz)).toFixed(2);
    loadState(true);
    showToast(`Tuned ${Number(frequencyInput.value).toFixed(2)} MHz`);
    return;
  }
  const radius = Math.min(canvas.clientWidth, canvas.clientHeight) * 0.29;
  const hovered = findHovered(canvas.clientWidth, canvas.clientHeight, canvas.clientWidth * 0.64, canvas.clientHeight * 0.48, radius);
  if (hovered) {
    lockedPacketId = hovered.id;
    showToast(hovered.label);
  }
});

[frequencyInput, noiseInput].forEach((input) => {
  input.addEventListener("wheel", (event) => {
    event.preventDefault();
    const step = Number(input.step) || 0.01;
    const delta = event.deltaY > 0 ? -step : step;
    nudge(input, delta, Number(input.min), Number(input.max), input === packetsInput ? null : 2);
  }, { passive: false });
});

seedInput.addEventListener("input", () => loadState(true));
frequencyInput.addEventListener("input", () => loadState(true));
noiseInput.addEventListener("input", () => loadState(true));
packetsInput.addEventListener("input", () => loadState(true));
modeInput.addEventListener("change", () => loadState(true));
modulationInput?.addEventListener("change", () => {
  loadState(true);
  showToast(`Modulation: ${modulationInput.value}`);
});
mixSeedInput.addEventListener("input", () => loadState(true));
mixAmountInput.addEventListener("input", () => loadState(true));
scanButton.addEventListener("click", scan);
autoScanButton.addEventListener("click", toggleAutoScan);
eventSeedButton.addEventListener("click", loadEventSeed);
tapeRecordButton.addEventListener("click", toggleTapeRecord);
tapePlayButton.addEventListener("click", playTape);
tapeClearButton.addEventListener("click", clearTape);
challengeForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!state?.challenge) return;
  const guess = challengeGuess.value.trim().toLowerCase();
  if (guess === state.challenge.secretWord) {
    challengeSolved = true;
    challengeStatus.textContent = "solved";
    recordLeaderboardSolve();
    hoverText.textContent = `Challenge cleared: the hidden word was "${state.challenge.secretWord}".`;
    showToast("Challenge solved");
  } else {
    challengeStatus.textContent = "miss";
    hoverText.textContent = "Not quite. Keep tuning and inspect the packet stack.";
  }
});
shareButton.addEventListener("click", shareStation);
fullscreenButton.addEventListener("click", toggleFullscreen);
gallerySaveButton.addEventListener("click", saveToGallery);
galleryExportButton.addEventListener("click", exportGallery);
liveStreamButton.addEventListener("click", toggleLiveStream);
freezeButton.addEventListener("click", toggleFreeze);
captureButton.addEventListener("click", capture);
exportButton.addEventListener("click", exportJson);
exportWavButton.addEventListener("click", exportWav);
dreamSaveButton.addEventListener("click", saveDreamEntry);
bookmarkSaveButton?.addEventListener("click", saveBookmark);
sessionExportButton?.addEventListener("click", exportSession);
sessionImportButton?.addEventListener("click", () => sessionFileInput?.click());
sessionFileInput?.addEventListener("change", () => {
  const file = sessionFileInput.files?.[0];
  importSessionFromFile(file);
  sessionFileInput.value = "";
});
relayCopyButton.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(relayCode.textContent);
    showToast("Relay code copied");
  } catch {
    hoverText.textContent = relayCode.textContent;
  }
});
relayImportForm.addEventListener("submit", (event) => {
  event.preventDefault();
  importRelayCode(relayPasteInput.value);
});
dnaCompareForm.addEventListener("submit", (event) => {
  event.preventDefault();
  compareDnaHashes(dnaCompareInput.value);
});
soundButton.addEventListener("click", toggleSound);
presetButtons.forEach((button) => button.addEventListener("click", usePreset));
huntNextButton?.addEventListener("click", tuneNextHunt);
logQsoButton?.addEventListener("click", logQso);
qslOpenButton?.addEventListener("click", openQsl);
qslClose?.addEventListener("click", closeQsl);
qslDownload?.addEventListener("click", downloadQsl);
helpOpen?.addEventListener("click", () => {
  helpOverlay.hidden = false;
});
helpClose?.addEventListener("click", () => {
  helpOverlay.hidden = true;
});
helpOverlay?.addEventListener("click", (event) => {
  if (event.target === helpOverlay) helpOverlay.hidden = true;
});
qslOverlay?.addEventListener("click", (event) => {
  if (event.target === qslOverlay) closeQsl();
});
deskToggle?.addEventListener("click", () => {
  const open = document.body.classList.toggle("desk-open");
  deskToggle.setAttribute("aria-expanded", String(open));
  deskToggle.textContent = open ? "Stage" : "Desk";
});
window.addEventListener("resize", () => {
  resizeCanvas();
  if (reducedMotion) draw();
});
prefersReducedMotion.addEventListener("change", onReducedMotionChange);

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    helpOverlay.hidden = true;
    closeQsl();
    return;
  }
  if (event.target.matches("input, textarea, select")) return;
  const key = event.key.toLowerCase();
  if (key === "s") {
    event.preventDefault();
    scan();
  } else if (key === "f") {
    event.preventDefault();
    toggleFreeze();
  } else if (key === "l") {
    event.preventDefault();
    toggleLiveStream();
  } else if (key === "a") {
    event.preventDefault();
    toggleAutoScan();
  } else if (key === "c") {
    event.preventDefault();
    capture();
  } else if (key === "w") {
    event.preventDefault();
    exportWav();
  } else if (key === "b") {
    event.preventDefault();
    saveBookmark();
  } else if (key === "e") {
    event.preventDefault();
    exportSession();
  } else if (key === "q") {
    event.preventDefault();
    openQsl();
  } else if (key === "h") {
    event.preventDefault();
    tuneNextHunt();
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    nudge(frequencyInput, 0.05, 1, 19.9, 2);
  } else if (event.key === "ArrowDown") {
    event.preventDefault();
    nudge(frequencyInput, -0.05, 1, 19.9, 2);
  } else if (event.key === "ArrowLeft") {
    event.preventDefault();
    nudge(noiseInput, -0.02, 0, 1, 2);
  } else if (event.key === "ArrowRight") {
    event.preventDefault();
    nudge(noiseInput, 0.02, 0, 1, 2);
  } else if (key === "?") {
    helpOverlay.hidden = !helpOverlay.hidden;
  }
});

setInterval(() => {
  if (!liveStreamActive) loadState(false);
  else loadState(false);
  if (reducedMotion && state) draw();
}, 120);
setInterval(updateUtcClock, 1000);
updateUtcClock();
resizeCanvas();
loadUrlState();
renderGallery();
renderLeaderboard();
renderDreamJournal();
renderBookmarks();
renderHunt();
renderLogbook();
document.documentElement.classList.toggle("reduced-motion", reducedMotion);
if (reducedMotion) {
  isFrozen = true;
  freezeButton.setAttribute("aria-pressed", "true");
  freezeButton.textContent = "Resume";
}
loadState(true);
ensureAnimationLoop();
