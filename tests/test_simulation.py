import json
import unittest

from murmurarium.server import SignalLabHandler
from murmurarium.simulation import (
    DEFAULT_SEED,
    MAX_SEED_LENGTH,
    MODULATION_MODES,
    build_transmission,
    compare_dna,
    daily_hunt,
    decode_relay,
    encode_relay,
    event_seed,
    list_presets,
    normalize_seed,
    seed_to_int,
)


class SimulationTests(unittest.TestCase):
    def test_seed_to_int_is_stable(self):
        self.assertEqual(seed_to_int("Static Radio"), seed_to_int(" static radio "))

    def test_build_transmission_is_deterministic(self):
        first = build_transmission(seed="glass antenna", packets=14, t=1.25, frequency=9.4, noise=0.3)
        second = build_transmission(seed="glass antenna", packets=14, t=1.25, frequency=9.4, noise=0.3)
        self.assertEqual(first, second)

    def test_deterministic_seeds_produce_identical_waveforms(self):
        kwargs = dict(
            seed="carrier twin",
            packets=16,
            t=0.75,
            frequency=8.1,
            noise=0.22,
            mode="voice",
            modulation="am",
        )
        first = build_transmission(**kwargs)
        second = build_transmission(**kwargs)
        self.assertEqual(first["waveform"], second["waveform"])
        self.assertEqual(first["spectrum"], second["spectrum"])
        self.assertEqual(len(first["waveform"]), 160)
        for sample in first["waveform"]:
            self.assertGreaterEqual(sample, -1.0)
            self.assertLessEqual(sample, 1.0)

    def test_build_transmission_clamps_inputs(self):
        state = build_transmission(seed="big", packets=300, frequency=80, noise=8)
        self.assertEqual(len(state["packets"]), 40)
        self.assertLessEqual(state["frequency"], 19.9)
        self.assertLessEqual(state["noise"], 1.0)
        for packet in state["packets"]:
            self.assertGreaterEqual(packet["x"], 0.06)
            self.assertLessEqual(packet["x"], 0.94)
            self.assertGreaterEqual(packet["y"], 0.08)
            self.assertLessEqual(packet["y"], 0.92)

    def test_input_clamping_empty_long_and_unicode_seeds(self):
        empty = build_transmission(seed="")
        self.assertEqual(empty["seed"], DEFAULT_SEED)

        whitespace = build_transmission(seed="   \t  ")
        self.assertEqual(whitespace["seed"], DEFAULT_SEED)

        long_seed = "x" * (MAX_SEED_LENGTH + 80)
        long_state = build_transmission(seed=long_seed)
        self.assertEqual(len(long_state["seed"]), MAX_SEED_LENGTH)

        unicode_seed = "電波 📡 morse — ひらがな"
        unicode_state = build_transmission(seed=unicode_seed, t=0.5)
        again = build_transmission(seed=unicode_seed, t=0.5)
        self.assertEqual(unicode_state["seed"], unicode_seed)
        self.assertEqual(unicode_state, again)
        self.assertEqual(normalize_seed(unicode_seed), unicode_seed)

    def test_payload_includes_waveform_and_spectrum(self):
        state = build_transmission(seed="json", packets=12)
        self.assertEqual(len(state["waveform"]), 160)
        self.assertEqual(len(state["spectrum"]), 36)
        self.assertIn("analysis", state)
        self.assertIn("dominantFrequency", state["analysis"])
        self.assertIn("strongestPacket", state["analysis"])
        self.assertIn("Decoded:", state["signal"]["decoded"])
        self.assertIn("packets", json.dumps(state))

    def test_api_payload_shape_grade_band_plan_spectrum(self):
        state = build_transmission(seed="payload shape", packets=18, noise=0.25, modulation="fm")
        self.assertIn("signalGrade", state["analysis"])
        self.assertIn(state["analysis"]["signalGrade"], ("A", "B", "C", "D"))
        self.assertIn("bandPlan", state["analysis"])
        self.assertEqual(len(state["analysis"]["bandPlan"]), 5)
        for band in state["analysis"]["bandPlan"]:
            self.assertIn("hz", band)
            self.assertIn("amp", band)
            self.assertGreaterEqual(band["amp"], 0.0)
            self.assertLessEqual(band["amp"], 1.0)
        self.assertEqual(len(state["spectrum"]), 36)
        for bin_item in state["spectrum"]:
            self.assertIn("hz", bin_item)
            self.assertIn("amp", bin_item)
        self.assertIn("modulation", state)
        self.assertEqual(state["modulation"], "fm")
        self.assertIsInstance(state["analysis"]["bandPlan"], list)
        self.assertIsInstance(state["analysis"]["signalGrade"], str)

    def test_transmission_modes_change_decoded_output(self):
        voice = build_transmission(seed="mode test", mode="voice")
        numbers = build_transmission(seed="mode test", mode="numbers")
        morse = build_transmission(seed="mode test", mode="morse")
        hex_mode = build_transmission(seed="mode test", mode="hex")
        self.assertTrue(voice["signal"]["decoded"].startswith("Decoded:"))
        self.assertTrue(numbers["signal"]["decoded"].startswith("Numbers:"))
        self.assertTrue(morse["signal"]["decoded"].startswith("Morse:"))
        self.assertTrue(hex_mode["signal"]["decoded"].startswith("Hex dump:"))
        self.assertEqual(len(voice["timeline"]), 8)

    def test_invalid_mode_falls_back_to_voice(self):
        state = build_transmission(seed="fallback", mode="satellite")
        self.assertEqual(state["mode"], "voice")

    def test_modulation_modes_change_waveform(self):
        base = dict(seed="mod test", packets=14, t=1.0, frequency=7.5, noise=0.3)
        am = build_transmission(**base, modulation="am")
        fm = build_transmission(**base, modulation="fm")
        burst = build_transmission(**base, modulation="noise-burst")
        self.assertEqual(am["modulation"], "am")
        self.assertEqual(fm["modulation"], "fm")
        self.assertEqual(burst["modulation"], "noise-burst")
        self.assertNotEqual(am["waveform"], fm["waveform"])
        self.assertNotEqual(am["waveform"], burst["waveform"])
        self.assertNotEqual(fm["waveform"], burst["waveform"])
        for name in MODULATION_MODES:
            state = build_transmission(**base, modulation=name)
            self.assertEqual(state["modulation"], name)

    def test_invalid_modulation_falls_back_to_am(self):
        state = build_transmission(seed="mod fallback", modulation="qam-256")
        self.assertEqual(state["modulation"], "am")

    def test_mix_transmission_blends_secondary_signal(self):
        primary = build_transmission(seed="alpha station", mix_amount=0.0)
        mixed = build_transmission(seed="alpha station", mix_seed="beta station", mix_amount=0.5)
        self.assertIn("mix", mixed)
        self.assertEqual(mixed["mix"]["seed"], "beta station")
        self.assertGreater(len(mixed["packets"]), len(primary["packets"]) // 2)
        self.assertIn("vu", mixed)

    def test_sstv_mode_has_unique_decode(self):
        state = build_transmission(seed="slowscan", mode="sstv")
        self.assertTrue(state["signal"]["decoded"].startswith("SSTV frame:"))

    def test_fax_and_beacon_modes(self):
        fax = build_transmission(seed="fog lantern on channel four", mode="fax")
        beacon = build_transmission(seed="polar beacon hymn", mode="beacon")
        self.assertTrue(fax["signal"]["decoded"].startswith("Fax:"))
        self.assertTrue(beacon["signal"]["decoded"].startswith("Beacon:"))
        self.assertEqual(fax["mode"], "fax")
        self.assertEqual(beacon["mode"], "beacon")
        self.assertIsNotNone(beacon["rst"]["tone"])

    def test_payload_includes_qsl_ionosphere_and_version(self):
        state = build_transmission(seed="glass antenna", packets=14, t=1.25, frequency=9.4, noise=0.3)
        self.assertEqual(state["version"], "1.0.0")
        self.assertIn("qsl", state)
        self.assertEqual(state["qsl"]["callsign"], state["signal"]["callsign"])
        self.assertIn("ionosphere", state)
        self.assertIn(state["ionosphere"]["layer"], ("D", "E", "F1", "F2"))
        self.assertIn("sMeter", state)
        self.assertTrue(state["sMeter"].startswith("S"))
        self.assertIn("rst", state)
        self.assertIn("band", state)

    def test_challenge_and_constellation_included(self):
        state = build_transmission(seed="challenge test")
        self.assertIn("challenge", state)
        self.assertIn("secretWord", state["challenge"])
        self.assertIn("stars", state["constellation"])
        self.assertIn("edges", state["constellation"])

    def test_relay_encode_decode_roundtrip(self):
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
        station = decode_relay(code)
        self.assertEqual(station["seed"], "relay test")
        self.assertEqual(station["mode"], "morse")
        self.assertEqual(station["modulation"], "fm")
        self.assertEqual(station["mix_seed"], "ghost")
        self.assertAlmostEqual(float(station["frequency"]), 8.2, places=3)
        self.assertAlmostEqual(float(station["noise"]), 0.4, places=3)
        self.assertEqual(int(station["packets"]), 20)
        self.assertAlmostEqual(float(station["mix_amount"]), 0.25, places=3)

        # Round-trip again to ensure stability.
        again = encode_relay(**{k: station[k] for k in station})  # type: ignore[arg-type]
        self.assertEqual(decode_relay(again), station)

    def test_relay_round_trip_and_dna_compare(self):
        code = encode_relay(
            seed="relay test",
            frequency=8.2,
            noise=0.4,
            packets=20,
            mode="morse",
            mix_seed="ghost",
            mix_amount=0.25,
        )
        station = decode_relay(code)
        self.assertEqual(station["seed"], "relay test")
        self.assertEqual(station["mode"], "morse")
        match = compare_dna("abcd1234", "abcd9999")
        self.assertGreaterEqual(match["overlap"], 4)
        self.assertGreater(match["score"], 0.4)

    def test_dna_compare_scores_in_unit_interval(self):
        cases = [
            ("", ""),
            ("abc", "xyz"),
            ("deadbeefcafebabe", "deadbeefcafebabe"),
            ("aaaa", "aaab"),
            ("short", "muchlongerhashvalue"),
            ("ABCD", "abcd"),
        ]
        for left, right in cases:
            result = compare_dna(left, right)
            self.assertGreaterEqual(result["score"], 0.0, msg=result)
            self.assertLessEqual(result["score"], 1.0, msg=result)
            self.assertIsInstance(result["overlap"], int)
            self.assertGreaterEqual(result["overlap"], 0)

        identical = compare_dna("spectral01", "spectral01")
        self.assertEqual(identical["score"], 1.0)

        empty = compare_dna("", "zzzz")
        self.assertEqual(empty["score"], 0.0)

    def test_dna_dream_and_lissajous_included(self):
        state = build_transmission(seed="dream dna test")
        self.assertIn("dna", state)
        self.assertEqual(len(state["dna"]["codons"]), 6)
        self.assertIn("dream", state)
        self.assertIn("text", state["dream"])
        self.assertGreater(len(state["lissajous"]), 10)

    def test_mixed_transmission_has_hybrid_dna(self):
        state = build_transmission(
            seed="alpha station",
            mix_seed="beta station",
            mix_amount=0.5,
        )
        self.assertIn("hybrid", state["dna"])
        self.assertIn("secondaryHash", state["dna"]["hybrid"])

    def test_analysis_includes_grade_band_plan_and_interference(self):
        state = build_transmission(seed="grade test", packets=20, noise=0.2)
        analysis = state["analysis"]
        self.assertIn("signalGrade", analysis)
        self.assertIn(analysis["signalGrade"], ("A", "B", "C", "D"))
        self.assertIn("interference", analysis)
        self.assertGreaterEqual(analysis["interference"], 0.0)
        self.assertLessEqual(analysis["interference"], 1.0)
        self.assertIn("bandPlan", analysis)
        self.assertEqual(len(analysis["bandPlan"]), 5)
        for band in analysis["bandPlan"]:
            self.assertIn("hz", band)
            self.assertIn("amp", band)

    def test_event_seed_and_presets(self):
        self.assertTrue(event_seed())
        presets = list_presets()
        self.assertGreaterEqual(len(presets), 7)
        self.assertEqual(presets[-1]["name"], "Event")
        names = [preset["name"] for preset in presets]
        self.assertIn("Fax", names)
        self.assertIn("Beacon", names)

    def test_daily_hunt_is_deterministic(self):
        from datetime import date

        day = date(2026, 9, 2)
        first = daily_hunt(day)
        second = daily_hunt(day)
        self.assertEqual(first, second)
        self.assertEqual(first["date"], "2026-09-02")
        self.assertEqual(len(first["targets"]), 5)
        self.assertEqual({target["id"] for target in first["targets"]}, {"H1", "H2", "H3", "H4", "H5"})

    def test_server_handler_is_available(self):
        self.assertEqual(SignalLabHandler.__module__, "murmurarium.server")


if __name__ == "__main__":
    unittest.main()
