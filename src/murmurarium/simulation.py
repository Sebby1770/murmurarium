"""Deterministic signal lab simulation. Mirrored by web/engine.js."""

from __future__ import annotations

from base64 import urlsafe_b64decode, urlsafe_b64encode
from dataclasses import asdict, dataclass
from datetime import date, datetime, timezone
import hashlib
import json
import math
from typing import Any

from .rng import SeededRng

VERSION = "1.0.0"

CALLSIGN_PREFIXES = ("VX", "MOTH", "LIMN", "NULL", "ORR", "KITE", "ECHO", "RIFT")
SIGNAL_VERBS = ("fold", "tune", "borrow", "mirror", "swallow", "polish", "misplace")
SIGNAL_OBJECTS = (
    "the basement moon",
    "a wet antenna",
    "three minutes of thunder",
    "the spare north",
    "a pocket eclipse",
    "the glass alphabet",
    "yesterday's dial tone",
)
GLYPHS = ("<>", "/\\", "()", "~~", "**", "[]", "oo", "!!", "@@", "+-")

PALETTES = (
    ("ion orchard", "#060707", "#7cffc4", "#ffcf5a", "#ff4f9a", "#5bc0ff"),
    ("blackbox candy", "#08060a", "#f8f3d6", "#9cff3b", "#ff7043", "#9a7cff"),
    ("midnight pager", "#05070c", "#7de2d1", "#f3b43f", "#e84a5f", "#eef5db"),
    ("oxide aurora", "#0a0706", "#8fffd2", "#d8ff63", "#ff6b35", "#66a6ff"),
    ("velvet numbers", "#07050a", "#c8f7ff", "#ffd166", "#ef476f", "#7b9cff"),
    ("copper static", "#0b0805", "#9ef0c9", "#f4a261", "#e63946", "#8ecae6"),
    ("fog lantern", "#06080c", "#b8f0ff", "#ffc857", "#ff5d8f", "#7aa2ff"),
    ("salt marsh", "#050907", "#9dffd0", "#e7c15a", "#ff6b6b", "#6ec6ff"),
)

TRANSMISSION_MODES = ("voice", "numbers", "morse", "hex", "sstv", "fax", "beacon")
MODULATION_MODES = ("am", "fm", "noise-burst")
DEFAULT_SEED = "numbers station for houseplants"
MAX_SEED_LENGTH = 256
MORSE_FRAGMENTS = ("... ---", ".-.. .. -- -. /", "-. --- .-. - ....", "... - .- - .. --- -.")
NUMBER_GROUPS = ("17", "42", "88", "103", "204", "319", "507", "614", "821", "903")
HEX_FRAGMENTS = ("a4f2", "0d9c", "7b1e", "c0ff", "feed", "b33f", "dead", "cafe")
FAX_FRAGMENTS = ("weather chart", "thermal roll", "isobar wash", "coastline ghost")
BEACON_IDS = ("QRPP", "IDENT", "DE", "HB", "SK")
CHALLENGE_WORDS = (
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
)
EVENT_SEEDS = (
    "solstice numbers relay",
    "equinox static choir",
    "aurora pager cadence",
    "meteor shower morse",
    "harvest fax drift",
    "polar beacon hymn",
)
HUNT_POOL = (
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
)
LOCATOR_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWX"


@dataclass(frozen=True)
class Packet:
    """A small decoded burst from the imaginary signal."""

    id: str
    glyph: str
    label: str
    phrase: str
    band: str
    x: float
    y: float
    strength: float
    drift: float
    phase: float
    tone: int
    width: float


def utc_today() -> date:
    return datetime.now(timezone.utc).date()


def event_seed(for_day: date | None = None) -> str:
    """Return a deterministic rare station phrase for the given UTC day."""

    day = for_day or utc_today()
    digest = hashlib.sha256(day.isoformat().encode("utf-8")).hexdigest()
    index = int(digest[:8], 16) % len(EVENT_SEEDS)
    return EVENT_SEEDS[index]


def daily_hunt(for_day: date | None = None) -> dict[str, Any]:
    """Five nightly hunt targets derived from the UTC date."""

    day = for_day or utc_today()
    rng = SeededRng(seed_to_int(f"hunt|{day.isoformat()}"))
    seeds = rng.sample(HUNT_POOL, 5)
    targets = []
    for index, seed in enumerate(seeds):
        words = seed.split()
        hint = f"{len(words)} words · starts {words[0][0].upper()} · ends {words[-1][-1]}"
        targets.append(
            {
                "id": f"H{index + 1}",
                "seed": seed,
                "hint": hint,
                "frequency": _round(1.8 + rng.random() * 16.8, 2),
                "mode": rng.choice(TRANSMISSION_MODES),
                "modulation": rng.choice(MODULATION_MODES),
            }
        )
    return {"date": day.isoformat(), "targets": targets}


