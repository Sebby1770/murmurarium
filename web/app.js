import {
  HUNT_POOL, buildTransmission, compareDna, dailyHunt, decodeRelay,
  encodeRelay, listPresets, utcDateISO,
} from "./engine.js";
import {
  BANKS, MAX_SESSION, appendFrame, huntMatch, nextFrameDelay, parseSession,
  stationFrom, stationFromURL, stationMatches, validateBank,
} from "./receiver.js";
import { Scope } from "./scope.js";
import { Monitor, encodeWav, renderClip } from "./audio.js";
import { displayFrequency, icon } from "./instruments.js";
import { drawQslCard } from "./card.js";

const el = (id) => document.getElementById(id);
const all = (selector) => document.querySelectorAll(selector);
const click = (id, callback) => el(id).addEventListener("click", callback);
const text = (id, value) => { el(id).textContent = value; };
const pressed = (id, on) => el(id).setAttribute("aria-pressed", String(on));
const percent = (x) => Math.round(x * 100) + "%";
const node = (tag, value = "", className = "") => {
  const item = document.createElement(tag);
  item.textContent = value;
  item.className = className;
  return item;
};

const motion = matchMedia("(prefers-reduced-motion: reduce)");
const scope = new Scope(el("scope"));
const fields = Object.keys(stationFrom());
const input = (key) => el(key.replace("_", "-"));
const presets = listPresets().slice(0, -1).map(({ name, ...values }) => ({ name, station: stationFrom(values) }));
let station = stationFromURL(location);
let state, monitor, refresh, autoTimer, toastTimer, urlTimer, audioTimer;
let t = 0, last = performance.now(), frozen = motion.matches, fast = false;
let hunt = dailyHunt();
let huntFound = readHunt();
let historyLog = [];
let recording = false, playing = false, head = 0, tapeStart, playTimer, live;
let tape = [];

function toast(message, duration = 2600) {
  const item = el("toast");
  (document.querySelector("dialog[open]") ?? document.body).append(item);
  item.textContent = message;
  item.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { item.hidden = true; }, duration);
}

function closeModal() {
  document.querySelector("dialog[open]")?.close();
}

function openModal(name) {
  closeModal();
  if (name === "library") renderLibrary();
  if (name === "tools") {
    renderTools(true);
    renderEntries(el("history"), historyLog);
    renderEntries(el("dreams"), banks.dreams);
    renderEntries(el("leaderboard"), banks.leaderboard);
  }
  if (name === "qsl") drawQslCard(el("qsl-canvas"), state);
  el(name).showModal();
}

for (const dialog of all("dialog")) {
  const close = node("button", "", "icon");
  close.dataset.close = "";
  close.dataset.icon = "close";
  close.setAttribute("aria-label", "Close");
  dialog.prepend(close);
  dialog.onclick = (event) => {
    const box = dialog.getBoundingClientRect();
    if (event.target === dialog && (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom)) dialog.close();
  };
  dialog.onclose = () => { if (dialog.contains(el("toast"))) el("toast").hidden = true; };
}
for (const button of all("[data-close]")) button.onclick = closeModal;
for (const button of all("[data-open]")) button.onclick = () => openModal(button.dataset.open);
for (const item of all("[data-icon]")) icon(item, item.dataset.icon);

function updateClock() {
  const date = new Date();
  text("utc-clock", date.toISOString().slice(11, 19) + " UTC");
  if (hunt.date !== utcDateISO(date)) {
    hunt = dailyHunt();
    huntFound = readHunt();
    renderHunt();
  }
}

function currentUrl() {
  const params = new URLSearchParams(station);
  return location.origin + location.pathname + "#" + params;
}

function setView(view) {
  scope.view = view;
  scope.canvas.setAttribute("aria-label", {
    spectrum: "Signal waveform and waterfall. Click or drag across the frequency scale to tune.",
    radar: "Packet radar. Select a contact or use Inspect packets in Station tools.",
    phase: "XY phase trace and station constellation.",
    image: "Simulated fax or slow-scan TV image.",
  }[view]);
  for (const button of all("[data-view]")) {
    button.setAttribute("aria-pressed", String(view === button.dataset.view));
  }
  scope.draw();
  showDecode();
}

