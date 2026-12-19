"""Recover two grayscale pictures from the samples in a darkroom stereo WAV."""

from __future__ import annotations

import argparse
import cmath
from pathlib import Path
import struct
import wave
import zlib

WIDTH, HEIGHT = 288, 128
SIZE, GUARD = 1024, 128
STEP = SIZE + GUARD
ROOTS = tuple(cmath.exp(-1j * cmath.tau * i / SIZE) for i in range(SIZE // 2))
ORDER = tuple(int(f"{i:010b}"[::-1], 2) for i in range(SIZE))


def _spectrum(samples: list[int]) -> list[complex]:
    """Unscaled forward transform of the central 1,024 samples in a column."""
    bins = [complex(samples[i]) for i in ORDER]
    width = 2
    while width <= SIZE:
        half = width // 2
        weights = ROOTS[::SIZE // width]
        for base in range(0, SIZE, width):
            for j, weight in enumerate(weights, base):
                left, right = bins[j], bins[j + half] * weight
                bins[j], bins[j + half] = left + right, left - right
        width *= 2
    return bins


def develop(path: Path) -> tuple[bytes, bytes]:
    """Return row-major eight-bit sum and difference spectrograms."""
    planes = bytearray(WIDTH * HEIGHT), bytearray(WIDTH * HEIGHT)
    reference = 0.0
    try:
        with wave.open(str(path), "rb") as wav:
            if wav.getparams()[:4] != (2, 2, 24000, WIDTH * STEP):
                raise ValueError("Expected a 13.824 s stereo 16-bit PCM WAV at 24 kHz")
            for x in range(WIDTH):
                block = wav.readframes(STEP)
                if len(block) != STEP * 4:
                    raise ValueError("Recording ends before the final column")
                pairs = list(struct.iter_unpack("<hh", block[2 * GUARD:-2 * GUARD]))
                common = _spectrum([lft + rgt for lft, rgt in pairs])
                side = _spectrum([lft - rgt for lft, rgt in pairs])
                pilot = abs(common[4])
                if pilot < 0.05 * 65536 or (x and abs(pilot / reference - 1) > 0.03):
                    raise ValueError("Missing or unstable reference tone")
                if not x:
                    reference = pilot
                for image, bins in zip(planes, (common, side)):
                    for y in range(HEIGHT):
                        amplitude = abs(bins[10 + HEIGHT - 1 - y])
                        image[y * WIDTH + x] = min(255, int(255 * amplitude / reference + 0.5))
    except (EOFError, wave.Error) as exc:
        raise ValueError("Invalid PCM WAV") from exc
    return bytes(planes[0]), bytes(planes[1])


def _png(pixels: bytes) -> bytes:
    """Encode an eight-bit grayscale PNG using filter 0 for each row."""
    def chunk(name: bytes, contents: bytes) -> bytes:
        crc = zlib.crc32(name + contents)
        return struct.pack(">I", len(contents)) + name + contents + struct.pack(">I", crc)

    rows = b"".join(b"\0" + pixels[i:i + WIDTH] for i in range(0, len(pixels), WIDTH))
    header = struct.pack(">IIBBBBB", WIDTH, HEIGHT, 8, 0, 0, 0, 0)
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) +
            chunk(b"IDAT", zlib.compress(rows)) + chunk(b"IEND", b""))


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("wav", type=Path)
    parser.add_argument("output", type=Path, help="New directory for sum.png and difference.png")
    args = parser.parse_args(argv)
    try:
        images = develop(args.wav)
        args.output.mkdir()
        for name, pixels in zip(("sum.png", "difference.png"), images):
            path = args.output / name
            with path.open("xb") as file:
                file.write(_png(pixels))
            print(path)
    except (ValueError, OSError) as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()