def list_presets() -> list[dict[str, str | float | int]]:
    return [
        {
            "name": "Garden",
            "seed": "numbers station for houseplants",
            "frequency": 7.13,
            "noise": 0.32,
            "packets": 18,
            "mode": "voice",
            "modulation": "am",
        },
        {
            "name": "Midnight",
            "seed": "midnight kettle on channel nine",
            "frequency": 11.41,
            "noise": 0.18,
            "packets": 24,
            "mode": "morse",
            "modulation": "fm",
        },
        {
            "name": "Weather",
            "seed": "secret weather from the laundromat",
            "frequency": 4.72,
            "noise": 0.61,
            "packets": 30,
            "mode": "numbers",
            "modulation": "noise-burst",
        },
        {
            "name": "Cipher",
            "seed": "lost pager under the pier",
            "frequency": 14.2,
            "noise": 0.44,
            "packets": 22,
            "mode": "hex",
            "modulation": "am",
        },
        {
            "name": "Fax",
            "seed": "fog lantern on channel four",
            "frequency": 8.05,
            "noise": 0.29,
            "packets": 16,
            "mode": "fax",
            "modulation": "fm",
        },
        {
            "name": "Beacon",
            "seed": "polar beacon hymn",
            "frequency": 14.08,
            "noise": 0.12,
            "packets": 10,
            "mode": "beacon",
            "modulation": "am",
        },
        {
            "name": "Event",
            "seed": event_seed(),
            "frequency": 9.8,
            "noise": 0.27,
            "packets": 20,
            "mode": "sstv",
            "modulation": "am",
        },
    ]


def normalize_seed(seed: str | None) -> str:
    """Clamp empty, overlong, and whitespace-only seeds to a stable phrase."""

    text = (seed or "").strip()
    if not text:
        return DEFAULT_SEED
    if len(text) > MAX_SEED_LENGTH:
        return text[:MAX_SEED_LENGTH]
    return text


def seed_to_int(seed: str) -> int:
    """Convert text to a stable integer seed."""

    normalized = normalize_seed(seed).lower().encode("utf-8")
    digest = hashlib.sha256(normalized).hexdigest()
    return int(digest[:16], 16)


def encode_relay(
    *,
    seed: str,
    frequency: float,
    noise: float,
    packets: int,
    mode: str,
    mix_seed: str = "",
    mix_amount: float = 0.0,
    modulation: str = "am",
) -> str:
    mix_clean = normalize_seed(mix_seed) if (mix_seed or "").strip() else ""
    payload = json.dumps(
        [
            "1",
            normalize_seed(seed),
            f"{_round(float(frequency), 3):.3f}",
            f"{_round(float(noise), 3):.3f}",
            str(int(packets)),
            _normalize_mode(mode),
            _normalize_modulation(modulation),
            mix_clean,
            f"{_round(float(mix_amount), 3):.3f}",
        ],
        separators=(",", ":"),
        ensure_ascii=False,
    ).encode("utf-8")
    return urlsafe_b64encode(payload).decode("ascii").rstrip("=")


def decode_relay(code: str) -> dict[str, str | float | int]:
    if not isinstance(code, str) or not code.strip():
        raise ValueError("Expected a relay code")
    padded = code.strip() + "=" * (-len(code.strip()) % 4)
    raw = json.loads(urlsafe_b64decode(padded.encode("ascii")).decode("utf-8"))
    if isinstance(raw, list):
        if len(raw) < 6 or raw[0] != "1":
            raise ValueError("Unsupported relay")
        keys = ("seed", "frequency", "noise", "packets", "mode", "modulation", "mix_seed", "mix_amount")
        raw = dict(zip(keys, raw[1:]))
    if not isinstance(raw, dict) or not isinstance(raw.get("seed"), str):
        raise ValueError("Invalid relay")
    mix_raw = raw.get("mix_seed", "")
    if not isinstance(mix_raw, str):
        raise ValueError("Invalid mix station")
    try:
        frequency = float(raw.get("frequency", 7.13))
        noise = float(raw.get("noise", 0.32))
        packets = float(raw.get("packets", 18))
        mix_amount = float(raw.get("mix_amount", 0))
    except (ValueError, TypeError, OverflowError) as exc:
        raise ValueError("Invalid relay settings") from exc
    if not all(map(math.isfinite, (frequency, noise, packets, mix_amount))) or not packets.is_integer():
        raise ValueError("Invalid relay settings")
    return {
        "seed": normalize_seed(raw["seed"]),
        "frequency": frequency,
        "noise": noise,
        "packets": int(packets),
        "mode": _normalize_mode(str(raw.get("mode", "voice"))),
        "modulation": _normalize_modulation(str(raw.get("modulation", "am"))),
        "mix_seed": normalize_seed(mix_raw) if mix_raw.strip() else "",
        "mix_amount": mix_amount,
    }


