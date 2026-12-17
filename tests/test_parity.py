"""Python engine must match web/engine.js for the same inputs."""

from __future__ import annotations

import json
import shutil
import subprocess
import unittest
from pathlib import Path

from murmurarium.simulation import build_transmission, daily_hunt, encode_relay, seed_to_int

ROOT = Path(__file__).resolve().parents[1]


def js_json(args: list[str]) -> str:
    node = shutil.which("node")
    if not node:
        raise unittest.SkipTest("node is not available")
    return subprocess.check_output([node, str(ROOT / "tests" / "dump_js.mjs"), *args], text=True)


class EngineParityTests(unittest.TestCase):
    def test_seed_to_int_matches(self):
        seed = "glass antenna"
        js = js_json(["seed", seed]).strip()
        self.assertEqual(js, str(seed_to_int(seed)))

    def test_unicode_boundary_and_relay_bytes(self):
        seed = "夜" + "📡" * 280
        self.assertEqual(js_json(["seed", seed]), str(seed_to_int(seed)))
        values = dict(seed=seed, frequency=7.12, noise=0.4, packets=17, mode="voice",
                      mix_seed="Écho 📻", mix_amount=0.25)
        self.assertEqual(js_json(["relay", json.dumps(values)]), encode_relay(**values))

    def test_challenge_marker_survives_interference(self):
        values = dict(seed="alpha", mix_seed="beta", mix_amount=0.93, packets=40)
        py = build_transmission(**values)
        js = json.loads(js_json([json.dumps(values)]))
        self.assertEqual(py["challenge"], js["challenge"])
        for result in (py, js):
            self.assertIn(result["challenge"]["markerPacket"], {p["id"] for p in result["packets"]})

    def test_transmission_payload_matches(self):
        payload = {
            "seed": "glass antenna",
            "packets": 14,
            "t": 1.25,
            "frequency": 9.4,
            "noise": 0.3,
            "mode": "voice",
            "modulation": "am",
        }
        py = build_transmission(**payload)
        js = json.loads(js_json([json.dumps(payload)]))
        self.assertEqual(py, js)

    def test_mixed_and_unicode_match(self):
        cases = [
            dict(seed="alpha station", mix_seed="beta station", mix_amount=0.5, t=0.2),
            dict(seed="unicode 電波 📡", t=0.5, mode="morse"),
            dict(seed="polar beacon hymn", mode="beacon", modulation="am"),
        ]
        for payload in cases:
            with self.subTest(seed=payload["seed"], mode=payload.get("mode")):
                py = build_transmission(**payload)
                js_payload = {
                    **payload,
                    "mixSeed": payload.get("mix_seed", ""),
                    "mixAmount": payload.get("mix_amount", 0),
                }
                js = json.loads(js_json([json.dumps(js_payload)]))
                self.assertEqual(py["signal"]["callsign"], js["signal"]["callsign"])
                self.assertEqual(py["signal"]["decoded"], js["signal"]["decoded"])
                self.assertEqual(py["dna"]["hash"], js["dna"]["hash"])
                self.assertEqual(py["dream"]["text"], js["dream"]["text"])
                self.assertEqual([p["phrase"] for p in py["packets"]], [p["phrase"] for p in js["packets"]])

    def test_relay_and_hunt_match(self):
        code = encode_relay(
            seed="relay test",
            frequency=8.2,
            noise=0.4,
            packets=20,
            mode="morse",
            modulation="fm",
            mix_seed="ghost",
            mix_amount=0.25,
        )
        js_code = js_json(
            [
                "relay",
                json.dumps(
                    {
                        "seed": "relay test",
                        "frequency": 8.2,
                        "noise": 0.4,
                        "packets": 20,
                        "mode": "morse",
                        "modulation": "fm",
                        "mixSeed": "ghost",
                        "mixAmount": 0.25,
                    }
                ),
            ]
        ).strip()
        self.assertEqual(code, js_code)
        hunt_py = daily_hunt()
        hunt_js = json.loads(js_json(["hunt", hunt_py["date"]]))
        self.assertEqual(hunt_py, hunt_js)


if __name__ == "__main__":
    unittest.main()
