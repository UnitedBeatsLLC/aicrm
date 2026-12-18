# -*- coding: utf-8 -*-
"""One-shot version bump to 0.14.55."""
import json, pathlib, re

root = pathlib.Path(r"C:\Users\hyper\workspace\coreconsole")
NEW = "0.14.55"

# VERSION.md
vm = root / "VERSION.md"
t = vm.read_text(encoding="utf-8")
t = re.sub(r"\b0\.14\.54\b", NEW, t)
vm.write_text(t, encoding="utf-8")

# VERSION
(root / "VERSION").write_text(NEW + "\n", encoding="utf-8")

# package.json
pj = root / "package.json"
d = json.loads(pj.read_text(encoding="utf-8"))
d["version"] = NEW
pj.write_text(json.dumps(d, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

print("bumped to", NEW)
for f in ["VERSION.md", "VERSION", "package.json"]:
    print(f, "OK")