def compare_dna(left_hash: str, right_hash: str) -> dict[str, int | float | str]:
    left = (left_hash or "").strip().lower()
    right = (right_hash or "").strip().lower()
    overlap = sum(1 for a, b in zip(left, right) if a == b)
    length = max(len(left), len(right), 1)
    score = _clamp(overlap / length, 0.0, 1.0)
    return {
        "left": left,
        "right": right,
        "overlap": overlap,
        "score": _round(score),
    }


def build_transmission(
    seed: str = DEFAULT_SEED,
    frequency: float = 7.13,
    noise: float = 0.32,
    packets: int = 18,
    t: float = 0.0,
    mode: str = "voice",
    mix_seed: str = "",
    mix_amount: float = 0.0,
    modulation: str = "am",
) -> dict[str, Any]:
    """Build a deterministic radio-console state suitable for JSON output."""

    seed = normalize_seed(seed)
    mix_seed_clean = normalize_seed(mix_seed) if (mix_seed or "").strip() else ""
    modulation = _normalize_modulation(modulation)

    primary = _build_transmission_core(
        seed=seed,
        frequency=frequency,
        noise=noise,
        packets=packets,
        t=t,
        mode=mode,
        modulation=modulation,
    )
    mix_amount = _clamp(float(mix_amount), 0.0, 1.0)
    if mix_amount <= 0.01 or not mix_seed_clean:
        return primary

    secondary = _build_transmission_core(
        seed=mix_seed_clean,
        frequency=frequency * (1.0 + mix_amount * 0.08),
        noise=min(1.0, noise + mix_amount * 0.18),
        packets=packets,
        t=t,
        mode=mode,
        modulation=modulation,
    )
    return _blend_transmissions(primary, secondary, mix_amount, mix_seed_clean)


def _build_transmission_core(
    seed: str,
    frequency: float,
    noise: float,
    packets: int,
    t: float,
    mode: str,
    modulation: str = "am",
) -> dict[str, Any]:
    packets = int(_clamp(packets, 6, 40))
    frequency = _clamp(float(frequency), 1.0, 19.9)
    noise = _clamp(float(noise), 0.0, 1.0)
    t = float(t)
    mode = _normalize_mode(mode)
    modulation = _normalize_modulation(modulation)
    seed = normalize_seed(seed)

    seed_int = seed_to_int(seed)
    rng = SeededRng(seed_int)
    palette = PALETTES[seed_int % len(PALETTES)]
    callsign = _callsign(rng, seed_int)
    phase = (math.sin(t * 0.7 + frequency) + 1.0) / 2.0
    stability = _clamp(1.0 - noise * 0.74 + phase * 0.18, 0.05, 1.0)
    carrier = frequency * (1.0 + math.sin(t * 0.17) * 0.006)

    packet_items = [
        _build_packet(seed_int, index, packets, frequency, noise, t, mode)
        for index in range(packets)
    ]
    waveform = _build_waveform(seed_int, frequency, noise, t, modulation)
    spectrum = _build_spectrum(seed_int, frequency, noise, t, modulation)
    links = _build_links(packet_items)
    analysis = _build_analysis(packet_items, spectrum, links, stability)
    challenge = _build_challenge(seed_int, packet_items)
    constellation = _build_constellation(packet_items, links)
    dna = _build_station_dna(seed, mode, seed_int, modulation)
    dream = _build_dream(rng, packet_items, stability, mode)
    lissajous = _build_lissajous(waveform, frequency, t)
    rst = _rst(stability, noise, mode)
    band = _band_name(frequency)
    ionosphere = _build_ionosphere(seed_int, frequency, noise, t, stability)
    snr = _round(_clamp(stability * 28.0 - noise * 12.0 + 4.0, -6.0, 36.0), 1)
    vu_level = _round(_clamp(stability * 0.6 + average_from_waveform(waveform) * 0.4, 0.0, 1.0))
    s_meter = _s_meter(snr)

    return {
        "version": VERSION,
        "seed": seed,
        "mode": mode,
        "modulation": modulation,
        "frequency": _round(frequency, 3),
        "noise": _round(noise, 3),
        "band": band,
        "packets": [asdict(packet) for packet in packet_items],
        "links": links,
        "waveform": waveform,
        "spectrum": spectrum,
        "analysis": analysis,
        "challenge": challenge,
        "constellation": constellation,
        "dna": dna,
        "dream": dream,
        "lissajous": lissajous,
        "timeline": _build_timeline(seed_int, t, stability, mode),
        "vu": vu_level,
        "rst": rst,
        "snr": snr,
        "sMeter": s_meter,
        "ionosphere": ionosphere,
        "qsl": {
            "callsign": callsign,
            "rst": rst["code"],
            "band": band,
            "frequency": _round(frequency, 3),
            "mode": mode,
            "modulation": modulation,
            "locator": _locator(seed_int),
            "snr": snr,
            "dna": dna["hash"],
            "seed": seed,
        },
        "signal": {
            "callsign": callsign,
            "decoded": _decoded_sentence(seed, rng, phase, stability, mode),
            "phase": _round(phase, 4),
            "stability": _round(stability, 4),
            "carrier": _round(carrier, 4),
            "palette": {
                "name": palette[0],
                "background": palette[1],
                "trace": palette[2],
                "amber": palette[3],
                "hot": palette[4],
                "cool": palette[5],
            },
        },
    }


