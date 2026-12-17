"""M1 audio postcards. The WAV contains only ordinary 24 kHz PCM samples."""

from __future__ import annotations

from array import array
import math
from pathlib import Path
import struct
import sys
from typing import Any
import wave
import zlib

from .simulation import DEFAULT_SEED, MODULATION_MODES, TRANSMISSION_MODES, normalize_seed


RATE = 24_000
COLUMN = RATE // 50
HEADER = struct.Struct(">2sHHHHHBBBH")
DATA_BITS = (2, 4, 5, 6, 8, 9, 10, 11)
MAX_BYTES = HEADER.size + 2 * 1024 + 240 + 4
OMEGA = [math.tau * (600 + k * 100) / RATE for k in range(26)]
COEFFS = [2 * math.cos(omega) for omega in OMEGA]
SWEEP = [
    math.sin(math.tau * i / RATE * (450 + 1475 * i / (4 * COLUMN)))
    * min(1, i / 72, (4 * COLUMN - i) / 72)
    for i in range(4 * COLUMN)
]


def _scaled(value: float, low: float, high: float) -> int:
    if not low <= value <= high:
        raise ValueError(f"Expected a value between {low} and {high}")
    return math.floor(value * 1000 + 0.5)


def pack_postcard(
    message: str, *, seed: str = DEFAULT_SEED, mix_seed: str = "",
    frequency: float = 7.13, noise: float = 0.32, packets: int = 18,
    mode: str = "voice", modulation: str = "am", mix_amount: float = 0,
) -> bytes:
    """Serialize one station and note using network byte order and a CRC-32."""
    note = message.encode("utf-8")
    if not message.strip() or len(note) > 240:
        raise ValueError("Message must contain 1–240 UTF-8 bytes")
    if not isinstance(packets, int) or not 6 <= packets <= 40:
        raise ValueError("Packet count must be 6–40")
    first = normalize_seed(seed).encode("utf-8")
    second = normalize_seed(mix_seed).encode("utf-8") if mix_seed.strip() else b""
    body = first + second + note
    header = HEADER.pack(
        b"M1", HEADER.size + len(body) + 4, len(first), len(second),
        _scaled(frequency, 1, 19.9), _scaled(noise, 0, 1), packets,
        TRANSMISSION_MODES.index(mode), MODULATION_MODES.index(modulation),
        _scaled(mix_amount, 0, 1),
    )
    return header + body + struct.pack(">I", zlib.crc32(header + body))


def _unpack(frame: bytes) -> dict[str, Any]:
    magic, length, a, b, frequency, noise, packets, mode, modulation, amount = HEADER.unpack_from(frame)
    if magic != b"M1" or length != len(frame) or zlib.crc32(frame[:-4]) != int.from_bytes(frame[-4:], "big"):
        raise ValueError("Postcard checksum failed")
    if mode >= len(TRANSMISSION_MODES) or modulation >= len(MODULATION_MODES):
        raise ValueError("Unknown station mode")
    start = HEADER.size
    station = {
        "seed": frame[start:start+a].decode("utf-8"),
        "mix_seed": frame[start+a:start+a+b].decode("utf-8"),
        "frequency": frequency / 1000, "noise": noise / 1000,
        "packets": packets, "mode": TRANSMISSION_MODES[mode],
        "modulation": MODULATION_MODES[modulation], "mix_amount": amount / 1000,
    }
    message = frame[start+a+b:-4].decode("utf-8")
    if pack_postcard(message, **station) != frame:
        raise ValueError("Invalid station settings")
    return {"station": station, "message": message, "crc32": frame[-4:].hex()}


def _protect(byte: int) -> int:
    word = parity = 0
    for i, pos in enumerate(DATA_BITS):
        if byte & (1 << i):
            word |= 1 << pos
            parity ^= pos + 1
    for p in (1, 2, 4, 8):
        if p & parity:
            word |= 1 << (p - 1)
    return word | ((word.bit_count() & 1) << 12)


