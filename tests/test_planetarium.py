import base64
import json
import re
import runpy
import unittest
from pathlib import Path


class PlanetariumBuildTest(unittest.TestCase):
    def test_portable_document_is_self_contained(self):
        script = Path(__file__).resolve().parents[1] / "scripts" / "planetarium.py"
        page = runpy.run_path(str(script))["build"]()
        self.assertNotIn('src="./', page)
        self.assertNotIn('href="./', page)
        self.assertNotIn('url("./', page)
        self.assertIn("Solar System Scope", page)
        self.assertIn("CC BY 4.0", page)
        self.assertIn('id="licenses"', page)
        assets = json.loads(re.search(r'id="planet-resources">(.+?)</script>', page)[1])
        self.assertEqual(sum(key.endswith(".jpg") for key in assets), 11)

        def decode(uri):
            self.assertTrue(uri.startswith("data:text/javascript;base64,"))
            return base64.b64decode(uri.split(",", 1)[1], validate=True).decode()

        worker = decode(assets["darkroom-worker.js"])
        self.assertIn(assets["darkroom-codec.js"], worker)
        imports = json.loads(re.search(r'type="importmap">(.+?)</script>', page)[1])["imports"]
        for name in ("darkroom", "planets", "orbit-render", "planet-print", "planet-signal"):
            self.assertIn("radio/" + name + ".js", imports)
        for uri in imports.values():
            source = decode(uri)
            for dependency in re.findall(r'from "([^"]+)"', source):
                self.assertIn(dependency, imports)