def _blend_transmissions(
    primary: dict[str, Any],
    secondary: dict[str, Any],
    mix_amount: float,
    mix_seed: str,
) -> dict[str, Any]:
    blend = _clamp(mix_amount, 0.0, 1.0)
    inverse = 1.0 - blend
    waveform = [
        _round(primary["waveform"][index] * inverse + secondary["waveform"][index] * blend)
        for index in range(len(primary["waveform"]))
    ]
    spectrum = [
        {
            "hz": primary["spectrum"][index]["hz"],
            "amp": _round(
                primary["spectrum"][index]["amp"] * inverse
                + secondary["spectrum"][index]["amp"] * blend
            ),
        }
        for index in range(len(primary["spectrum"]))
    ]
    merged_packets = primary["packets"][: max(6, int(len(primary["packets"]) * inverse))]
    secondary_packets = secondary["packets"][: max(4, int(len(secondary["packets"]) * blend))]
    for index, packet in enumerate(secondary_packets):
        merged = dict(packet)
        merged["id"] = f"m{index:02d}"
        merged["strength"] = _round(packet["strength"] * blend)
        merged_packets.append(merged)

    stability = _clamp(
        primary["signal"]["stability"] * inverse + secondary["signal"]["stability"] * blend,
        0.05,
        1.0,
    )
    packet_items = [Packet(**packet) for packet in merged_packets]
    links = _build_links(packet_items)
    analysis = _build_analysis(packet_items, spectrum, links, stability)
    analysis["mixAmount"] = _round(blend)
    analysis["mixSeed"] = mix_seed.strip()

    blended = dict(primary)
    blended["waveform"] = waveform
    blended["spectrum"] = spectrum
    blended["packets"] = merged_packets
    blended["links"] = links
    blended["analysis"] = analysis
    blended["challenge"] = _build_challenge(seed_to_int(primary["seed"]), packet_items)
    blended["constellation"] = _build_constellation(packet_items, links)
    blended["vu"] = _round(_clamp(stability * 0.65 + average_from_waveform(waveform) * 0.35, 0.0, 1.0))
    blended["mix"] = {"seed": mix_seed.strip(), "amount": _round(blend)}
    blended["modulation"] = primary.get("modulation", "am")
    blended["signal"] = dict(primary["signal"])
    blended["signal"]["decoded"] = (
        f"Mixed ({int(blend * 100)}%): {secondary['signal']['decoded']} "
        f"interfering with {primary['signal']['decoded']}"
    )
    blended["signal"]["stability"] = _round(stability)
    blended["dna"] = _blend_dna(primary["dna"], secondary["dna"], blend)
    blended["dream"] = _build_dream(
        SeededRng(seed_to_int(mix_seed) ^ int(blend * 1000)),
        packet_items,
        stability,
        primary["mode"],
    )
    blended["lissajous"] = _build_lissajous(waveform, primary["frequency"], 0.0)
    blended["snr"] = _round(primary["snr"] * inverse + secondary["snr"] * blend, 1)
    blended["sMeter"] = _s_meter(blended["snr"])
    blended["rst"] = _rst(stability, primary["noise"], primary["mode"])
    blended["qsl"] = dict(primary["qsl"])
    blended["qsl"]["rst"] = blended["rst"]["code"]
    blended["qsl"]["snr"] = blended["snr"]
    return blended


def average_from_waveform(waveform: list[float]) -> float:
    if not waveform:
        return 0.0
    return sum(abs(sample) for sample in waveform) / len(waveform)


