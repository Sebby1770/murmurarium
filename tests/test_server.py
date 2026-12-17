"""Exercise the optional local API over a real loopback connection."""

import json
import threading
import unittest
from http.client import HTTPConnection

from murmurarium.server import create_server


class ReceiverApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = create_server(port=0, rate_limit=False)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(2)

    def request(self, path, body=None, expected=200):
        conn = HTTPConnection(*self.server.server_address, timeout=3)
        try:
            conn.request("GET" if body is None else "POST", path, body=body)
            response = conn.getresponse()
            self.assertEqual(response.status, expected)
            return json.loads(response.read())
        finally:
            conn.close()

    def test_restore_mixed_station(self):
        encoded = self.request("/api/relay?seed=test&mix_seed=north&mix_amount=0.5")
        result = self.request("/api/relay/decode", json.dumps(encoded))
        self.assertEqual(result["station"]["mix_seed"], "north")
        self.assertEqual(result["station"]["mix_amount"], 0.5)

    def test_reject_invalid_json_bodies(self):
        for path, body in [
            ("/api/relay/decode", "[]"),
            ("/api/relay/decode", '{"code":[]}'),
            ("/api/relay/decode", '{"code":"bnVsbA"}'),
            ("/api/dna/compare", '{"left":12}'),
            ("/api/dna/compare", b"\xff"),
            ("/api/dna/compare", "{}" + " " * 16384),
        ]:
            with self.subTest(path=path, length=len(body)):
                self.assertIn("error", self.request(path, body, expected=400))

    def test_nonfinite_inputs_cannot_produce_non_json_responses(self):
        signal = self.request("/api/transmission?frequency=nan&noise=inf&t=nan")
        self.assertEqual(signal["frequency"], 7.13)
        self.assertEqual(signal["noise"], 0.32)
        self.request("/api/transmission?t=1e308", expected=400)