function showDecode() {
  const packet = state.packets.find((item) => item.id === scope.lock);
  const inspect = packet && scope.view === "radar";
  text("decoded", inspect ? describePacket(packet) : state.signal.decoded.replace(/^Decoded: /, ""));
  document.querySelector(".decode h2").lastChild.textContent = inspect ? "Packet " + packet.label : "Decoded transmission";
}

function updateStatus() {
  const status = live ? (playing ? "Replay" : "Tape") : frozen ? "Frozen" : "Live";
  text("status", status);
  el("status").parentElement.dataset.status = status;
  pressed("freeze", live ? !playing : frozen);
  el("freeze").querySelector("span").textContent = live ? (playing ? "Pause" : "Play") : frozen ? "Resume" : "Freeze";
  icon(el("freeze"), (live ? !playing : frozen) ? "play" : "pause");
  pressed("live-stream", fast);
}

function showRange(range) {
  const fraction = (range.valueAsNumber - Number(range.min)) / (Number(range.max) - Number(range.min) || 1);
  range.style.setProperty("--position", percent(fraction));
}

function showControls() {
  for (const key of fields) {
    const field = input(key);
    if (document.activeElement !== field || field.type !== "text") field.value = station[key];
  }
  for (const range of all("input[type=range]")) showRange(range);
  el("direct").value = station.frequency.toFixed(3);
  displayFrequency(station.frequency);
  document.querySelector(".postcard-link").href = "./postcard.html#" + new URLSearchParams(station);
  text("noise-value", percent(station.noise));
  text("packets-value", station.packets);
  text("mix-value", percent(station.mix_amount));
  pressed("mix-open", !!state.mix);
  text("mix-description", state.mix ? "Blending with " + state.mix.seed : "Enter a second phrase and raise the amount to blend two stations.");
  text("callsign", state.signal.callsign);
  text("band", state.band + " band");
  el("frequency").setAttribute("aria-valuetext", station.frequency + " MHz");
  for (const { station: preset, button } of presets) {
    button.setAttribute("aria-pressed", String(stationMatches(station, preset)));
  }
  pressed("bookmark-save", banks.bookmarks.some((item) => stationMatches(station, item)));
  document.querySelector('[data-view="image"]').hidden = !["sstv", "fax"].includes(state.mode);
}

function render(reset = false, animate = false) {
  state = buildTransmission({ ...station, t });
  scope.update(station, state, t, reset, animate);
  if (reset) {
    showControls();
    updateStatus();
    if (monitor) {
      clearTimeout(audioTimer);
      audioTimer = setTimeout(() => monitor?.tune(state), 45);
    }
    clearTimeout(urlTimer);
    urlTimer = setTimeout(() => history.replaceState(null, "", currentUrl()), 180);
    if (!live) {
      checkHunt();
      const entry = { ...station, callsign: state.signal.callsign, typing: document.activeElement === el("seed") };
      if (historyLog[0]?.seed === entry.seed || (document.activeElement === el("seed") && historyLog[0]?.typing)) historyLog[0] = entry;
      else historyLog = [entry, ...historyLog].slice(0, 12);
    }
  }
  showDecode();
  text("s-meter", state.sMeter);
  text("snr", state.snr.toFixed(1) + " dB");
  el("vu-fill").style.width = percent(state.vu);
  el("vu-meter").setAttribute("aria-valuenow", String(Math.round(100 * state.vu)));
  if (el("tools").open) renderTools(reset);
  if (recording) recordFrame();
}

function schedule() {
  clearTimeout(refresh);
  if (frozen || live || document.hidden) return;
  last = performance.now();
  refresh = setTimeout(() => {
    t += (performance.now() - last) / 1000;
    render(false, !motion.matches && !fast);
    schedule();
  }, fast ? 120 : 400);
}