def _build_packet(
    seed_int: int,
    index: int,
    count: int,
    frequency: float,
    noise: float,
    t: float,
    mode: str,
) -> Packet:
    local = SeededRng(seed_int + index * 65_537)
    ring = 0.18 + (index % 5) * 0.075 + local.random() * 0.045
    angle = (index / count) * math.tau + frequency * 0.08 + local.uniform(-0.4, 0.4)
    jitter = noise * 0.045 * math.sin(t * local.uniform(0.5, 1.7) + index)
    x = 0.5 + math.cos(angle + t * 0.05) * (ring + jitter)
    y = 0.5 + math.sin(angle * 1.31 - t * 0.04) * (ring * 0.78 + jitter)
    strength = _clamp(local.uniform(0.38, 0.95) * (1.0 - noise * 0.36), 0.08, 1.0)
    tone = 38 + int((frequency * 3 + index * 5 + local.randrange(18)) % 34)
    label = f"{local.choice(CALLSIGN_PREFIXES)}-{index + local.randrange(11, 98):02d}"
    phrase = _packet_phrase(local, mode, index)
    band = _packet_band(local, mode)
    return Packet(
        id=f"p{index:02d}",
        glyph=local.choice(GLYPHS),
        label=label,
        phrase=phrase,
        band=band,
        x=_round(_clamp(x, 0.06, 0.94)),
        y=_round(_clamp(y, 0.08, 0.92)),
        strength=_round(strength),
        drift=_round(local.uniform(-1.0, 1.0)),
        phase=_round((angle % math.tau) / math.tau),
        tone=tone,
        width=_round(local.uniform(0.006, 0.032)),
    )


def _build_waveform(
    seed_int: int,
    frequency: float,
    noise: float,
    t: float,
    modulation: str = "am",
) -> list[float]:
    """Synthesize a deterministic waveform shaped by the active modulation mode."""

    rng = SeededRng(seed_int ^ 0x5151_474E)
    samples: list[float] = []
    modulation = _normalize_modulation(modulation)
    for index in range(160):
        x = index / 159
        carrier = math.sin((x * frequency * 2.8 + t * 0.32) * math.tau)
        sub = math.sin((x * (frequency * 0.71 + 1.7) - t * 0.09) * math.tau)
        pulse = math.sin((x * 3.0 + t * 0.2 + rng.random() * 0.01) * math.tau)
        static = (rng.random() - 0.5) * noise * 0.72

        if modulation == "fm":
            modulator = math.sin((x * 1.4 + t * 0.55) * math.tau)
            fm_phase = (x * frequency * 2.8 + t * 0.32 + modulator * 0.55 * (1.0 + noise)) * math.tau
            sample = math.sin(fm_phase) * 0.58 + sub * 0.18 + static * 0.65
        elif modulation == "noise-burst":
            burst_gate = 1.0 if (math.sin((x * 11.0 + t * 2.1 + seed_int % 7) * math.tau) > 0.72) else 0.12
            burst = (rng.random() - 0.5) * (0.55 + noise * 0.9) * burst_gate
            sample = carrier * 0.18 + pulse * 0.12 * burst_gate + burst + static * 0.4
        else:
            envelope = 0.55 + 0.45 * math.sin((x * 2.2 + t * 0.4) * math.tau)
            sample = (carrier * envelope * 0.52 + sub * 0.22 + pulse * 0.16 + static) * 0.9

        samples.append(_round(_clamp(sample * 0.88, -1.0, 1.0)))
    return samples


def _build_spectrum(
    seed_int: int,
    frequency: float,
    noise: float,
    t: float,
    modulation: str = "am",
) -> list[dict[str, float]]:
    rng = SeededRng(seed_int ^ 0xBEEF)
    bins: list[dict[str, float]] = []
    modulation = _normalize_modulation(modulation)
    for index in range(36):
        hz = 1.0 + index * 0.54
        distance = abs(hz - frequency)
        peak = math.exp(-(distance**2) / 2.2)
        harmonic = 0.34 * math.exp(-((hz - frequency * 0.5) ** 2) / 1.1)
        shimmer = 0.11 * math.sin(index * 0.73 + t * 1.3)
        static = rng.random() * noise * 0.42

        if modulation == "fm":
            sideband = 0.22 * math.exp(-((hz - frequency * 1.35) ** 2) / 1.6)
            sideband += 0.16 * math.exp(-((hz - frequency * 0.72) ** 2) / 1.4)
            amp = _clamp(0.04 + peak * 0.85 + harmonic * 0.7 + sideband + shimmer + static, 0.0, 1.0)
        elif modulation == "noise-burst":
            floor = 0.08 + noise * 0.28 + rng.random() * 0.12
            spike = peak * (1.15 + 0.35 * math.sin(index * 1.7 + t * 2.4))
            amp = _clamp(floor + spike * 0.7 + harmonic * 0.25 + static, 0.0, 1.0)
        else:
            amp = _clamp(0.04 + peak + harmonic + shimmer + static, 0.0, 1.0)

        bins.append({"hz": _round(hz, 2), "amp": _round(amp)})
    return bins


