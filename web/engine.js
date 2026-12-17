/** Deterministic signal lab. Mirrors src/murmurarium/simulation.py */

export const VERSION = "1.0.0";
export const DEFAULT_SEED = "numbers station for houseplants";
export const MAX_SEED_LENGTH = 256;
export const TRANSMISSION_MODES = ["voice", "numbers", "morse", "hex", "sstv", "fax", "beacon"];
export const MODULATION_MODES = ["am", "fm", "noise-burst"];

const TAU = Math.PI * 2;
const MASK64 = 0xffffffffffffffffn;
const GOLDEN = 0x9e3779b97f4a7c15n;
const MIX1 = 0xbf58476d1ce4e5b9n;
const MIX2 = 0x94d049bb133111ebn;
const TWO53 = 9007199254740992;

const CALLSIGN_PREFIXES = ["VX", "MOTH", "LIMN", "NULL", "ORR", "KITE", "ECHO", "RIFT"];
const SIGNAL_VERBS = ["fold", "tune", "borrow", "mirror", "swallow", "polish", "misplace"];
const SIGNAL_OBJECTS = [
  "the basement moon",
  "a wet antenna",
  "three minutes of thunder",
  "the spare north",
  "a pocket eclipse",
  "the glass alphabet",
  "yesterday's dial tone",
];
const GLYPHS = ["<>", "/\\", "()", "~~", "**", "[]", "oo", "!!", "@@", "+-"];
const PALETTES = [
  ["ion orchard", "#060707", "#7cffc4", "#ffcf5a", "#ff4f9a", "#5bc0ff"],
  ["blackbox candy", "#08060a", "#f8f3d6", "#9cff3b", "#ff7043", "#9a7cff"],
  ["midnight pager", "#05070c", "#7de2d1", "#f3b43f", "#e84a5f", "#eef5db"],
  ["oxide aurora", "#0a0706", "#8fffd2", "#d8ff63", "#ff6b35", "#66a6ff"],
  ["velvet numbers", "#07050a", "#c8f7ff", "#ffd166", "#ef476f", "#7b9cff"],
  ["copper static", "#0b0805", "#9ef0c9", "#f4a261", "#e63946", "#8ecae6"],
  ["fog lantern", "#06080c", "#b8f0ff", "#ffc857", "#ff5d8f", "#7aa2ff"],
  ["salt marsh", "#050907", "#9dffd0", "#e7c15a", "#ff6b6b", "#6ec6ff"],
];
const MORSE_FRAGMENTS = ["... ---", ".-.. .. -- -. /", "-. --- .-. - ....", "... - .- - .. --- -."];
const NUMBER_GROUPS = ["17", "42", "88", "103", "204", "319", "507", "614", "821", "903"];
const HEX_FRAGMENTS = ["a4f2", "0d9c", "7b1e", "c0ff", "feed", "b33f", "dead", "cafe"];
const FAX_FRAGMENTS = ["weather chart", "thermal roll", "isobar wash", "coastline ghost"];
const BEACON_IDS = ["QRPP", "IDENT", "DE", "HB", "SK"];
const CHALLENGE_WORDS = [
  "orchard",
  "basement",
  "pager",
  "eclipse",
  "carrier",
  "thunder",
  "antenna",
  "lantern",
  "ionosphere",
  "switchboard",
];
const EVENT_SEEDS = [
  "solstice numbers relay",
  "equinox static choir",
  "aurora pager cadence",
  "meteor shower morse",
  "harvest fax drift",
  "polar beacon hymn",
];
export const HUNT_POOL = [
  "numbers station for houseplants",
  "lost pager under the pier",
  "antenna dreams in orange",
  "midnight kettle on channel nine",
  "static politely eating a map",
  "two magnets arguing with thunder",
  "secret weather from the laundromat",
  "glass alphabet on the night bus",
  "spare north of the river",
  "pocket eclipse over the tram",
  "yesterday's dial tone",
  "wet antenna behind the bakery",
  "fog lantern on channel four",
  "salt marsh numbers at dusk",
  "basement moon repeating 319",
];
const LOCATOR_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWX";

export class SeededRng {
  constructor(seed) {
    let state = BigInt(seed) & MASK64;
    this.state = state === 0n ? GOLDEN : state;
  }

  nextU64() {
    this.state = (this.state + GOLDEN) & MASK64;
    let z = this.state;
    z = ((z ^ (z >> 30n)) * MIX1) & MASK64;
    z = ((z ^ (z >> 27n)) * MIX2) & MASK64;
    return z ^ (z >> 31n);
  }

  random() {
    return Number(this.nextU64() >> 11n) / TWO53;
  }

  uniform(low, high) {
    return low + (high - low) * this.random();
  }

  randrange(start, stop) {
    if (stop === undefined) {
      stop = start;
      start = 0;
    }
    const span = stop - start;
    if (span <= 0) throw new Error("empty range");
    return start + Math.trunc(this.random() * span);
  }