function tune(values, restart = true) {
  const next = stationFrom(values);
  if (live) finishTape(false);
  if (restart) t = 0;
  const changeMode = next.mode !== station.mode;
  if (changeMode || next.seed !== station.seed || next.packets !== station.packets ||
      next.mix_seed !== station.mix_seed || next.mix_amount !== station.mix_amount || next.modulation !== station.modulation) {
    scope.lock = null;
    text("challenge-status", "");
    text("dna-result", "");
    el("guess").value = "";
  }
  station = next;
  if (changeMode) {
    if (["fax", "sstv"].includes(station.mode)) setView("image");
    else if (scope.view === "image") setView("spectrum");
  }
  render(true);
  schedule();
}

function freeze() {
  if (live) return togglePlay();
  frozen = !frozen;
  if (frozen) {
    stopAuto();
    if (recording) stopRecording();
    scope.previous = null;
    scope.draw();
  }
  updateStatus();
  schedule();
}

function nudge(key, delta) {
  stopAuto();
  tune({ ...station, [key]: Number((station[key] + delta).toFixed(3)) }, false);
}

function scan() {
  const available = HUNT_POOL.filter((seed) => seed !== station.seed);
  tune({
    seed: available[Math.floor(Math.random() * available.length)],
    mode: station.mode, modulation: station.modulation,
    frequency: (2 + Math.random() * 16).toFixed(2),
    noise: (Math.random() * 0.72).toFixed(2), packets: 12 + Math.floor(Math.random() * 24),
  });
}

function stopAuto() {
  clearInterval(autoTimer);
  autoTimer = null;
  pressed("auto-scan", false);
}

function toggleAuto() {
  if (autoTimer) return stopAuto();
  if (frozen) frozen = false;
  scan();
  autoTimer = setInterval(scan, 4500);
  pressed("auto-scan", true);
}

function makePresets() {
  for (const preset of presets) {
    const button = node("button", "", "preset");
    const { waveform } = buildTransmission(preset.station);
    const chart = node("canvas");
    chart.width = 320;
    chart.height = 62;
    chart.setAttribute("aria-hidden", "true");
    const ctx = chart.getContext("2d");
    ctx.strokeStyle = "#90deca";
    ctx.lineWidth = 2;
    ctx.beginPath();
    waveform.forEach((value, i) => ctx.lineTo(i * 2, 31 - 35 * value));
    ctx.stroke();
    button.append(node("strong", preset.name), chart, node("span", preset.station.frequency.toFixed(2) + " MHz"));
    button.title = preset.station.seed;
    button.onclick = () => { stopAuto(); tune(preset.station); };
    el("preset-grid").append(button);
    preset.button = button;
  }
}

for (const key of fields) {
  const field = input(key);
  field.addEventListener("input", () => {
    stopAuto();
    tune({ ...station, [key]: field.value }, key === "seed");
  });
  if (field.type === "text") field.onblur = () => {
    field.value = station[key];
    if (key === "seed" && historyLog.length) historyLog[0].typing = false;
  };
}
el("direct").onchange = (event) => {
  if (!Number.isFinite(event.target.valueAsNumber)) {
    event.target.value = station.frequency.toFixed(3);
    return;
  }
  stopAuto();
  tune({ ...station, frequency: event.target.value }, false);
};
el("direct").onkeydown = (event) => { if (event.key === "Enter") event.target.blur(); };
click("minus", () => nudge("frequency", -0.01));
click("plus", () => nudge("frequency", 0.01));
click("event-seed", () => { stopAuto(); tune(listPresets().at(-1)); });
click("mix-clear", () => tune({ ...station, mix_seed: "", mix_amount: 0 }, false));
click("scan", () => { stopAuto(); scan(); });
click("auto-scan", toggleAuto);
click("freeze", freeze);
click("live-stream", () => {
  if (live) finishTape();
  fast = !fast;
  if (fast) frozen = false;
  updateStatus();
  schedule();
});
click("fullscreen", async () => {
  const panel = document.querySelector(".stage");
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (panel.requestFullscreen) await panel.requestFullscreen();
    else panel.classList.toggle("expanded");
  } catch { panel.classList.toggle("expanded"); }
});
for (const button of all("[data-view]")) button.onclick = () => setView(button.dataset.view);