def _build_links(packets: list[Packet]) -> list[dict[str, Any]]:
    links: list[dict[str, Any]] = []
    for left_index, left in enumerate(packets):
        for right in packets[left_index + 1 :]:
            distance = math.hypot(left.x - right.x, left.y - right.y)
            phase_gap = abs(left.phase - right.phase)
            if distance < 0.24 and phase_gap < 0.36:
                links.append(
                    {
                        "from": left.id,
                        "to": right.id,
                        "gain": _round((1.0 - distance / 0.24) * (1.0 - phase_gap * 0.7)),
                    }
                )
    return sorted(links, key=lambda link: link["gain"], reverse=True)[:80]


def _build_analysis(
    packets: list[Packet],
    spectrum: list[dict[str, float]],
    links: list[dict[str, Any]],
    stability: float,
) -> dict[str, Any]:
    strongest_packet = max(packets, key=lambda packet: packet.strength)
    dominant_bin = max(spectrum, key=lambda item: item["amp"])
    average_strength = sum(packet.strength for packet in packets) / len(packets)
    average_drift = sum(abs(packet.drift) for packet in packets) / len(packets)
    link_density = len(links) / max(1, len(packets))
    coherence = _clamp(stability * 0.72 + average_strength * 0.2 + min(link_density, 1.0) * 0.08, 0.0, 1.0)

    interference = _clamp(1.0 - coherence + average_drift * 0.35, 0.0, 1.0)
    band_plan = [
        {"hz": bin_item["hz"], "amp": bin_item["amp"]}
        for bin_item in sorted(spectrum, key=lambda item: item["amp"], reverse=True)[:5]
    ]

    return {
        "strongestPacket": {
            "id": strongest_packet.id,
            "label": strongest_packet.label,
            "strength": strongest_packet.strength,
            "tone": strongest_packet.tone,
        },
        "dominantFrequency": dominant_bin["hz"],
        "dominantAmplitude": dominant_bin["amp"],
        "averageStrength": _round(average_strength),
        "averageDrift": _round(average_drift),
        "linkCount": len(links),
        "linkDensity": _round(link_density),
        "coherence": _round(coherence),
        "interference": _round(interference),
        "bandPlan": band_plan,
        "signalGrade": _signal_grade(coherence, interference),
    }


def _signal_grade(coherence: float, interference: float) -> str:
    score = coherence * 0.7 + (1.0 - interference) * 0.3
    if score >= 0.82:
        return "A"
    if score >= 0.68:
        return "B"
    if score >= 0.5:
        return "C"
    return "D"


def _callsign(rng: SeededRng, seed_int: int) -> str:
    prefix = rng.choice(CALLSIGN_PREFIXES)
    digits = str(seed_int % 997).zfill(3)
    suffix = rng.choice(("A", "X", "Q", "N", "V"))
    return f"{prefix}-{digits}-{suffix}"


def _normalize_mode(mode: str) -> str:
    normalized = (mode or "voice").strip().lower()
    return normalized if normalized in TRANSMISSION_MODES else "voice"


def _normalize_modulation(modulation: str) -> str:
    normalized = (modulation or "am").strip().lower().replace("_", "-")
    return normalized if normalized in MODULATION_MODES else "am"


def _packet_phrase(local: SeededRng, mode: str, index: int) -> str:
    if mode == "numbers":
        group = " ".join(local.sample(NUMBER_GROUPS, k=3))
        return f"group {group}"
    if mode == "morse":
        return local.choice(MORSE_FRAGMENTS)
    if mode == "hex":
        return " ".join(local.sample(HEX_FRAGMENTS, k=4))
    if mode == "sstv":
        lines = ("scanline", "phosphor row", "image burst", "slowvision frame")
        return f"{local.choice(lines)} {index + local.randrange(1, 99):02d}"
    if mode == "fax":
        return f"{local.choice(FAX_FRAGMENTS)} {index + local.randrange(1, 24):02d}"
    if mode == "beacon":
        return f"{local.choice(BEACON_IDS)} {local.choice(CALLSIGN_PREFIXES)}"
    return f"{local.choice(SIGNAL_VERBS)} {local.choice(SIGNAL_OBJECTS)}"


