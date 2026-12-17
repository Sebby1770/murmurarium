"""The browser and CLI must be able to exchange ordinary WAV files."""

from contextlib import redirect_stderr, redirect_stdout
import io
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest
import wave

from murmurarium.postcard import pack_postcard, read_postcard, write_postcard
from murmurarium.server import main

ROOT = Path(__file__).resolve().parents[1]
STATION = {
    "seed": "Electric avenue 🌕", "frequency": 11.135, "noise": 0.18, "packets": 24,
    "mode": "numbers", "modulation": "noise-burst", "mix_seed": "夜", "mix_amount": 0.208,
}
MESSAGE = "Meet me at midnight. 📻"


class PostcardTests(unittest.TestCase):
    def setUp(self):
        session = tempfile.TemporaryDirectory()
        self.addCleanup(session.cleanup)
        self.path = Path(session.name) / "postcard.wav"

    def test_cli_writes_and_restores_a_normal_pcm_wav(self):
        with redirect_stdout(io.StringIO()):
            main(["--write-postcard", str(self.path), "--seed", "Silent water", "--message", MESSAGE])
        with wave.open(str(self.path)) as audio:
            self.assertEqual(audio.getparams()[:3], (1, 2, 24000))
        with redirect_stdout(io.StringIO()) as output:
            main(["--read-postcard", str(self.path)])
        payload = json.loads(output.getvalue())
        self.assertEqual(payload["station"]["seed"], "Silent water")
        self.assertEqual(payload["message"], MESSAGE)
        self.assertEqual(payload["repaired"], 0)

    def test_failure_does_not_overwrite_an_existing_file(self):
        self.path.write_bytes(b"existing")
        with self.assertRaises(FileExistsError):
            write_postcard(self.path, MESSAGE)
        self.assertEqual(self.path.read_bytes(), b"existing")
        with redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
            main(["--read-postcard", str(self.path)])

    def test_invalid_inputs_are_rejected(self):
        for message in ["", " ", "🌎" * 61]:
            with self.assertRaises(ValueError):
                pack_postcard(message)
        for kwargs in [dict(frequency=float("nan")), dict(packets=0), dict(mode="bad"), dict(noise=2)]:
            with self.assertRaises(ValueError):
                pack_postcard("test", **kwargs)

    @unittest.skipUnless(shutil.which("node"), "Node required for interoperability checks")
    def test_javascript_can_read_python_and_reply_through_interference(self):
        write_postcard(self.path, MESSAGE, **STATION)
        script = """
            import { readFileSync, writeFileSync } from "node:fs";
            import { encodeWav } from "./web/audio.js";
            import { pack, readWav, receive, transmit } from "./web/postcard-codec.js";
            const bytes = readFileSync(process.argv[1]);
            const result = receive(readWav(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)));
            console.log(JSON.stringify({station: result.station, message: result.note}));
            const reply = pack(result.station, result.note + " OK");
            writeFileSync(process.argv[2], Buffer.from(encodeWav(transmit(reply, {18: 1, 25: 8}, 0.1))));
        """
        reply = self.path.with_name("reply.wav")
        output = subprocess.check_output(
            ["node", "--input-type=module", "-e", script, str(self.path), str(reply)], cwd=ROOT, text=True,
        )
        self.assertEqual(json.loads(output), {"message": MESSAGE, "station": STATION})
        response = read_postcard(reply)
        self.assertEqual(response["message"], MESSAGE + " OK")
        self.assertEqual(response["station"], STATION)
        self.assertEqual(response["repaired"], 2)