def _recover(word: int) -> tuple[int, int]:
    syndrome = 0
    for bit in range(12):
        if word & (1 << bit):
            syndrome ^= bit + 1
    odd = word.bit_count() & 1
    if syndrome > 12 or (syndrome and not odd):
        raise ValueError("Damaged postcard. At least one byte could not be repaired")
    if odd:
        word ^= 1 << ((syndrome or 13) - 1)
    return sum(((word >> bit) & 1) << i for i, bit in enumerate(DATA_BITS)), odd


def write_postcard(path: Path, message: str, **settings: Any) -> None:
    """Write an M1 signal to a new file. Existing recordings are left intact."""
    frame = pack_postcard(message, **settings)
    tones = [
        [0.044 * math.sin(omega * i + 0.37 * k * k) * min(1, i / 20, (COLUMN - i) / 20)
         for i in range(COLUMN)]
        for k, omega in enumerate(OMEGA)
    ]
    samples = array("h", [0]) * (2 * COLUMN)
    samples.extend(round(32767 * 0.22 * sample) for sample in SWEEP)
    samples.extend([0] * COLUMN)
    # Repeated symbols can reuse a quantized PCM column.
    cache: dict[int, array] = {}
    for byte in frame:
        if byte not in cache:
            word = _protect(byte)
            selected = [tones[2 * k + ((word >> k) & 1)] for k in range(13)]
            cache[byte] = array("h", (round(32767 * sum(row)) for row in zip(*selected)))
        samples.extend(cache[byte])
    samples.extend([0] * (3 * COLUMN))
    if sys.byteorder != "little":
        samples.byteswap()
    with Path(path).open("xb") as file, wave.open(file, "wb") as output:
        output.setparams((1, 2, RATE, len(samples), "NONE", "not compressed"))
        output.writeframes(samples.tobytes())


def _locate(samples: array) -> int:
    # Coarse normalized correlation. An M1 frame may have up to 2 s of leading sound.
    limit = min(2 * RATE, len(samples) - len(SWEEP) - COLUMN)
    peak = offset = 0
    reference = list(enumerate(SWEEP))[::13]
    for start in range(limit + 1):
        cross = power = 0.0
        for j, ref in reference:
            value = samples[start + j]
            cross += ref * value
            power += value * value
        score = cross * cross / (power + 1e-12)
        if score > peak:
            peak, offset = score, start
        if score > 71:
            break
    if peak < 23:
        raise ValueError("No M1 sweep found")
    return offset + len(SWEEP) + COLUMN


def _word(column: array) -> int:
    # Goertzel filter bank, measuring both possible carriers for each bit.
    energy = []
    for coeff in COEFFS:
        a = b = 0.0
        for sample in column:
            a, b = sample + coeff * a - b, a
        energy.append(a * a + b * b - coeff * a * b)
    return sum((energy[k + 1] > energy[k]) << (k // 2) for k in range(0, 26, 2))


def read_postcard(path: Path) -> dict[str, Any]:
    """Recover an M1 postcard from a mono 16-bit PCM WAV, checking its CRC."""
    try:
        with wave.open(str(path), "rb") as source:
            if (source.getnchannels(), source.getsampwidth(), source.getframerate()) != (1, 2, RATE):
                raise ValueError("Expected a mono 16-bit 24 kHz WAV")
            if source.getnframes() > 60 * RATE:
                raise ValueError("Expected up to 60 seconds of audio")
            samples = array("h", source.readframes(source.getnframes()))
    except (EOFError, wave.Error) as error:
        raise ValueError("Invalid WAV file") from error
    if sys.byteorder != "little":
        samples.byteswap()
    offset = _locate(samples)
    frame = bytearray()
    count = 4
    repaired = 0
    while len(frame) < count:
        if offset + COLUMN > len(samples):
            raise ValueError("Incomplete audio postcard")
        byte, fixed = _recover(_word(samples[offset:offset+COLUMN]))
        frame.append(byte)
        repaired += fixed
        offset += COLUMN
        if len(frame) == 4:
            count = int.from_bytes(frame[2:4], "big")
            if frame[:2] != b"M1" or not HEADER.size + 6 <= count <= MAX_BYTES:
                raise ValueError("Cannot read M1 header")
    return {**_unpack(bytes(frame)), "repaired": repaired, "bytes": count}