def _packet_band(local: SeededRng, mode: str) -> str:
    bands = {
        "numbers": ("counted carrier", "group repeat", "cipher cadence", "station math"),
        "morse": ("dash weather", "dot lattice", "keyer drift", "relay echo"),
        "hex": ("dump stream", "nibble rain", "opcode haze", "checksum glow"),
        "sstv": ("slowscan drift", "phosphor wash", "image carrier", "frame bleed"),
        "fax": ("chart roll", "thermal sweep", "isobar rain", "paper fade"),
        "beacon": ("ident pulse", "skip beacon", "QRPP glow", "night marker"),
    }
    return local.choice(bands.get(mode, ("low velvet", "green carrier", "knife weather", "paper orbit")))


def _build_station_dna(
    seed: str,
    mode: str,
    seed_int: int,
    modulation: str = "am",
) -> dict[str, Any]:
    digest = hashlib.sha256(
        f"{seed}|{mode}|{modulation}|{seed_int}".encode("utf-8")
    ).hexdigest()
    codons = [digest[index : index + 4] for index in range(0, 24, 4)]
    bars = [int(codon[:2], 16) / 255 for codon in codons]
    return {
        "hash": digest[:16],
        "codons": codons,
        "bars": [_round(value) for value in bars],
        "resonance": _round(sum(bars) / len(bars)),
    }


def _blend_dna(
    primary: dict[str, Any],
    secondary: dict[str, Any],
    blend: float,
) -> dict[str, Any]:
    overlap = sum(
        1 for left, right in zip(primary["codons"], secondary["codons"]) if left == right
    )
    hybrid_score = _round(overlap / max(1, len(primary["codons"])) * (1.0 - blend * 0.35))
    return {
        "hash": primary["hash"],
        "codons": primary["codons"],
        "bars": primary["bars"],
        "resonance": _round(primary["resonance"] * (1.0 - blend) + secondary["resonance"] * blend),
        "hybrid": {
            "secondaryHash": secondary["hash"],
            "overlap": overlap,
            "score": hybrid_score,
        },
    }


def _build_dream(
    rng: SeededRng,
    packets: list[Packet],
    stability: float,
    mode: str,
) -> dict[str, str | float]:
    ranked = sorted(packets, key=lambda packet: packet.strength, reverse=True)[:3]
    fragments = [packet.phrase for packet in ranked] or ["static without a name"]
    mood = "lucid" if stability > 0.7 else "half-remembered" if stability > 0.4 else "dissolving"
    verbs = ("whispers", "repeats", "misremembers", "folds into", "borrows")
    opener = rng.choice(
        (
            "In the margin of the carrier,",
            "Between two impossible stations,",
            "While the green sweep turns,",
            "Under a pocket eclipse,",
        )
    )
    body = f"{fragments[0]}, then {rng.choice(verbs)} {fragments[1]}"
    if len(fragments) > 2:
        body += f", until {fragments[2]} arrives on {mode} cadence"
    return {
        "mood": mood,
        "text": f"{opener} {body}.",
        "coherence": _round(stability),
    }


def _build_lissajous(
    waveform: list[float],
    frequency: float,
    t: float,
) -> list[dict[str, float]]:
    points: list[dict[str, float]] = []
    ratio = 1.0 + (frequency % 3) * 0.17
    for index in range(0, len(waveform) - 1, 3):
        phase = t * 0.4 + index * 0.08
        x = math.sin(phase + waveform[index] * math.pi)
        y = math.sin(phase * ratio + waveform[min(index + 1, len(waveform) - 1)] * math.pi)
        points.append({"x": _round((x + 1) / 2), "y": _round((y + 1) / 2)})
    return points[:48]


def _build_challenge(seed_int: int, packets: list[Packet]) -> dict[str, Any]:
    rng = SeededRng(seed_int ^ 0xCAF1)
    secret = rng.choice(CHALLENGE_WORDS)
    marker_index = seed_int % len(packets)
    marker = packets[marker_index]
    return {
        "hint": f"Look for the hidden word in a packet marked {marker.glyph}.",
        "secretWord": secret,
        "markerPacket": marker.id,
    }


def _build_constellation(
    packets: list[Packet],
    links: list[dict[str, Any]],
) -> dict[str, list]:
    by_id = {packet.id: packet for packet in packets}
    stars: list[dict[str, float | str]] = []
    for packet in packets[:12]:
        stars.append(
            {
                "id": packet.id,
                "x": packet.x,
                "y": packet.y,
                "strength": packet.strength,
                "label": packet.label,
            }
        )
    edges: list[dict[str, str | float]] = []
    for link in links[:24]:
        if link["from"] in by_id and link["to"] in by_id:
            edges.append({"from": link["from"], "to": link["to"], "gain": link["gain"]})
    return {"stars": stars, "edges": edges}


