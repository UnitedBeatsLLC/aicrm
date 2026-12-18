# -*- coding: utf-8 -*-
"""One-shot version bump to 0.14.63."""
import json, pathlib

ROOT = pathlib.Path(r"C:\Users\hyper\workspace\coreconsole")

(ROOT / "VERSION").write_text("0.14.63\n", encoding="utf-8")
(ROOT / "VERSION.md").write_text("0.14.63\n", encoding="utf-8")

pkg = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
pkg["version"] = "0.14.63"
(ROOT / "package.json").write_text(json.dumps(pkg, indent=2) + "\n", encoding="utf-8")

print("bumped to 0.14.63")
