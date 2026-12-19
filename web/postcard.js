import { installNearby } from "./nearby.js";
import { RATE } from "./audio.js";
import { buildTransmission, listPresets } from "./engine.js";
import { stationFrom, stationFromURL } from "./receiver.js";
import { icon } from "./instruments.js";
import { HEADER, NOTE_LIMIT, COLUMN } from "./postcard-codec.js";
import { columnAt, markColumn, paintSpectrum, printStamp } from "./postcard-display.js";

const el = (id) => document.getElementById(id);
const put = (id, value) => { el(id).textContent = value; };
const current = stationFromURL(location);
const choices = [current, ...listPresets().map(stationFrom).filter((s) =>
  JSON.stringify(s) !== JSON.stringify(current))];
const effects = document.querySelectorAll("[data-effect]");
const worker = new Worker(new URL("./postcard-worker.js", import.meta.url), { type: "module" });
const lengthInBytes = (s) => new TextEncoder().encode(s).length;
const snippets = [
  "I left the porch light on. Follow the signal home.",
  "The tide turns at 05:10. Bring a radio.",
  "To the night shift, from somewhere over the Pacific.",
  "The moon is on the wrong side of the window again.",
  "If the fog lifts, I’ll be waiting at platform seven.",
  "Report from the coast — all the lighthouses are singing.",
  "You made it. Now tune the beacon and listen.",
];
const chart = el("spectrum");
const audio = new Audio();
audio.volume = Number(el("volume").value);
let station = choices[0];
let packet = null, selected = 0, job = 0, timer, animation, audioURL;
let imported = false, draft, filename = "", custom = {}, effect = "clean";
let example = 0;

for (const target of document.querySelectorAll("[data-icon]")) icon(target, target.dataset.icon);
for (const [i, entry] of choices.entries()) {
  el("sender").add(new Option((i ? "" : "Receiver · ") + entry.seed, i.toString()));
}
el("sender").value = "0";
document.querySelector(".return").href = "./#" + new URLSearchParams(station);
el("darkroom").hash = new URLSearchParams(station).toString();
el("learn").onclick = () => el("about").showModal();
el("close").onclick = () => el("about").close();

function identify() {
  const tx = buildTransmission(station);
  put("origin", tx.signal.callsign);
  put("channel", [station.frequency.toFixed(3) + " MHz", station.modulation.toUpperCase(), station.mode].join(" · "));
  printStamp(el("stamp"), station);
}

function updateRange(control) {
  control.style.setProperty("--position", (100 * control.value / control.max) + "%");
}

function showError(message = "") {
  put("error", message);
  el("error").hidden = !message;
}

function clock() {
  const time = audio.currentTime || 0;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el("scrub").value = time;
  updateRange(el("scrub"));
  put("clock", time.toFixed(2));
  const needle = el("needle");
  needle.hidden = true;
  if (packet && !reduced) {
    const { offset, count } = packet.result;
    const index = (time * RATE - offset) / COLUMN;
    if (index >= 0 && index < count) {
      needle.hidden = false;
      markColumn(needle, index, count);
    }
  }
}

function tick() {
  clock();
  if (!audio.paused) animation = requestAnimationFrame(tick);
}

function stop() {
  cancelAnimationFrame(animation);
  audio.pause();
  icon(el("play"), "play");
  el("play").setAttribute("aria-label", "Play signal");
}

el("play").onclick = async () => {
  if (!audio.paused) return stop();
  if (!packet) return;
  if (audio.ended) audio.currentTime = 0;
  try {
    await audio.play();
    icon(el("play"), "pause");
    el("play").setAttribute("aria-label", "Pause signal");
    tick();
  } catch (err) {
    if (err.name !== "AbortError") showError("Could not play this WAV in your browser.");
  }
};
audio.onended = () => { stop(); audio.currentTime = 0; clock(); };
el("scrub").oninput = (event) => { audio.currentTime = event.target.valueAsNumber; clock(); };
el("volume").oninput = (event) => { audio.volume = event.target.valueAsNumber; updateRange(event.target); };
updateRange(el("volume"));

const bitButtons = [];
for (let bit = 0; bit < 13; bit++) {
  const button = document.createElement("button");
  button.type = "button";
  const label = document.createElement("small");
  label.textContent = [0, 1, 3, 7, 12].includes(bit) ? "P" : "D";
  button.append(label, document.createElement("span"));
  button.onclick = () => {
    if (!packet || imported) return;
    custom[selected] = (custom[selected] ?? 0) ^ (1 << bit);
    if (!custom[selected]) delete custom[selected];
    effect = Object.keys(custom).length ? "custom" : "clean";
    compose(false);
  };
  bitButtons.push(button);
  el("bits").append(button);
}

