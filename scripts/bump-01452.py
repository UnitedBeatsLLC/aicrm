# -*- coding: utf-8 -*-
"""One-shot version bump to 0.14.52."""
import json, pathlib

root = pathlib.Path(r"C:\Users\hyper\workspace\coreconsole")

# VERSION
(root / "VERSION").write_text("0.14.52\n", encoding="utf-8")

# VERSION.md — replace first occurrence of old version
vm = root / "VERSION.md"
t = vm.read_text(encoding="utf-8")
vm.write_text(t.replace("0.14.51", "0.14.52", 1), encoding="utf-8")

# package.json
pj = root / "package.json"
data = json.loads(pj.read_text(encoding="utf-8"))
data["version"] = "0.14.52"
pj.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")

print("VERSION:", (root / "VERSION").read_text())
print("VERSION.md first line:", vm.read_text(encoding="utf-8").splitlines()[0])
print("package.json:", json.loads(pj.read_text(encoding="utf-8"))["version"])
