"""Portable app should rebuild identically from a single repository checkout."""
import subprocess
import sys
import unittest
from pathlib import Path


class DeepfieldTests(unittest.TestCase):
    def test_portable_package(self):
        root = Path(__file__).resolve().parents[1]
        subprocess.run([sys.executable, "scripts/deepfield.py", "--check"], cwd=root, check=True)
        page = (root / "web" / "deepfield.html").read_text(encoding="utf8")
        self.assertEqual(page.count('type="application/octet-stream"'), 8)
        for stage in ["discover","listen","land","publish","echo","dive","reef","book"]:
            self.assertIn(f'id="payload-{stage}"', page)
        self.assertNotIn('src="./', page)
        self.assertNotIn("FONT_SANS", page)
        self.assertNotIn("FONT_MONO", page)
        self.assertIn("allow-scripts allow-modals allow-downloads", page)
        self.assertNotIn("allow-same-origin", page)
        self.assertIn("Copyright (c) 2026 Sebby1770", page)