function selectColumn(index) {
  if (!packet) return;
  const { count, columns } = packet.result;
  selected = Math.max(0, Math.min(index, count - 1));
  const column = columns[selected];
  const fixed = column.repaired;
  markColumn(el("column-line"), selected, count);
  el("column-line").hidden = false;
  el("prev").disabled = selected === 0;
  el("next").disabled = selected === count - 1;
  put("position", "Byte " + (selected + 1) + " / " + count);
  for (const [bit, button] of bitButtons.entries()) {
    const value = (column.word >>> bit) & 1;
    button.disabled = imported || selected < 4;
    button.setAttribute("aria-label", "Bit " + (bit + 1) + ", " + value + (fixed === bit + 1 ? ", repaired" : ""));
    button.setAttribute("aria-pressed", String(!!value));
    button.classList.toggle("repaired", fixed === bit + 1);
    button.lastElementChild.textContent = value;
  }
  const code = column.byte.toString(16).padStart(2, "0").toUpperCase();
  const symbol = column.byte >= 32 && column.byte < 127 ? "  /  “" + String.fromCharCode(column.byte) + "”" : "";
  put("symbol", column.invalid ? "Unreadable byte" : "0x" + code + symbol);
  const status = column.invalid ? "Uncorrectable error" : fixed ? "Bit " + fixed + " repaired" :
    selected < 4 ? "Frame header · read only" : "No error detected";
  put("correction", status);
  el("correction").dataset.state = column.invalid ? "bad" : fixed ? "fixed" : "ok";
}

el("prev").onclick = () => selectColumn(selected - 1);
el("next").onclick = () => selectColumn(selected + 1);
chart.onclick = (event) => {
  if (packet) selectColumn(columnAt(chart, event.clientX, packet.result.count));
};

function repaint() {
  paintSpectrum(chart, packet);
  if (packet) selectColumn(selected);
  clock();
}
new ResizeObserver(repaint).observe(chart);

function busy(pending) {
  el("save").disabled = pending || !packet || imported;
  el("play").disabled = pending || !packet;
  el("scrub").disabled = pending || !packet;
  el("tune").hidden = pending || !packet?.result.valid;
  el("bits").inert = pending;
  el("integrity").dataset.state = pending ? "waiting" : packet?.result.valid ? "ok" : "bad";
  if (pending) put("integrity", "Reading tones…");
}

function showResult(data) {
  packet = data;
  const result = packet?.result;
  const seconds = packet ? packet.samples.length / RATE : 0;
  if (audioURL) URL.revokeObjectURL(audioURL);
  audio.removeAttribute("src");
  if (packet) {
    audioURL = URL.createObjectURL(new Blob([packet.wav], { type: "audio/wav" }));
    audio.src = audioURL;
  }
  audio.load();
  el("scrub").max = seconds || 1;
  put("end", seconds.toFixed(2) + "s");
  put("duration", result ? result.count + " bytes  /  " + seconds.toFixed(2) + " s" : "—");
  document.querySelector(".inspector").hidden = !result;
  el("column-line").hidden = !result;
  put("decoded-note", result?.note ?? (result ? "The receiver could not verify this message." : "Waiting for a signal."));
  put("integrity", !result ? "No signal" : result.valid ? "CRC verified" : "Check failed");
  if (result?.valid) {
    el("tune").href = "./#" + new URLSearchParams(result.station);
    const checksum = result.checksum.toString(16).padStart(8, "0").toUpperCase();
    put("report", result.corrected + " repaired · CRC-32 " + checksum);
  } else {
    put("report", result ? result.damaged + " damaged · " + result.corrected + " repaired" : "");
  }
  busy(false);
  repaint();
}

function sourceMode(readOnly) {
  imported = readOnly;
  el("source-title").querySelector("span").textContent = imported ? "Opened WAV" : "Write a postcard";
  el("sender").disabled = imported;
  el("message").readOnly = imported;
  el("effects").hidden = imported;
  el("clear").hidden = imported;
  el("example").hidden = imported;
  el("save").hidden = imported;
  el("back").hidden = !imported;
  el("remix").hidden = !imported;
  put("hint", imported ? "Select a column to inspect the bits measured from the WAV. P marks parity and D marks data." :
    "Select a column. Flip one bit to see it repaired, then a second to break the signal. P marks parity and D marks data.");
}

function importFailed(reason) {
  // Opening a file can interrupt the debounce after a keystroke. Rebuild
  // the current text before enabling download so it can't save an older note.
  if (imported) showResult(packet);
  else compose(false);
  showError(reason);
}