  randint(low, high) {
    return this.randrange(low, high + 1);
  }

  choice(seq) {
    return seq[this.randrange(0, seq.length)];
  }

  sample(population, k) {
    const pool = [...population];
    const count = pool.length;
    if (k > count) throw new Error("sample larger than population");
    const picked = [];
    for (let index = 0; index < k; index += 1) {
      const swap = index + this.randrange(0, count - index);
      const tmp = pool[index];
      pool[index] = pool[swap];
      pool[swap] = tmp;
      picked.push(pool[index]);
    }
    return picked;
  }
}

export function utcDateISO(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export function eventSeed(isoDate) {
  const day = isoDate || utcDateISO();
  const digest = sha256Hex(day);
  const index = Number(BigInt("0x" + digest.slice(0, 8)) % BigInt(EVENT_SEEDS.length));
  return EVENT_SEEDS[index];
}

export function dailyHunt(isoDate) {
  const day = isoDate || utcDateISO();
  const rng = new SeededRng(seedToInt(`hunt|${day}`));
  const seeds = rng.sample(HUNT_POOL, 5);
  const targets = seeds.map((seed, index) => {
    const words = seed.split(" ");
    const hint = `${words.length} words · starts ${words[0][0].toUpperCase()} · ends ${words[words.length - 1].slice(-1)}`;
    return {
      id: `H${index + 1}`,
      seed,
      hint,
      frequency: roundTo(1.8 + rng.random() * 16.8, 2),
      mode: rng.choice(TRANSMISSION_MODES),
      modulation: rng.choice(MODULATION_MODES),
    };
  });
  return { date: day, targets };
}

export function listPresets() {
  return [
    { name: "Garden", seed: "numbers station for houseplants", frequency: 7.13, noise: 0.32, packets: 18, mode: "voice", modulation: "am" },
    { name: "Midnight", seed: "midnight kettle on channel nine", frequency: 11.41, noise: 0.18, packets: 24, mode: "morse", modulation: "fm" },
    { name: "Weather", seed: "secret weather from the laundromat", frequency: 4.72, noise: 0.61, packets: 30, mode: "numbers", modulation: "noise-burst" },
    { name: "Cipher", seed: "lost pager under the pier", frequency: 14.2, noise: 0.44, packets: 22, mode: "hex", modulation: "am" },
    { name: "Fax", seed: "fog lantern on channel four", frequency: 8.05, noise: 0.29, packets: 16, mode: "fax", modulation: "fm" },
    { name: "Beacon", seed: "polar beacon hymn", frequency: 14.08, noise: 0.12, packets: 10, mode: "beacon", modulation: "am" },
    { name: "Event", seed: eventSeed(), frequency: 9.8, noise: 0.27, packets: 20, mode: "sstv", modulation: "am" },
  ];
}

export function normalizeSeed(seed) {
  const text = String(seed ?? "").trim();
  if (!text) return DEFAULT_SEED;
  if (text.length > MAX_SEED_LENGTH) return [...text].slice(0, MAX_SEED_LENGTH).join("");
  return text;
}

export function seedToInt(seed) {
  const normalized = normalizeSeed(seed).toLowerCase();
  const digest = sha256Hex(normalized);
  return BigInt("0x" + digest.slice(0, 16));
}

export function encodeRelay({
  seed,
  frequency = 7.13,
  noise = 0.32,
  packets = 18,
  mode = "voice",
  mixSeed = "",
  mix_seed = "",
  mixAmount = 0,
  mix_amount = 0,
  modulation = "am",
} = {}) {
  const mixRaw = mixSeed || mix_seed || "";
  const mixClean = String(mixRaw).trim() ? normalizeSeed(mixRaw) : "";
  const payload = JSON.stringify([
    "1",
    normalizeSeed(seed),
    roundTo(Number(frequency), 3).toFixed(3),
    roundTo(Number(noise), 3).toFixed(3),
    String(Math.trunc(Number(packets))),
    normalizeMode(mode),
    normalizeModulation(modulation),
    mixClean,
    roundTo(Number(mixAmount || mix_amount || 0), 3).toFixed(3),
  ]);
  return b64urlEncode(payload);
}

export function decodeRelay(code) {
  const clean = String(code || "").trim();
  const padded = clean + "=".repeat((4 - clean.length % 4) % 4);
  let raw = JSON.parse(b64urlDecode(padded));
  if (Array.isArray(raw)) {
    if (raw[0] !== "1" || raw.length < 6) throw new Error("Unsupported relay");
    const [, seed, frequency, noise, packets, mode, modulation, mix_seed, mix_amount] = raw;
    raw = { seed, frequency, noise, packets, mode, modulation, mix_seed, mix_amount };
  }
  if (typeof raw?.seed !== "string" || typeof (raw.mix_seed ?? "") !== "string") {
    throw new Error("Invalid relay");
  }
  const frequency = Number(raw.frequency ?? 7.13);
  const noise = Number(raw.noise ?? 0.32);
  const packets = Number(raw.packets ?? 18);
  const mix_amount = Number(raw.mix_amount ?? 0);
  if (![frequency, noise, mix_amount].every(Number.isFinite) || !Number.isInteger(packets)) {
    throw new Error("Invalid relay settings");
  }
  return {
    seed: normalizeSeed(raw.seed), frequency, noise, packets, mix_amount,
    mode: normalizeMode(raw.mode),
    modulation: normalizeModulation(raw.modulation),
    mix_seed: raw.mix_seed?.trim() ? normalizeSeed(raw.mix_seed) : "",
  };
}

export function compareDna(leftHash, rightHash) {
  const left = String(leftHash || "").trim().toLowerCase();
  const right = String(rightHash || "").trim().toLowerCase();
  let overlap = 0;
  const n = Math.min(left.length, right.length);
  for (let i = 0; i < n; i += 1) if (left[i] === right[i]) overlap += 1;
  const length = Math.max(left.length, right.length, 1);
  return { left, right, overlap, score: roundTo(clamp(overlap / length, 0, 1)) };
}

export function buildTransmission(opts = {}) {
  const seed = normalizeSeed(opts.seed ?? DEFAULT_SEED);
  const mixRaw = opts.mixSeed ?? opts.mix_seed ?? "";
  const mixSeedClean = String(mixRaw).trim() ? normalizeSeed(mixRaw) : "";
  const modulation = normalizeModulation(opts.modulation ?? "am");
  const frequency = Number(opts.frequency ?? 7.13);
  const noise = Number(opts.noise ?? 0.32);
  const packets = Number(opts.packets ?? 18);
  const t = Number(opts.t ?? 0);
  const mode = opts.mode ?? "voice";
  const mixAmount = clamp(Number(opts.mixAmount ?? opts.mix_amount ?? 0), 0, 1);

  const primary = buildTransmissionCore({ seed, frequency, noise, packets, t, mode, modulation });
  if (mixAmount <= 0.01 || !mixSeedClean) return primary;

  const secondary = buildTransmissionCore({
    seed: mixSeedClean,
    frequency: frequency * (1.0 + mixAmount * 0.08),
    noise: Math.min(1.0, noise + mixAmount * 0.18),
    packets,
    t,
    mode,
    modulation,
  });
  return blendTransmissions(primary, secondary, mixAmount, mixSeedClean);
}

function buildTransmissionCore({ seed, frequency, noise, packets, t, mode, modulation }) {
  packets = Math.trunc(clamp(packets, 6, 40));
  frequency = clamp(Number(frequency), 1.0, 19.9);
  noise = clamp(Number(noise), 0.0, 1.0);
  t = Number(t);
  mode = normalizeMode(mode);
  modulation = normalizeModulation(modulation);
  seed = normalizeSeed(seed);

  const seedInt = seedToInt(seed);
  const rng = new SeededRng(seedInt);
  const palette = PALETTES[Number(seedInt % BigInt(PALETTES.length))];
  const callsign = callsignFrom(rng, seedInt);
  const phase = (Math.sin(t * 0.7 + frequency) + 1.0) / 2.0;
  const stability = clamp(1.0 - noise * 0.74 + phase * 0.18, 0.05, 1.0);
  const carrier = frequency * (1.0 + Math.sin(t * 0.17) * 0.006);

  const packetItems = [];
  for (let index = 0; index < packets; index += 1) {
    packetItems.push(buildPacket(seedInt, index, packets, frequency, noise, t, mode));
  }
  const waveform = buildWaveform(seedInt, frequency, noise, t, modulation);
  const spectrum = buildSpectrum(seedInt, frequency, noise, t, modulation);
  const links = buildLinks(packetItems);
  const analysis = buildAnalysis(packetItems, spectrum, links, stability);
  const challenge = buildChallenge(seedInt, packetItems);
  const constellation = buildConstellation(packetItems, links);
  const dna = buildStationDna(seed, mode, seedInt, modulation);
  const dream = buildDream(rng, packetItems, stability, mode);
  const lissajous = buildLissajous(waveform, frequency, t);
  const rst = rstFrom(stability, noise, mode);
  const band = bandName(frequency);
  const ionosphere = buildIonosphere(seedInt, frequency, noise, t, stability);
  const snr = roundTo(clamp(stability * 28.0 - noise * 12.0 + 4.0, -6.0, 36.0), 1);
  const vu = roundTo(clamp(stability * 0.6 + averageFromWaveform(waveform) * 0.4, 0, 1));

  return {
    version: VERSION,
    seed,
    mode,
    modulation,
    frequency: roundTo(frequency, 3),
    noise: roundTo(noise, 3),
    band,
    packets: packetItems,
    links,
    waveform,
    spectrum,
    analysis,
    challenge,
    constellation,
    dna,
    dream,
    lissajous,
    timeline: buildTimeline(seedInt, t, stability, mode),
    vu,
    rst,
    snr,
    sMeter: sMeter(snr),
    ionosphere,
    qsl: {
      callsign,
      rst: rst.code,
      band,
      frequency: roundTo(frequency, 3),
      mode,
      modulation,
      locator: locatorFrom(seedInt),
      snr,
      dna: dna.hash,
      seed,
    },
    signal: {
      callsign,
      decoded: decodedSentence(seed, rng, phase, stability, mode),
      phase: roundTo(phase, 4),
      stability: roundTo(stability, 4),
      carrier: roundTo(carrier, 4),
      palette: {
        name: palette[0],
        background: palette[1],
        trace: palette[2],
        amber: palette[3],
        hot: palette[4],
        cool: palette[5],
      },
    },
  };
}

function blendTransmissions(primary, secondary, mixAmount, mixSeed) {
  const blend = clamp(mixAmount, 0, 1);
  const inverse = 1.0 - blend;
  const waveform = primary.waveform.map((sample, index) =>
    roundTo(sample * inverse + secondary.waveform[index] * blend)
  );
  const spectrum = primary.spectrum.map((bin, index) => ({
    hz: bin.hz,
    amp: roundTo(bin.amp * inverse + secondary.spectrum[index].amp * blend),
  }));
  const mergedPackets = primary.packets.slice(0, Math.max(6, Math.trunc(primary.packets.length * inverse)));
  const secondaryPackets = secondary.packets.slice(0, Math.max(4, Math.trunc(secondary.packets.length * blend)));
  secondaryPackets.forEach((packet, index) => {
    mergedPackets.push({
      ...packet,
      id: `m${String(index).padStart(2, "0")}`,
      strength: roundTo(packet.strength * blend),
    });
  });
  const stability = clamp(
    primary.signal.stability * inverse + secondary.signal.stability * blend,
    0.05,
    1.0
  );
  const links = buildLinks(mergedPackets);
  const analysis = buildAnalysis(mergedPackets, spectrum, links, stability);
  analysis.mixAmount = roundTo(blend);
  analysis.mixSeed = mixSeed.trim();
  const snr = roundTo(primary.snr * inverse + secondary.snr * blend, 1);
  const rst = rstFrom(stability, primary.noise, primary.mode);
  return {
    ...primary,
    waveform,
    spectrum,
    packets: mergedPackets,
    links,
    analysis,
    challenge: buildChallenge(seedToInt(primary.seed), mergedPackets),
    constellation: buildConstellation(mergedPackets, links),
    vu: roundTo(clamp(stability * 0.65 + averageFromWaveform(waveform) * 0.35, 0, 1)),
    mix: { seed: mixSeed.trim(), amount: roundTo(blend) },
    modulation: primary.modulation ?? "am",
    signal: {
      ...primary.signal,
      decoded: `Mixed (${Math.trunc(blend * 100)}%): ${secondary.signal.decoded} interfering with ${primary.signal.decoded}`,
      stability: roundTo(stability),
    },
    dna: blendDna(primary.dna, secondary.dna, blend),
    dream: buildDream(new SeededRng(seedToInt(mixSeed) ^ BigInt(Math.trunc(blend * 1000))), mergedPackets, stability, primary.mode),
    lissajous: buildLissajous(waveform, primary.frequency, 0.0),
    snr,
    sMeter: sMeter(snr),
    rst,
    qsl: { ...primary.qsl, rst: rst.code, snr },
  };
}

function averageFromWaveform(waveform) {
  if (!waveform.length) return 0;
  let sum = 0;
  for (const sample of waveform) sum += Math.abs(sample);
  return sum / waveform.length;
}

function buildPacket(seedInt, index, count, frequency, noise, t, mode) {
  const local = new SeededRng(seedInt + BigInt(index) * 65537n);
  const ring = 0.18 + (index % 5) * 0.075 + local.random() * 0.045;
  const angle = (index / count) * TAU + frequency * 0.08 + local.uniform(-0.4, 0.4);
  const jitter = noise * 0.045 * Math.sin(t * local.uniform(0.5, 1.7) + index);
  const x = 0.5 + Math.cos(angle + t * 0.05) * (ring + jitter);
  const y = 0.5 + Math.sin(angle * 1.31 - t * 0.04) * (ring * 0.78 + jitter);
  const strength = clamp(local.uniform(0.38, 0.95) * (1.0 - noise * 0.36), 0.08, 1.0);
  const tone = 38 + Math.trunc((frequency * 3 + index * 5 + local.randrange(18)) % 34);
  const label = `${local.choice(CALLSIGN_PREFIXES)}-${String(index + local.randrange(11, 98)).padStart(2, "0")}`;
  const phrase = packetPhrase(local, mode, index);
  const band = packetBand(local, mode);
  const glyph = local.choice(GLYPHS);
  return {
    id: `p${String(index).padStart(2, "0")}`,
    glyph,
    label,
    phrase,
    band,
    x: roundTo(clamp(x, 0.06, 0.94)),
    y: roundTo(clamp(y, 0.08, 0.92)),
    strength: roundTo(strength),
    drift: roundTo(local.uniform(-1.0, 1.0)),
    phase: roundTo((angle % TAU) / TAU),
    tone,
    width: roundTo(local.uniform(0.006, 0.032)),
  };
}

function buildWaveform(seedInt, frequency, noise, t, modulation) {
  const rng = new SeededRng(seedInt ^ 0x5151474en);
  const samples = [];
  modulation = normalizeModulation(modulation);
  for (let index = 0; index < 160; index += 1) {
    const x = index / 159;
    const carrier = Math.sin((x * frequency * 2.8 + t * 0.32) * TAU);
    const sub = Math.sin((x * (frequency * 0.71 + 1.7) - t * 0.09) * TAU);
    const pulse = Math.sin((x * 3.0 + t * 0.2 + rng.random() * 0.01) * TAU);
    const staticNoise = (rng.random() - 0.5) * noise * 0.72;
    let sample;
    if (modulation === "fm") {
      const modulator = Math.sin((x * 1.4 + t * 0.55) * TAU);
      const fmPhase = (x * frequency * 2.8 + t * 0.32 + modulator * 0.55 * (1.0 + noise)) * TAU;
      sample = Math.sin(fmPhase) * 0.58 + sub * 0.18 + staticNoise * 0.65;
    } else if (modulation === "noise-burst") {
      const burstGate = Math.sin((x * 11.0 + t * 2.1 + Number(seedInt % 7n)) * TAU) > 0.72 ? 1.0 : 0.12;
      const burst = (rng.random() - 0.5) * (0.55 + noise * 0.9) * burstGate;
      sample = carrier * 0.18 + pulse * 0.12 * burstGate + burst + staticNoise * 0.4;
    } else {
      const envelope = 0.55 + 0.45 * Math.sin((x * 2.2 + t * 0.4) * TAU);
      sample = (carrier * envelope * 0.52 + sub * 0.22 + pulse * 0.16 + staticNoise) * 0.9;
    }
    samples.push(roundTo(clamp(sample * 0.88, -1.0, 1.0)));
  }
  return samples;
}

function buildSpectrum(seedInt, frequency, noise, t, modulation) {
  const rng = new SeededRng(seedInt ^ 0xbeefn);
  const bins = [];
  modulation = normalizeModulation(modulation);
  for (let index = 0; index < 36; index += 1) {
    const hz = 1.0 + index * 0.54;
    const distance = Math.abs(hz - frequency);
    const peak = Math.exp(-(distance ** 2) / 2.2);
    const harmonic = 0.34 * Math.exp(-((hz - frequency * 0.5) ** 2) / 1.1);
    const shimmer = 0.11 * Math.sin(index * 0.73 + t * 1.3);
    const staticNoise = rng.random() * noise * 0.42;
    let amp;
    if (modulation === "fm") {
      let sideband = 0.22 * Math.exp(-((hz - frequency * 1.35) ** 2) / 1.6);
      sideband += 0.16 * Math.exp(-((hz - frequency * 0.72) ** 2) / 1.4);
      amp = clamp(0.04 + peak * 0.85 + harmonic * 0.7 + sideband + shimmer + staticNoise, 0, 1);
    } else if (modulation === "noise-burst") {
      const floor = 0.08 + noise * 0.28 + rng.random() * 0.12;
      const spike = peak * (1.15 + 0.35 * Math.sin(index * 1.7 + t * 2.4));
      amp = clamp(floor + spike * 0.7 + harmonic * 0.25 + staticNoise, 0, 1);
    } else {
      amp = clamp(0.04 + peak + harmonic + shimmer + staticNoise, 0, 1);
    }
    bins.push({ hz: roundTo(hz, 2), amp: roundTo(amp) });
  }
  return bins;
}

function buildLinks(packets) {
  const links = [];
  for (let leftIndex = 0; leftIndex < packets.length; leftIndex += 1) {
    const left = packets[leftIndex];
    for (let rightIndex = leftIndex + 1; rightIndex < packets.length; rightIndex += 1) {
      const right = packets[rightIndex];
      const distance = Math.hypot(left.x - right.x, left.y - right.y);
      const phaseGap = Math.abs(left.phase - right.phase);
      if (distance < 0.24 && phaseGap < 0.36) {
        links.push({
          from: left.id,
          to: right.id,
          gain: roundTo((1.0 - distance / 0.24) * (1.0 - phaseGap * 0.7)),
        });
      }
    }
  }
  return links.sort((a, b) => b.gain - a.gain).slice(0, 80);
}

function buildAnalysis(packets, spectrum, links, stability) {
  const strongestPacket = maxBy(packets, (packet) => packet.strength);
  const dominantBin = maxBy(spectrum, (item) => item.amp);
  const averageStrength = packets.reduce((sum, packet) => sum + packet.strength, 0) / packets.length;
  const averageDrift = packets.reduce((sum, packet) => sum + Math.abs(packet.drift), 0) / packets.length;
  const linkDensity = links.length / Math.max(1, packets.length);
  const coherence = clamp(stability * 0.72 + averageStrength * 0.2 + Math.min(linkDensity, 1.0) * 0.08, 0, 1);
  const interference = clamp(1.0 - coherence + averageDrift * 0.35, 0, 1);
  const bandPlan = [...spectrum]
    .sort((a, b) => b.amp - a.amp)
    .slice(0, 5)
    .map((bin) => ({ hz: bin.hz, amp: bin.amp }));
  return {
    strongestPacket: {
      id: strongestPacket.id,
      label: strongestPacket.label,
      strength: strongestPacket.strength,
      tone: strongestPacket.tone,
    },
    dominantFrequency: dominantBin.hz,
    dominantAmplitude: dominantBin.amp,
    averageStrength: roundTo(averageStrength),
    averageDrift: roundTo(averageDrift),
    linkCount: links.length,
    linkDensity: roundTo(linkDensity),
    coherence: roundTo(coherence),
    interference: roundTo(interference),
    bandPlan,
    signalGrade: signalGrade(coherence, interference),
  };
}

function signalGrade(coherence, interference) {
  const score = coherence * 0.7 + (1.0 - interference) * 0.3;
  if (score >= 0.82) return "A";
  if (score >= 0.68) return "B";
  if (score >= 0.5) return "C";
  return "D";
}

function callsignFrom(rng, seedInt) {
  const prefix = rng.choice(CALLSIGN_PREFIXES);
  const digits = String(Number(seedInt % 997n)).padStart(3, "0");
  const suffix = rng.choice(["A", "X", "Q", "N", "V"]);
  return `${prefix}-${digits}-${suffix}`;
}

function normalizeMode(mode) {
  const normalized = String(mode || "voice").trim().toLowerCase();
  return TRANSMISSION_MODES.includes(normalized) ? normalized : "voice";
}

function normalizeModulation(modulation) {
  const normalized = String(modulation || "am").trim().toLowerCase().replaceAll("_", "-");
  return MODULATION_MODES.includes(normalized) ? normalized : "am";
}

function packetPhrase(local, mode, index) {
  if (mode === "numbers") return `group ${local.sample(NUMBER_GROUPS, 3).join(" ")}`;
  if (mode === "morse") return local.choice(MORSE_FRAGMENTS);
  if (mode === "hex") return local.sample(HEX_FRAGMENTS, 4).join(" ");
  if (mode === "sstv") {
    const lines = ["scanline", "phosphor row", "image burst", "slowvision frame"];
    return `${local.choice(lines)} ${String(index + local.randrange(1, 99)).padStart(2, "0")}`;
  }
  if (mode === "fax") return `${local.choice(FAX_FRAGMENTS)} ${String(index + local.randrange(1, 24)).padStart(2, "0")}`;
  if (mode === "beacon") return `${local.choice(BEACON_IDS)} ${local.choice(CALLSIGN_PREFIXES)}`;
  return `${local.choice(SIGNAL_VERBS)} ${local.choice(SIGNAL_OBJECTS)}`;
}

function packetBand(local, mode) {
  const bands = {
    numbers: ["counted carrier", "group repeat", "cipher cadence", "station math"],
    morse: ["dash weather", "dot lattice", "keyer drift", "relay echo"],
    hex: ["dump stream", "nibble rain", "opcode haze", "checksum glow"],
    sstv: ["slowscan drift", "phosphor wash", "image carrier", "frame bleed"],
    fax: ["chart roll", "thermal sweep", "isobar rain", "paper fade"],
    beacon: ["ident pulse", "skip beacon", "QRPP glow", "night marker"],
  };
  return local.choice(bands[mode] || ["low velvet", "green carrier", "knife weather", "paper orbit"]);
}

function buildStationDna(seed, mode, seedInt, modulation = "am") {
  const digest = sha256Hex(`${seed}|${mode}|${modulation}|${seedInt.toString()}`);
  const codons = [];
  for (let index = 0; index < 24; index += 4) codons.push(digest.slice(index, index + 4));
  const bars = codons.map((codon) => Number.parseInt(codon.slice(0, 2), 16) / 255);
  return {
    hash: digest.slice(0, 16),
    codons,
    bars: bars.map((value) => roundTo(value)),
    resonance: roundTo(bars.reduce((sum, value) => sum + value, 0) / bars.length),
  };
}

function blendDna(primary, secondary, blend) {
  let overlap = 0;
  for (let i = 0; i < primary.codons.length; i += 1) {
    if (primary.codons[i] === secondary.codons[i]) overlap += 1;
  }
  const hybridScore = roundTo((overlap / Math.max(1, primary.codons.length)) * (1.0 - blend * 0.35));
  return {
    hash: primary.hash,
    codons: primary.codons,
    bars: primary.bars,
    resonance: roundTo(primary.resonance * (1.0 - blend) + secondary.resonance * blend),
    hybrid: { secondaryHash: secondary.hash, overlap, score: hybridScore },
  };
}

function buildDream(rng, packets, stability, mode) {
  const ranked = [...packets].sort((a, b) => b.strength - a.strength).slice(0, 3);
  const fragments = ranked.map((packet) => packet.phrase);
  if (!fragments.length) fragments.push("static without a name");
  const mood = stability > 0.7 ? "lucid" : stability > 0.4 ? "half-remembered" : "dissolving";
  const verbs = ["whispers", "repeats", "misremembers", "folds into", "borrows"];
  const opener = rng.choice([
    "In the margin of the carrier,",
    "Between two impossible stations,",
    "While the green sweep turns,",
    "Under a pocket eclipse,",
  ]);
  let body = `${fragments[0]}, then ${rng.choice(verbs)} ${fragments[1]}`;
  if (fragments.length > 2) body += `, until ${fragments[2]} arrives on ${mode} cadence`;
  return { mood, text: `${opener} ${body}.`, coherence: roundTo(stability) };
}

function buildLissajous(waveform, frequency, t) {
  const points = [];
  const ratio = 1.0 + (frequency % 3) * 0.17;
  for (let index = 0; index < waveform.length - 1; index += 3) {
    const phase = t * 0.4 + index * 0.08;
    const x = Math.sin(phase + waveform[index] * Math.PI);
    const y = Math.sin(phase * ratio + waveform[Math.min(index + 1, waveform.length - 1)] * Math.PI);
    points.push({ x: roundTo((x + 1) / 2), y: roundTo((y + 1) / 2) });
  }
  return points.slice(0, 48);
}

function buildChallenge(seedInt, packets) {
  const rng = new SeededRng(seedInt ^ 0xcaf1n);
  const secret = rng.choice(CHALLENGE_WORDS);
  const markerIndex = Number(seedInt % BigInt(packets.length));
  const marker = packets[markerIndex];
  return {
    hint: `Look for the hidden word in a packet marked ${marker.glyph}.`,
    secretWord: secret,
    markerPacket: marker.id,
  };
}

function buildConstellation(packets, links) {
  const byId = new Map(packets.map((packet) => [packet.id, packet]));
  const stars = packets.slice(0, 12).map((packet) => ({
    id: packet.id,
    x: packet.x,
    y: packet.y,
    strength: packet.strength,
    label: packet.label,
  }));
  const edges = [];
  for (const link of links.slice(0, 24)) {
    if (byId.has(link.from) && byId.has(link.to)) {
      edges.push({ from: link.from, to: link.to, gain: link.gain });
    }
  }
  return { stars, edges };
}

function buildTimeline(seedInt, t, stability, mode) {
  const rng = new SeededRng(seedInt ^ BigInt(Math.trunc(t * 1000)));
  const points = [];
  for (let index = 0; index < 8; index += 1) {
    const stamp = roundTo(Math.max(0.0, t - (7 - index) * 0.42), 2);
    points.push({
      t: stamp,
      coherence: roundTo(clamp(stability + rng.uniform(-0.12, 0.12), 0, 1)),
      mode,
    });
  }
  return points;
}

function decodedSentence(seed, rng, phase, stability, mode) {
  if (mode === "numbers") {
    const groups = rng.sample(NUMBER_GROUPS, 5).join(" ");
    return `Numbers: ${groups} — repeat, then wait for the green sweep.`;
  }
  if (mode === "morse") {
    const fragment = rng.choice(MORSE_FRAGMENTS);
    return `Morse: ${fragment} — keying at ${rng.randint(12, 22)} WPM beneath the carrier.`;
  }
  if (mode === "hex") {
    const dump = rng.sample(HEX_FRAGMENTS, 6).join(" ");
    return `Hex dump: ${dump} — checksum unstable at ${Math.trunc(stability * 100)}%.`;
  }
  if (mode === "sstv") {
    return `SSTV frame: ${rng.randint(120, 320)} lines at ${rng.randint(8, 16)}s — ghost image forming at ${Math.trunc(stability * 100)}% lock.`;
  }
  if (mode === "fax") {
    return `Fax: ${rng.choice(FAX_FRAGMENTS)} rolling at ${rng.randint(60, 180)} lpm — ${Math.trunc(stability * 100)}% contrast.`;
  }
  if (mode === "beacon") {
    return `Beacon: ${rng.choice(BEACON_IDS)} ${rng.choice(CALLSIGN_PREFIXES)} every ${rng.randint(4, 12)}s — skip lock ${Math.trunc(stability * 100)}%.`;
  }
  const objectName = rng.choice(SIGNAL_OBJECTS);
  const verb = rng.choice(SIGNAL_VERBS);
  let condition;
  if (stability < 0.35) condition = "through a lovely amount of static";
  else if (phase > 0.6) condition = "while the carrier turns bright";
  else condition = "beneath the slow green sweep";
  if ([...seed.trim()].length % 2 === 0) condition = "between two impossible stations";
  return `Decoded: ${verb} ${objectName} ${condition}.`;
}

function buildIonosphere(seedInt, frequency, noise, t, stability) {
  const rng = new SeededRng(seedInt ^ 0x10f0n);
  const layers = ["D", "E", "F1", "F2"];
  const layer = layers[Number(seedInt % 4n)];
  const muf = roundTo(frequency * (1.15 + rng.random() * 0.4), 2);
  const skipKm = roundTo(400 + frequency * 80 + rng.uniform(-80, 120), 1);
  const fade = roundTo(clamp(noise * 0.55 + (1.0 - stability) * 0.4 + 0.05 * Math.sin(t * 0.31), 0, 1));
  return { layer, muf, skipKm, fade };
}

function rstFrom(stability, noise, mode) {
  const readability = 1 + Math.trunc(clamp(stability, 0, 0.999) * 5);
  const strength = 1 + Math.trunc(clamp(1.0 - noise, 0, 0.999) * 9);
  const tone = mode === "morse" || mode === "beacon" ? 9 : null;
  const code = tone != null ? `${readability}${strength}${tone}` : `${readability}${strength}`;
  return { readability, strength, tone, code };
}

function sMeter(snr) {
  const units = Math.trunc(clamp((snr + 6.0) / 4.2, 0, 9));
  return `S${units}`;
}

function bandName(frequency) {
  if (frequency < 3.0) return "longwave";
  if (frequency < 7.0) return "mediumwave";
  if (frequency < 12.0) return "40m";
  if (frequency < 16.0) return "20m";
  return "15m";
}

function locatorFrom(seedInt) {
  const a = LOCATOR_LETTERS[Number(seedInt % 18n)];
  const b = LOCATOR_LETTERS[Number((seedInt / 18n) % 18n)];
  const c = String(Number((seedInt / 324n) % 10n));
  const d = String(Number((seedInt / 3240n) % 10n));
  return `${a}${b}${c}${d}`;
}

function maxBy(items, fn) {
  let best = items[0];
  let bestValue = fn(best);
  for (let i = 1; i < items.length; i += 1) {
    const value = fn(items[i]);
    if (value > bestValue) {
      best = items[i];
      bestValue = value;
    }
  }
  return best;
}

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

function roundTo(value, digits = 4) {
  if (!Number.isFinite(value)) return value;
  const sign = value >= 0 ? 1 : -1;
  const factor = 10 ** digits;
  const scaled = Math.abs(value) * factor;
  return (sign * Math.floor(scaled + 0.5)) / factor;
}

function b64urlEncode(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  bytes.forEach((byte) => {
    bin += String.fromCharCode(byte);
  });
  return btoa(bin).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/g, "");
}