def _build_timeline(seed_int: int, t: float, stability: float, mode: str) -> list[dict[str, float | str]]:
    rng = SeededRng(seed_int ^ int(t * 1000))
    points: list[dict[str, float | str]] = []
    for index in range(8):
        stamp = _round(max(0.0, t - (7 - index) * 0.42), 2)
        points.append(
            {
                "t": stamp,
                "coherence": _round(_clamp(stability + rng.uniform(-0.12, 0.12), 0.0, 1.0)),
                "mode": mode,
            }
        )
    return points


def _decoded_sentence(
    seed: str,
    rng: SeededRng,
    phase: float,
    stability: float,
    mode: str,
) -> str:
    if mode == "numbers":
        groups = " ".join(rng.sample(NUMBER_GROUPS, k=5))
        return f"Numbers: {groups} — repeat, then wait for the green sweep."
    if mode == "morse":
        fragment = rng.choice(MORSE_FRAGMENTS)
        return f"Morse: {fragment} — keying at {rng.randint(12, 22)} WPM beneath the carrier."
    if mode == "hex":
        dump = " ".join(rng.sample(HEX_FRAGMENTS, k=6))
        return f"Hex dump: {dump} — checksum unstable at {int(stability * 100)}%."
    if mode == "sstv":
        return (
            f"SSTV frame: {rng.randint(120, 320)} lines at {rng.randint(8, 16)}s — "
            f"ghost image forming at {int(stability * 100)}% lock."
        )
    if mode == "fax":
        return (
            f"Fax: {rng.choice(FAX_FRAGMENTS)} rolling at {rng.randint(60, 180)} lpm — "
            f"{int(stability * 100)}% contrast."
        )
    if mode == "beacon":
        return (
            f"Beacon: {rng.choice(BEACON_IDS)} {rng.choice(CALLSIGN_PREFIXES)} "
            f"every {rng.randint(4, 12)}s — skip lock {int(stability * 100)}%."
        )
    object_name = rng.choice(SIGNAL_OBJECTS)
    verb = rng.choice(SIGNAL_VERBS)
    if stability < 0.35:
        condition = "through a lovely amount of static"
    elif phase > 0.6:
        condition = "while the carrier turns bright"
    else:
        condition = "beneath the slow green sweep"
    if len(seed.strip()) % 2 == 0:
        condition = "between two impossible stations"
    return f"Decoded: {verb} {object_name} {condition}."


def _build_ionosphere(
    seed_int: int,
    frequency: float,
    noise: float,
    t: float,
    stability: float,
) -> dict[str, Any]:
    rng = SeededRng(seed_int ^ 0x10F0)
    layers = ("D", "E", "F1", "F2")
    layer = layers[int(seed_int % 4)]
    muf = _round(frequency * (1.15 + rng.random() * 0.4), 2)
    skip_km = _round(400 + frequency * 80 + rng.uniform(-80, 120), 1)
    fade = _round(_clamp(noise * 0.55 + (1.0 - stability) * 0.4 + 0.05 * math.sin(t * 0.31), 0.0, 1.0))
    return {"layer": layer, "muf": muf, "skipKm": skip_km, "fade": fade}


def _rst(stability: float, noise: float, mode: str) -> dict[str, Any]:
    readability = 1 + int(_clamp(stability, 0.0, 0.999) * 5)
    strength = 1 + int(_clamp(1.0 - noise, 0.0, 0.999) * 9)
    tone = 9 if mode in ("morse", "beacon") else None
    code = f"{readability}{strength}{tone}" if tone is not None else f"{readability}{strength}"
    return {"readability": readability, "strength": strength, "tone": tone, "code": code}


def _s_meter(snr: float) -> str:
    units = int(_clamp((snr + 6.0) / 4.2, 0, 9))
    return f"S{units}"


def _band_name(frequency: float) -> str:
    if frequency < 3.0:
        return "longwave"
    if frequency < 7.0:
        return "mediumwave"
    if frequency < 12.0:
        return "40m"
    if frequency < 16.0:
        return "20m"
    return "15m"


def _locator(seed_int: int) -> str:
    a = LOCATOR_LETTERS[int(seed_int % 18)]
    b = LOCATOR_LETTERS[int((seed_int // 18) % 18)]
    c = str(int((seed_int // 324) % 10))
    d = str(int((seed_int // 3240) % 10))
    return f"{a}{b}{c}{d}"


def _clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


def _round(value: float, digits: int = 4) -> float:
    """Half-up rounding so Python and JavaScript agree on display values."""

    if not math.isfinite(value):
        return value
    sign = 1.0 if value >= 0 else -1.0
    factor = 10**digits
    scaled = abs(value) * factor
    return sign * math.floor(scaled + 0.5) / factor