worker.onmessage = ({ data }) => {
  if (data.id !== job) return;
  if (data.error) {
    if (data.importing) return importFailed(data.error);
    showError(data.error);
    showResult(null);
    return;
  }
  if (data.importing) {
    if (!data.result.valid) {
      return importFailed("The checksum failed. This recording is damaged. Your current postcard is unchanged.");
    }
    if (!imported) draft = { station, choice: el("sender").value, message: el("message").value };
    sourceMode(true);
    station = data.result.station;
    identify();
    el("sender").querySelector('[value="imported"]')?.remove();
    el("sender").add(new Option(station.seed, "imported"));
    el("sender").value = "imported";
    el("message").value = data.result.note;
    put("byte-count", lengthInBytes(data.result.note) + " bytes");
    el("byte-count").classList.remove("over");
    put("notice", filename + " · Settings and message recovered from the audio.");
    selected = data.result.columns.findIndex((col) => col.repaired);
    if (selected < 0) selected = HEADER;
  }
  showResult(data);
};
worker.onerror = () => { showResult(null); showError("The receiver stopped. Reload the page to restart it."); };

function compose(reset = true, delay = 0) {
  const id = ++job;
  stop();
  clearTimeout(timer);
  showError();
  const message = el("message").value;
  const size = lengthInBytes(message);
  const start = HEADER + lengthInBytes(station.seed) + lengthInBytes(station.mix_seed);
  put("byte-count", size + " / " + NOTE_LIMIT + " bytes");
  el("byte-count").classList.toggle("over", size > NOTE_LIMIT);
  if (reset) {
    selected = start;
    custom = {};
    effect = "clean";
  }
  for (const button of effects) button.setAttribute("aria-pressed", String(button.dataset.effect === effect));
  const clean = effect === "clean";
  put("notice", clean ? "Anyone with the WAV can read your message and station settings." :
    "Your download includes these signal changes. Reset for a clean copy.");
  if (!message.trim() || size > NOTE_LIMIT) {
    showResult(null);
    if (size > NOTE_LIMIT) showError("Shorten your message by " + (size - NOTE_LIMIT) + " UTF-8 bytes.");
    return;
  }
  busy(true);
  timer = setTimeout(() => worker.postMessage({
    id, station, message, flips: custom, noise: effect === "static" ? 0.18 : 0,
  }), delay);
}

function reset() { compose(true); }
el("clear").onclick = reset;
for (const button of effects) button.onclick = () => {
  effect = button.dataset.effect;
  custom = {};
  const start = HEADER + lengthInBytes(station.seed) + lengthInBytes(station.mix_seed);
  const bytes = lengthInBytes(el("message").value);
  selected = start;
  if (effect === "repair") {
    for (let i = 0; i < bytes; i += 7) custom[start + i] = 1 << ((i + 2) % 13);
  } else if (effect === "loss") custom[start] = (1 << 2) | (1 << 4);
  compose(false);
};
el("sender").onchange = () => {
  station = choices[Number(el("sender").value)];
  identify();
  reset();
};
el("message").oninput = () => compose(true, 100);
el("example").onclick = () => {
  example = (example + 1) % snippets.length;
  el("sender").value = String((example % (choices.length - 1)) + 1);
  el("message").value = snippets[example];
  el("sender").onchange();
};
el("save").onclick = () => {
  if (!audioURL || !packet || imported) return;
  const link = document.createElement("a");
  link.download = "postcard-" + el("origin").textContent + ".wav";
  link.href = audioURL;
  link.click();
};

async function read(file, nearby = false) {
  if (!file) return;
  if (file.size > 24 * 1024 * 1024) return showError("Use a PCM WAV smaller than 24 MiB.");
  const id = ++job;
  filename = file.name;
  clearTimeout(timer);
  stop();
  showError();
  busy(true);
  try {
    const wav = await file.arrayBuffer();
    if (id === job) worker.postMessage({ id, wav, importing: true, nearby }, [wav]);
  } catch {
    if (id === job) importFailed("Could not open the file.");
  }
}

installNearby({ onStart: stop, onRecording: (file) => read(file, true) });
el("open").onclick = () => el("file").click();
el("file").onchange = (event) => { read(event.target.files[0]); event.target.value = ""; };
el("back").onclick = () => {
  sourceMode(false);
  station = draft.station;
  el("message").value = draft.message;
  el("sender").value = draft.choice;
  el("sender").querySelector('[value="imported"]')?.remove();
  identify();
  reset();
};
el("remix").onclick = () => {
  sourceMode(false);
  el("sender").querySelector('[value="imported"]')?.remove();
  el("sender").add(new Option("Imported · " + station.seed, String(choices.length)));
  el("sender").value = String(choices.length);
  choices.push(station);
  reset();
  el("message").focus();
};
window.addEventListener("dragover", (event) => {
  if (!event.dataTransfer.types.includes("Files")) return;
  event.preventDefault();
  el("drop").hidden = false;
});
window.addEventListener("dragleave", (event) => {
  if (!event.relatedTarget) el("drop").hidden = true;
});
window.addEventListener("drop", (event) => {
  event.preventDefault();
  el("drop").hidden = true;
  read(event.dataTransfer.files[0]);
});
window.addEventListener("pagehide", stop);
sourceMode(false);
identify();
reset();
document.fonts.ready.then(() => { identify(); repaint(); });
