# -*- coding: utf-8 -*-
"""One-shot version bump to 0.14.49."""
import pathlib

root = pathlib.Path(r"C:\Users\hyper\workspace\coreconsole")

def bump(path: pathlib.Path, old: str, new: str) -> None:
    s = path.read_text(encoding="utf-8")
    if old not in s:
        print("MISS", path)
        return
    path.write_text(s.replace(old, new, 1), encoding="utf-8")
    print("OK", path)

bump(root / "VERSION.md", "0.14.47", "0.14.49")
bump(root / "VERSION", "0.14.47", "0.14.49")
bump(root / "package.json", '"version": "0.14.47"', '"version": "0.14.49"')