function b64urlDecode(text) {
  const b64 = text.replaceAll("-", "+").replaceAll("_", "/");
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

const SHA256_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  const hash = sha256Bytes(bytes);
  let hex = "";
  for (const byte of hash) hex += byte.toString(16).padStart(2, "0");
  return hex;
}

function sha256Bytes(message) {
  const extra = (64 - ((message.length + 9) % 64)) % 64;
  const length = message.length + 1 + extra + 8;
  const packed = new Uint8Array(length);
  packed.set(message);
  packed[message.length] = 0x80;
  const bitLen = message.length * 8;
  const view = new DataView(packed.buffer);
  view.setUint32(length - 4, bitLen >>> 0);
  // high 32 bits of length stay 0 for messages under 512MB

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;
  const w = new Uint32Array(64);

  for (let offset = 0; offset < length; offset += 64) {
    for (let i = 0; i < 16; i += 1) w[i] = view.getUint32(offset + i * 4);
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;
    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0);
  outView.setUint32(4, h1);
  outView.setUint32(8, h2);
  outView.setUint32(12, h3);
  outView.setUint32(16, h4);
  outView.setUint32(20, h5);
  outView.setUint32(24, h6);
  outView.setUint32(28, h7);
  return out;
}

function rotr(value, bits) {
  return ((value >>> bits) | (value << (32 - bits))) >>> 0;
}

export { sha256Hex as _sha256Hex, roundTo as _roundTo, clamp as _clamp };

// Only the spectral bins are needed for the pre-roll of the waterfall.
export function spectrumAt(station, t) {
  const { frequency, noise, modulation, mix_seed, mix_amount } = station;
  const primary = buildSpectrum(seedToInt(station.seed), frequency, noise, t, modulation);
  if (!mix_seed || mix_amount <= 0.01) return primary;
  const secondary = buildSpectrum(
    seedToInt(mix_seed), Math.min(19.9, frequency * (1 + mix_amount * 0.08)),
    Math.min(1, noise + mix_amount * 0.18), t, modulation,
  );
  return primary.map(({ hz, amp }, i) => ({
    hz, amp: roundTo(amp * (1 - mix_amount) + secondary[i].amp * mix_amount),
  }));
}
