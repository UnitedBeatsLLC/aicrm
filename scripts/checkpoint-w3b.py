# -*- coding: utf-8 -*-
"""Append a one-line W3b verification-pass progress checkpoint (pre-tsc)."""
import io, os

LINE = ("\n_progress checkpoint 2026-12-15 - W3b verification pass: static review of W3 routes PASS; "
        "live verify blocked (port 3000 404s even /). Smallest follow-up done: "
        "/properties/[id] -> /offers link. Now running tsc._\n")

for p in [
    r"C:\Users\hyper\bobbi-system\fleet\aicrm\report.md",
    r"C:\Users\hyper\bobbi-system\fleet\coreconsole\report.md",
]:
    if not os.path.exists(p):
        print("SKIP (missing)", p)
        continue
    t = io.open(p, encoding="utf-8").read()
    if "W3b verification pass" in t:
        print("SKIP (already)", p)
        continue
    if not t.endswith("\n"):
        t += "\n"
    io.open(p, "w", encoding="utf-8", newline="\n").write(t + LINE.lstrip("\n"))
    print("CHECKPOINT", p)
print("done")