function interact(event) {
  const canvas = scope.canvas;
  const rect = canvas.getBoundingClientRect();
  const hit = scope.hit(event.clientX - rect.left, event.clientY - rect.top);
  if (hit?.frequency) {
    if (event.type === "pointerdown") canvas.setPointerCapture(event.pointerId);
    stopAuto();
    tune({ ...station, frequency: hit.frequency }, false);
  } else if (scope.view === "radar" && event.type === "pointerdown") {
    scope.lock = hit?.packet?.id ?? null;
    scope.draw();
    showDecode();
  }
}
scope.canvas.onpointerdown = interact;
scope.canvas.onpointermove = (event) => {
  if (scope.canvas.hasPointerCapture(event.pointerId)) interact(event);
};

click("sound", async () => {
  if (monitor) {
    monitor.close();
    monitor = null;
  } else {
    try {
      monitor = new Monitor();
      monitor.volume(Number(el("volume").value));
      monitor.tune(state);
      await monitor.context.resume();
    } catch {
      monitor?.close();
      monitor = null;
      toast("Audio unavailable in this browser");
    }
  }
  pressed("sound", !!monitor);
  el("sound").querySelector("span").textContent = monitor ? "Mute" : "Listen";
});
el("volume").oninput = (event) => {
  showRange(event.target);
  monitor?.volume(event.target.valueAsNumber);
};

// Tapes contain station settings and the simulation clock. A preview never mutates
// the live station, its log, or hunt progress.
function updateDeck() {
  // Keep the receiver open while there is a tape in memory.
  const postcards = document.querySelector(".postcard-link");
  postcards.target = tape.length || recording ? "_blank" : "_self";
  postcards.title = postcards.target === "_blank" ?
    "Open audio postcards in a new tab to keep your tape" : "Send a message through sound";
  pressed("tape-record", recording);
  el("tape-record").querySelector("span").textContent = recording ? "Stop" : "Record";
  el("tape-play").querySelector("span").textContent = playing ? "Pause" : "Play";
  icon(el("tape-play"), playing ? "pause" : "play");
  el("tape-play").disabled = !tape.length || recording;
  el("tape-clear").disabled = !tape.length || recording;
  el("tape-return").disabled = !live;
  el("seek").disabled = tape.length < 2 || recording;
  el("seek").max = Math.max(1, tape.length - 1);
  el("seek").value = head;
  showRange(el("seek"));
  text("tape-count", live ? (head + 1) + " / " + tape.length : tape.length + " frames");
  updateStatus();
}

function recordFrame() {
  const at = Math.round(performance.now() - tapeStart);
  appendFrame(tape, { station, t, at });
  head = tape.length - 1;
  updateDeck();
}

function stopRecording() {
  recording = false;
  head = 0;
  updateDeck();
}

function preview(index) {
  stopAuto();
  clearTimeout(refresh);
  clearTimeout(playTimer);
  if (!live) live = { station, t, view: scope.view, lock: scope.lock };
  head = index;
  const frame = tape[head];
  const changed = !stationMatches(station, frame.station);
  station = frame.station;
  t = frame.t;
  if (!["sstv", "fax"].includes(station.mode) && scope.view === "image") setView("spectrum");
  render(changed);
  updateDeck();
  if (!playing) return;
  if (head === tape.length - 1) {
    playing = false;
    updateDeck();
  } else {
    playTimer = setTimeout(() => preview(head + 1), nextFrameDelay(tape, head));
  }
}

function togglePlay() {
  if (recording || !tape.length) return;
  playing = !playing;
  preview(playing && head === tape.length - 1 ? 0 : head);
}

function finishTape(restore = true) {
  playing = false;
  clearTimeout(playTimer);
  if (live && restore) {
    ({ station, t } = live);
    scope.lock = live.lock;
    setView(live.view);
  }
  live = null;
  head = 0;
  if (restore) {
    render(true);
    schedule();
  }
  updateDeck();
}

