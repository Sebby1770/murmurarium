"""Verify the Python receiver against browser WAV data, including every pixel."""

import io
from pathlib import Path
import shutil
import struct
import subprocess
from tempfile import TemporaryDirectory
import unittest
import wave
import zlib

from murmurarium.darkroom import develop, WIDTH, HEIGHT, _png, main

ROOT = Path(__file__).resolve().parents[1]


class DarkroomTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.path = Path(temp.name, "signal.wav")

    def test_invalid_recordings_leave_no_images(self):
        self.path.write_bytes(b"RIFF")
        with self.assertRaises(ValueError):
            develop(self.path)
        for channels, frames in [(1, 12), (2, 288 * 1152)]:
            with wave.open(str(self.path), "wb") as wav:
                wav.setparams((channels, 2, 24000, 0, "NONE", "not compressed"))
                wav.writeframes(bytes(2 * channels * frames))
            with self.assertRaises(ValueError):
                develop(self.path)

    def test_png_header_and_scanlines(self):
        px = bytes(i % 256 for i in range(WIDTH * HEIGHT))
        data = io.BytesIO(_png(px))
        self.assertEqual(data.read(8), b"\x89PNG\r\n\x1a\n")
        for name in (b"IHDR", b"IDAT", b"IEND"):
            length, tag = struct.unpack(">I4s", data.read(8))
            self.assertEqual(tag, name)
            chunk = data.read(length)
            self.assertEqual(zlib.crc32(tag + chunk), int.from_bytes(data.read(4), "big"))
            if tag == b"IHDR":
                self.assertEqual(struct.unpack(">IIBBBBB", chunk), (WIDTH, HEIGHT, 8, 0, 0, 0, 0))
            if tag == b"IDAT":
                self.assertEqual(zlib.decompress(chunk), b"".join(
                    b"\0" + px[i:i+WIDTH] for i in range(0, len(px), WIDTH)))

    @unittest.skipUnless(shutil.which("node"), "Node required for cross-language WAV test")
    def test_browser_recording_to_two_pngs(self):
        script = """
        import { expose } from "./web/darkroom-codec.js";
        import { writeFileSync } from "node:fs";
        const a = Uint8Array.from({length: 288*128}, (_,i) => i % 256);
        const b = Uint8Array.from({length: 288*128}, (_,i) => (i*17+31) % 256);
        writeFileSync(process.argv[1], Buffer.from(expose(a,b)));
        """
        subprocess.run(["node", "--input-type=module", "-e", script, str(self.path)], cwd=ROOT, check=True)
        target = self.path.parent / "recovered"
        main([str(self.path), str(target)])
        for name, scale, bias in [("sum", 1, 0), ("difference", 17, 31)]:
            pixels = bytes((i*scale+bias) % 256 for i in range(WIDTH*HEIGHT))
            self.assertEqual((target / (name + ".png")).read_bytes(), _png(pixels))
