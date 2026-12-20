"""Build the complete planet explorer and stereo editor as one portable HTML file."""
import argparse
import base64
import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web"
SITE = "https://sebby1770.github.io/murmurarium/"
MIME = {".woff2": "font/woff2", ".svg": "image/svg+xml", ".jpg": "image/jpeg",
        ".webp": "image/webp", ".js": "text/javascript", ".txt": "text/plain"}


def data_uri(contents: bytes, kind: str) -> str:
    return "data:" + kind + ";base64," + base64.b64encode(contents).decode("ascii")


def asset(path: Path) -> str:
    return data_uri(path.read_bytes(), MIME[path.suffix])


def module(code: str) -> str:
    return data_uri(code.encode(), MIME[".js"])


def stylesheet(match: re.Match) -> str:
    css = (WEB / match[1]).read_text(encoding="utf-8")
    css = re.sub(r'url\("\./([^"]+)"\)', lambda m: 'url("' + asset(WEB / m[1]) + '")', css)
    return "<style>" + css + "</style>"


def build() -> str:
    page = (WEB / "darkroom.html").read_text(encoding="utf-8")
    page = re.sub(r'<link rel="stylesheet" href="\./([^"]+)">', stylesheet, page)
    page = page.replace("./favicon.svg", asset(WEB / "favicon.svg"))
    page = page.replace('href="./', 'href="' + SITE)
    licenses = [ROOT / "LICENSE", *sorted((WEB / "fonts").glob("*-LICENSE.txt"))]
    credits = "\n\n".join(p.read_text(encoding="utf-8") for p in licenses)
    page = page.replace("</body>", '<template id="licenses">' + html.escape(credits) + "</template></body>")

    # A module worker has its own resolution environment. Give it an absolute
    # data URL for its codec instead of relying on the document's import map.
    names = ["print-template.txt", "darkroom-codec.js", "darkroom-palette.js"]
    resources = {name: asset(WEB / name) for name in names}
    for path in sorted((WEB / "planets").glob("*.jpg")):
        resources[path.relative_to(WEB).as_posix()] = asset(path)
    worker = (WEB / "darkroom-worker.js").read_text(encoding="utf-8")
    worker = worker.replace("./darkroom-codec.js", resources["darkroom-codec.js"])
    if 'from "./' in worker:
        raise ValueError("Unresolved worker dependency")
    resources["darkroom-worker.js"] = module(worker)
    bootstrap = '<script type="application/json" id="planet-resources">' + json.dumps(resources) + '</script>\n'
    offline_assets = """
const files = JSON.parse(document.getElementById("planet-resources").textContent);
export const asset = name => files[name];
"""
    imports = {"radio/assets.js": module(offline_assets)}

    def dependency(name: str) -> str:
        key = "radio/" + name
        if key not in imports:
            imports[key] = ""
            code = (WEB / name).read_text(encoding="utf-8")
            code = re.sub(r'from "\./([\w-]+\.js)"', lambda m: dependency(m[1]), code)
            if "import.meta.url" in code or 'from "./' in code:
                raise ValueError("Unresolved relative URL in " + name)
            imports[key] = module(code)
        return 'from "' + key + '"'

    dependency("darkroom.js")
    bootstrap += '<script type="importmap">' + json.dumps({"imports": imports}) + "</script>\n"
    bootstrap += '<script type="module">import "radio/darkroom.js";</script>'
    entry = '<script type="module" src="./darkroom.js"></script>'
    if entry not in page:
        raise ValueError("Missing darkroom entry point")
    return page.replace(entry, bootstrap)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "dist" / "planetarium.html")
    target = parser.parse_args().output
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(build(), encoding="utf-8")
    print(target)