click("tape-record", () => {
  if (recording) return stopRecording();
  if (live) finishTape();
  frozen = false;
  recording = true;
  tapeStart = performance.now() - (tape.length ? tape.at(-1).at + 400 : 0);
  recordFrame();
  schedule();
});
click("tape-return", () => finishTape());
click("tape-play", togglePlay);
click("tape-clear", () => {
  if (live) finishTape();
  tape = [];
  updateDeck();
});
el("seek").oninput = (event) => {
  playing = false;
  preview(event.target.valueAsNumber);
};

// Local banks keep the previous release's keys. Sessions and URL phrases are
// always inserted via textContent, including labels shown inside buttons.
function read(key, fallback) {
  try {
    const raw = localStorage.getItem("murmurarium-" + key) ??
      (fallback ? localStorage.getItem("spectral-switchboard-" + key) : null);
    const parsed = JSON.parse(raw || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

function save(key, value) {
  try {
    localStorage.setItem("murmurarium-" + key, JSON.stringify(value));
  } catch {
    setTimeout(() => toast("Storage unavailable. Export your session before closing."), 0);
  }
}

const banks = {};
for (const [name, bank] of Object.entries(BANKS)) {
  try { banks[name] = validateBank(name, read(bank.key, true)); }
  catch { banks[name] = []; }
}

function addEntry(name, entry) {
  const bank = BANKS[name];
  banks[name] = [entry, ...banks[name]].slice(0, bank.limit);
  save(bank.key, banks[name]);
}

function renderEntries(container, items, name) {
  container.replaceChildren();
  if (!items.length) container.append(node("p", "No entries yet."));
  for (const item of items) {
    const row = node("div", "", "entry");
    if (item.seed) {
      const recall = node("button", item.callsign);
      recall.onclick = () => { closeModal(); stopAuto(); tune(item); };
      const description = node("div", item.seed);
      const details = [item.frequency.toFixed(3) + " MHz", item.mode, item.modulation.toUpperCase()];
      if (item.utc) details.push("RST " + item.rst, item.utc.slice(0, 16).replace("T", " ") + " UTC");
      description.append(node("small", details.join(" · ")));
      row.append(recall, description);
    } else {
      row.append(node("strong", item.callsign), node("div", item.text ?? (item.word + " · " + item.grade + " · " + item.coherence + "%")));
    }
    if (name) {
      const remove = node("button", "×", "icon");
      remove.setAttribute("aria-label", "Remove " + item.callsign);
      remove.onclick = () => {
        banks[name] = banks[name].filter((entry) => entry !== item);
        save(BANKS[name].key, banks[name]);
        renderLibrary();
        showControls();
      };
      row.append(remove);
    }
    container.append(row);
  }
}

function renderLibrary() {
  const query = el("search").value.trim().toLowerCase();
  el("banks").replaceChildren();
  for (const name of ["bookmarks", "gallery", "logbook"]) {
    const matched = banks[name].filter((item) =>
      [item.seed, item.callsign, item.mode, item.modulation, item.frequency].join(" ").toLowerCase().includes(query));
    const entries = node("div", "", "entries");
    el("banks").append(node("h3", name + " · " + matched.length + " / " + BANKS[name].limit), entries);
    renderEntries(entries, matched, name);
  }
}
el("search").oninput = renderLibrary;

function bookmark() {
  const index = banks.bookmarks.findIndex((entry) => stationMatches(station, entry));
  if (index !== -1) {
    banks.bookmarks.splice(index, 1);
    save(BANKS.bookmarks.key, banks.bookmarks);
    toast("Bookmark removed");
  } else {
    if (banks.bookmarks.length >= BANKS.bookmarks.limit) return toast("Bookmark bank full. Remove a station in Library.");
    addEntry("bookmarks", { ...station, callsign: state.signal.callsign, savedAt: Date.now() });
    toast("Station bookmarked");
  }
  showControls();
}

function logQso() {
  const qsl = el("qsl").open ? cardStation : { ...station, ...state.qsl };
  addEntry("logbook", { ...qsl, utc: new Date().toISOString() });
  toast("Logged " + qsl.callsign);
}

click("bookmark-save", bookmark);
click("gallery-save", () => {
  addEntry("gallery", { ...station, callsign: state.signal.callsign, savedAt: Date.now() });
  el("search").value = "";
  renderLibrary();
  toast("Saved to gallery");
});
click("log-qso", logQso);
click("qsl-log", logQso);
click("dream-save", () => {
  if (banks.dreams.some((item) => item.text === state.dream.text)) return toast("Already saved");
  addEntry("dreams", { ...state.dream, callsign: state.signal.callsign, savedAt: Date.now() });
  renderEntries(el("dreams"), banks.dreams);
  toast("Dream saved");
});

function readHunt() {
  const stored = read("hunt-" + hunt.date);
  return new Set(hunt.targets.filter((target) => stored.includes(target.id)).map((target) => target.id));
}

function selectTarget(target) {
  closeModal();
  stopAuto();
  tune({ ...target, frequency: station.frequency });
  if (!huntFound.has(target.id)) {
    toast("Tune to " + target.frequency.toFixed(2) + " MHz to confirm " + target.id, 6500);
    el("direct").focus();
    el("direct").select();
  }
}

function renderHunt() {
  text("hunt-progress", huntFound.size + "/" + hunt.targets.length);
  text("hunt-date", hunt.date + " UTC · " + huntFound.size + " of 5 confirmed");
  el("hunt-next").disabled = huntFound.size === hunt.targets.length;
  el("hunt-list").replaceChildren();
  for (const target of hunt.targets) {
    const button = node("button", target.id + (huntFound.has(target.id) ? " ✓" : ""));
    button.onclick = () => selectTarget(target);
    const row = node("div", "", "entry");
    const label = node("div", target.hint);
    label.append(node("small", target.frequency.toFixed(2) + " MHz · " + target.mode + " · " + target.modulation.toUpperCase()));
    row.append(button, label);
    el("hunt-list").append(row);
  }
}

function checkHunt() {
  const match = hunt.targets.find((item) => huntMatch(station, item));
  if (!match || huntFound.has(match.id)) return;
  huntFound.add(match.id);
  save("hunt-" + hunt.date, [...huntFound]);
  renderHunt();
  toast(huntFound.size === hunt.targets.length ? "Night hunt complete!" : match.id + " confirmed");
}

function nextHunt() {
  const target = hunt.targets.find((item) => !huntFound.has(item.id));
  if (target) selectTarget(target);
  else toast("All five signals confirmed");
}
click("hunt-next", nextHunt);

function describePacket(p) {
  if (!p) return "Select a packet to read its message.";
  const marker = state.challenge.markerPacket === p.id ? " · whisper “" + state.challenge.secretWord + "”" : "";
  return p.phrase + " · " + p.band + " · tone " + p.tone + marker;
}

function rows(list, values) {
  list.replaceChildren();
  for (const [key, value] of Object.entries(values)) {
    const row = node("div");
    row.append(node("dt", key), node("dd", value));
    list.append(row);
  }
}

function renderTools(reset) {
  const { analysis, ionosphere, signal, dna, dream } = state;
  text("station-info", signal.callsign + " · " + signal.palette.name + " · " + state.rst.code + " RST");
  rows(el("stats"), {
    Stability: percent(signal.stability), Coherence: percent(analysis.coherence),
    Carrier: signal.carrier.toFixed(3) + " MHz", Grade: analysis.signalGrade,
    Links: analysis.linkCount, Strongest: analysis.strongestPacket.label,
    Ionosphere: ionosphere.layer + " · " + Math.round(ionosphere.skipKm) + " km",
    Interference: percent(analysis.interference), Dominant: analysis.dominantFrequency + " MHz",
  });
  el("bands").replaceChildren(...analysis.bandPlan.map((band) => {
    const row = node("div", band.hz.toFixed(2) + " MHz");
    const meter = node("meter");
    meter.value = band.amp;
    row.append(meter, node("span", percent(band.amp)));
    return row;
  }));
  el("timeline").replaceChildren(...state.timeline.map((point) => {
    const bar = node("div", percent(point.coherence));
    bar.style.setProperty("--level", percent(point.coherence));
    bar.title = point.t + " seconds";
    return bar;
  }));
  text("dream-text", dream.mood + " · " + dream.text);
  if (!reset) return;
  text("relay-code", encodeRelay(station));
  text("dna-hash", dna.hash + " · " + percent(dna.resonance) + " resonance" +
    (dna.hybrid ? " · " + percent(dna.hybrid.score) + " hybrid match" : ""));
  el("dna-bars").replaceChildren(...dna.bars.map((level) => {
    const bar = node("div");
    bar.style.setProperty("--level", percent(level));
    return bar;
  }));
  text("challenge-hint", state.challenge.hint);
  text("packet-detail", describePacket(state.packets.find((packet) => packet.id === scope.lock)));
  el("packet-list").replaceChildren(...[...state.packets].sort((a, b) => b.strength - a.strength).map((packet) => {
    const button = node("button", packet.glyph + " " + packet.label + " · " + percent(packet.strength));
    button.setAttribute("aria-pressed", String(packet.id === scope.lock));
    button.onclick = () => {
      scope.lock = packet.id;
      for (const item of all("#packet-list button")) item.setAttribute("aria-pressed", String(item === button));
      text("packet-detail", describePacket(packet));
      showDecode();
      scope.draw();
    };
    return button;
  }));
}

click("inspect", () => {
  el("challenge").open = true;
  el("challenge").scrollIntoView({ block: "start" });
  el("challenge").querySelector("summary").focus({ preventScroll: true });
});
el("challenge-form").onsubmit = (event) => {
  event.preventDefault();
  const word = el("guess").value.trim().toLowerCase();
  if (word !== state.challenge.secretWord) return text("challenge-status", "Try another packet with that glyph.");
  text("challenge-status", "Solved · " + word);
  const callsign = state.signal.callsign;
  if (!banks.leaderboard.some((item) => item.callsign === callsign && item.word === word)) {
    addEntry("leaderboard", {
      callsign, word, grade: state.analysis.signalGrade,
      coherence: Math.round(state.analysis.coherence * 100), solvedAt: Date.now(),
    });
    renderEntries(el("leaderboard"), banks.leaderboard);
  }
};
el("relay-import").onsubmit = (event) => {
  event.preventDefault();
  try {
    const next = stationFrom(decodeRelay(el("relay-paste").value));
    stopAuto();
    tune(next);
    closeModal();
    toast("Relay restored");
  } catch { toast("Invalid relay code"); }
};
el("dna-compare").onsubmit = (event) => {
  event.preventDefault();
  const match = compareDna(state.dna.hash, el("dna-input").value);
  text("dna-result", percent(match.score) + " match · " + match.overlap + " matching positions");
};

async function copy(value) {
  try {
    await navigator.clipboard.writeText(value);
    toast("Copied to clipboard");
  } catch {
    openModal("clipboard");
    const field = el("clipboard").querySelector("input");
    field.value = value;
    field.select();
  }
}

function download(name, href) {
  const link = node("a");
  link.download = name;
  link.href = href;
  link.click();
}

function saveFile(name, data, type = "application/json") {
  const href = URL.createObjectURL(new Blob([type === "application/json" ? JSON.stringify(data, null, 2) : data], { type }));
  download(name, href);
  setTimeout(() => URL.revokeObjectURL(href), 1500);
}

function exportSession() {
  saveFile("murmurarium-session.json", {
    version: 2, exportedAt: new Date().toISOString(), station, t, tape, ...banks,
    huntFound: [...huntFound], huntDate: hunt.date, frozen, liveStream: fast,
  });
}

async function importSession(file) {
  if (!file) return;
  if (file.size > MAX_SESSION) return toast("Session exceeds 2 MB");
  let session;
  try { session = parseSession(await file.text(), hunt.date); }
  catch { return toast("Invalid session. Your current session is unchanged."); }
  stopAuto();
  stopRecording();
  finishTape(false);
  for (const [name, items] of Object.entries(session.banks)) {
    banks[name] = items;
    save(BANKS[name].key, items);
  }
  for (const id of session.hunt) huntFound.add(id);
  save("hunt-" + hunt.date, [...huntFound]);
  renderHunt();
  fast = session.fast;
  frozen = session.frozen || motion.matches;
  t = session.t;
  tape = session.tape;
  updateDeck();
  tune(session.station, false);
  closeModal();
  toast("Session restored");
}

let cardStation;
function openCard() {
  cardStation = { ...station, ...state.qsl };
  openModal("qsl");
}

click("copy-text", () => copy(el("decoded").textContent));
click("share", () => copy(currentUrl()));
click("relay-copy", () => copy(encodeRelay(station)));
click("qsl-open", openCard);
click("export-qsl", openCard);
click("qsl-download", () => download("qsl-" + cardStation.callsign + ".png", el("qsl-canvas").toDataURL()));
click("capture", () => download(state.signal.callsign + "-scope.png", scope.canvas.toDataURL()));
click("export-wav", () => saveFile(state.signal.callsign + ".wav", encodeWav(renderClip(state)), "audio/wav"));
click("export-json", () => saveFile(state.signal.callsign + ".json", state));
click("gallery-export", () => saveFile("murmurarium-gallery.json", banks.gallery));
click("session-export", exportSession);
click("session-import", () => el("session-file").click());
el("session-file").onchange = (event) => {
  importSession(event.target.files[0]);
  event.target.value = "";
};

const shortcuts = {
  s: ["Random station", "scan"], a: ["Auto-scan", "auto-scan"], f: ["Freeze or resume", "freeze"],
  m: ["Listen or mute", "sound"], l: ["Fast refresh", "live-stream"], b: ["Toggle bookmark", "bookmark-save"],
  q: ["QSL card", "qsl-open"], h: ["Next hunt target", "hunt-next"], c: ["Capture PNG", "capture"],
  w: ["Save WAV", "export-wav"], e: ["Save session", "session-export"], r: ["Record or stop tape", "tape-record"],
  ArrowUp: ["Frequency +0.05 MHz", () => nudge("frequency", 0.05)],
  ArrowDown: ["Frequency −0.05 MHz", () => nudge("frequency", -0.05)],
  ArrowLeft: ["Noise −2%", () => nudge("noise", -0.02)],
  ArrowRight: ["Noise +2%", () => nudge("noise", 0.02)],
  "?": ["Shortcuts", () => openModal("help")],
};
rows(el("shortcuts"), Object.fromEntries(Object.entries(shortcuts).map(([key, [label]]) => [key, label])));
window.addEventListener("keydown", (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey || document.querySelector("dialog[open]")) return;
  if (event.key === "Escape") document.querySelector(".stage").classList.remove("expanded");
  if (event.target.matches("input, select, textarea")) return;
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (!Object.hasOwn(shortcuts, key) || (event.repeat && !key.startsWith("Arrow"))) return;
  event.preventDefault();
  const action = shortcuts[key][1];
  if (typeof action === "function") action();
  else el(action).click();
});

motion.addEventListener("change", () => {
  if (motion.matches) {
    stopAuto();
    if (live) finishTape();
    if (!frozen) freeze();
  }
});
document.addEventListener("visibilitychange", schedule);
document.querySelector(".skip-link").onclick = (event) => {
  event.preventDefault();
  el("seed").focus();
};
window.addEventListener("hashchange", () => {
  if (location.hash.includes("seed=")) { stopAuto(); tune(stationFromURL(location)); }
});

makePresets();
updateClock();
setInterval(updateClock, 1000);
renderHunt();
if (["sstv", "fax"].includes(station.mode)) scope.view = "image";
render(true);
setView(scope.view);
updateDeck();
schedule();
