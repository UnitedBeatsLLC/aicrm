# -*- coding: utf-8 -*-
"""One-shot version bump to 0.14.54."""
import json, pathlib

root = pathlib.Path(r"C:\Users\hyper\workspace\coreconsole")

(root / "VERSION").write_text("0.14.54\n", encoding="utf-8")

vm = root / "VERSION.md"
t = vm.read_text(encoding="utf-8")
vm.write_text(t.replace("0.14.53", "0.14.54", 1), encoding="utf-8")

pj = root / "package.json"
data = json.loads(pj.read_text(encoding="utf-8"))
data["version"] = "0.14.54"
pj.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")

print("VERSION:", (root / "VERSION").read_text())
print("VERSION.md first line:", vm.read_text(encoding="utf-8").splitlines()[0])
print("package.json:", json.loads(pj.read_text(encoding="utf-8"))["version"])
