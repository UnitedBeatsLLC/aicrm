# -*- coding: utf-8 -*-
"""One-shot version bump to 0.14.62."""
import json, pathlib

ROOT = pathlib.Path(r"C:\Users\hyper\workspace\coreconsole")

# VERSION
(ROOT / "VERSION").write_text("0.14.62\n", encoding="utf-8")

# VERSION.md
vmd = ROOT / "VERSION.md"
vmd.write_text("0.14.62\n", encoding="utf-8")

# package.json
pkg = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
pkg["version"] = "0.14.62"
(ROOT / "package.json").write_text(json.dumps(pkg, indent=2) + "\n", encoding="utf-8")

print("bumped to 0.14.62")
