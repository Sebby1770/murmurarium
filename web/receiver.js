import { DEFAULT_SEED, TRANSMISSION_MODES, MODULATION_MODES, normalizeSeed } from "./engine.js";

export const BANKS = {
  bookmarks: { limit: 12, key: "bookmarks", fields: ["callsign", "seed"] },
  gallery: { limit: 12, key: "gallery", fields: ["callsign", "seed"] },
  logbook: { limit: 40, key: "logbook", fields: ["callsign", "seed", "utc"] },
  dreams: { limit: 10, key: "dream-journal", fields: ["callsign", "text"] },
  leaderboard: { limit: 8, key: "leaderboard", fields: ["callsign", "word"] },
};

export const MAX_FRAMES = 240;
export const MAX_SESSION = 2 * 1024 * 1024;

function bounded(value, low, high, fallback) {
  if (value == null || value === "") return fallback;
  if (typeof value !== "number" && typeof value !== "string") throw new Error("Invalid number");
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error("Invalid number");
  return Math.min(high, Math.max(low, n));
}

export function stationFrom(input = {}) {
  if (input.seed != null && typeof input.seed !== "string") throw new Error("Invalid station");
  return {
    seed: normalizeSeed(input.seed || DEFAULT_SEED),
    frequency: bounded(input.frequency, 1, 19.9, 7.13),
    noise: bounded(input.noise, 0, 1, 0.32),
    packets: Math.trunc(bounded(input.packets, 6, 40, 18)),
    mode: TRANSMISSION_MODES.includes(input.mode) ? input.mode : "voice",
    modulation: MODULATION_MODES.includes(input.modulation) ? input.modulation : "am",
    mix_seed: input.mix_seed?.trim() ? normalizeSeed(input.mix_seed) : "",
    mix_amount: bounded(input.mix_amount, 0, 1, 0),
  };
}

export function stationFromURL(url) {
  const params = new URLSearchParams(url.search);
  for (const [name, value] of new URLSearchParams(url.hash.slice(1))) params.set(name, value);
  try {
    return stationFrom(Object.fromEntries(params));
  } catch {
    return stationFrom();
  }
}

export function stationMatches(a, b) {
  return Object.keys(a).every((key) => a[key] === b[key]);
}

export function huntMatch(station, target) {
  return station.seed === target.seed && station.mode === target.mode &&
    station.modulation === target.modulation && Math.abs(station.frequency - target.frequency) < 0.005;
}

export function validateBank(name, items) {
  const { limit, fields } = BANKS[name];
  if (!Array.isArray(items)) throw new Error("Expected a list");
  return items.slice(0, limit).map((entry) => {
    if (!fields.every((key) => typeof entry?.[key] === "string")) throw new Error("Invalid entry");
    // Never retain arbitrary nested values from an imported file.
    const safe = {};
    for (const key of ["callsign", "utc", "rst", "dna", "text", "mood", "grade", "word"]) {
      if (typeof entry[key] === "string") safe[key] = entry[key].slice(0, 512);
    }
    for (const key of ["savedAt", "solvedAt", "coherence"]) {
      if (Number.isFinite(entry[key])) safe[key] = entry[key];
    }
    return entry.seed == null ? safe : { ...safe, ...stationFrom(entry) };
  });
}

// Validate everything before replacing any of the listener's saved stations.
export function parseSession(text, today) {
  if (text.length > MAX_SESSION) throw new Error("Session too large");
  const data = JSON.parse(text);
  if (![1, 2].includes(data?.version) || typeof data.station?.seed !== "string") {
    throw new Error("Invalid session");
  }
  const banks = {};
  for (const name of Object.keys(BANKS)) {
    if (data[name] != null) banks[name] = validateBank(name, data[name]);
  }
  const day = data.huntDate ?? data.exportedAt?.slice(0, 10);
  const hunt = day === today && Array.isArray(data.huntFound)
    ? [...new Set(data.huntFound.filter((id) => typeof id === "string" && /^H[1-5]$/.test(id)))]
    : [];
  let last = -1;
  const tape = (data.tape ?? []).slice(-MAX_FRAMES).map((frame) => {
    if (typeof frame.station?.seed !== "string" || !Number.isFinite(frame.t) ||
        !Number.isFinite(frame.at) || frame.at < 0 || frame.at < last || frame.at > 86400000) {
      throw new Error("Invalid tape");
    }
    last = frame.at;
    return { station: stationFrom(frame.station), t: bounded(frame.t, 0, 1e8, 0), at: frame.at };
  });
  return {
    station: stationFrom(data.station), banks, hunt, tape,
    frozen: data.frozen === true, fast: data.liveStream === true,
    t: bounded(data.t, 0, 1e8, 0),
  };
}

export function appendFrame(frames, frame) {
  frames.push(frame);
  if (frames.length > MAX_FRAMES) frames.shift();
}

export function nextFrameDelay(frames, index) {
  if (!frames[index + 1]) return 0;
  return Math.max(16, Math.min(2000, frames[index + 1].at - frames[index].at));
}
