"""Assemble an offline mission. Refresh sibling instruments only on explicit request."""
import argparse
import base64
import hashlib
import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "deepfield"
OUTPUT = ROOT / "web" / "deepfield.html"
MANIFEST = SOURCE / "instruments.json"
PATHS = {
    "discover": "statlab/web/deepfield.html",
    "land": "aether-atlas-studio/docs/deepfield.html",
    "publish": "python-fantastic-website/docs/deepfield.html",
    "echo": "statlab/web/ocean.html",
    "reef": "aether-atlas-studio/docs/ocean.html",
    "book": "python-fantastic-website/docs/ocean.html",
}


def b64(data):
    return base64.b64encode(data).decode("ascii")


def read(name):
    return (SOURCE / name).read_text(encoding="utf8")


def render(name, modules=""):
    shared = read("shared.css")
    for ident, filename in [("SANS", "space-grotesk-latin-wght-normal.woff2"),
                            ("MONO", "ibm-plex-mono-latin-500-normal.woff2")]:
        font = "data:font/woff2;base64," + b64((ROOT / "web/fonts" / filename).read_bytes())
        shared = shared.replace("FONT_" + ident, font)
    contents = {"SHARED": shared, "STYLE": read(name+".css"), "MODEL": read("mission.js")+read("choir.js"),
                "ICONS": read("icons.js"), "ART": read("cosmos.js") if name=="index" else read("radio.js"),
                "CODE": read(name+".js")}
    marine = read("fauna.js") + read("sea-art.js")
    if name == "dive":
        contents["ART"] = marine + read("trench.js") + read("dive-view.js") + read("hydrophone.js") + read("aquarium.js")
    if name == "index":
        contents["ART"] += read("ocean.js")+read("expedition.js")+marine
        contents["STYLE"] += read("chart.css")+read("flight.css")
        contents["ART"] += read("trajectory.js")+read("orbit-art.js")+read("flight-renderer.js")
        contents["CODE"] = read("flight.js")+contents["CODE"]
        contents["CODE"] += read("chart.js") + read("fleet.js")
        codec = (ROOT / "web/darkroom-codec.js").read_text(encoding="utf8")
        contents["STEREO"] = "const Stereo=(()=>{\n" + codec.replace("export ", "") + "\nreturn {expose, WIDTH, HEIGHT};})();"
    page = read(name+".html").replace("<!-- MODULES -->", modules)
    if name == "index":
        page = page.replace("<!-- FLIGHT -->", read("flight.html"))
    for key, payload in contents.items():
        page = page.replace("/* " + key + " */", payload)
    return page


def extract(page):
    return {key: base64.b64decode(data, validate=True)
            for key, data in re.findall(r'id="payload-([a-z]+)" type="application/octet-stream">([^<]+)</script>', page)}


def sources(folder):
    return {stage: (folder / rel).read_bytes() for stage, rel in PATHS.items()}


def manifest(files):
    return {key: {"source": PATHS[key], "sha256": hashlib.sha256(files[key]).hexdigest()} for key in PATHS}


def build(files):
    all_files = {**files, "listen": render("listen").encode(), "dive": render("dive").encode()}
    for stage, data in all_files.items():
        if b"<head>" not in data or b"deepfield:" not in data or b"deepfieldMission" not in data:
            raise ValueError("Invalid instrument: " + stage)
    modules = "\n".join('<script id="payload-'+stage+'" type="application/octet-stream">'+b64(data)+'</script>'
                        for stage, data in sorted(all_files.items()))
    notices = [ROOT / "LICENSE", *sorted((ROOT / "web/fonts").glob("*-LICENSE.txt"))]
    licenses = "\n\n".join(f.read_text(encoding="utf8") for f in notices)
    licenses += "\n\nStatLab\n" + (ROOT / "LICENSE").read_text(encoding="utf8").replace("Sebastian Forbes", "Sebby1770")
    return render("index", modules + '\n<template id="licenses">' + html.escape(licenses) + '</template>')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--refresh", type=Path, help="Parent directory containing all three sibling repositories")
    parser.add_argument("--check", action="store_true", help="Verify the committed standalone document")
    parser.add_argument("--output", type=Path, default=OUTPUT)
    args = parser.parse_args()
    files = sources(args.refresh) if args.refresh else extract(OUTPUT.read_text(encoding="utf8"))
    records = manifest(files)
    if not args.refresh or args.check:
        if json.loads(MANIFEST.read_text(encoding="utf8")) != records:
            raise SystemExit("Instrument manifest differs")
    page = build(files)
    if args.check:
        if args.output.read_bytes() != page.encode():
            raise SystemExit("The Deepfield build is stale")
        print("Verified", args.output)
        return
    if args.refresh:
        MANIFEST.write_text(json.dumps(records, indent=2)+"\n", encoding="utf8")
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_bytes(page.encode())
    print(args.output, len(page.encode()), "bytes")


if __name__ == "__main__":
    main()
