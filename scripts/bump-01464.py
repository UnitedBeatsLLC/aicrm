# -*- coding: utf-8 -*-
"""One-shot version bump to 0.14.64 + CHANGELOG entry for L5 Calculators."""
import json, pathlib

ROOT = pathlib.Path(r"C:\Users\hyper\workspace\coreconsole")

(ROOT / "VERSION").write_text("0.14.64\n", encoding="utf-8")
(ROOT / "VERSION.md").write_text("0.14.64\n", encoding="utf-8")

pkg = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
pkg["version"] = "0.14.64"
(ROOT / "package.json").write_text(json.dumps(pkg, indent=2) + "\n", encoding="utf-8")

# CHANGELOG
p = ROOT / "CHANGELOG.md"
text = p.read_text(encoding="utf-8")
entry = (
    "## [0.14.64] — 2026-12-15\n"
    "\n"
    "### L5 Calculators — mortgage, affordability, ROI\n"
    "\n"
    "- `src/lib/calculators/mortgage.ts` — pure compute: monthly P&I from principal, rate, term.\n"
    "- `src/lib/calculators/affordability.ts` — pure compute: max home price from income/debts/down\n"
    "  using 28/36 DTI rule. Reports which constraint bound the result.\n"
    "- `src/lib/calculators/roi.ts` — pure compute: cash-on-cash return from purchase/down/reno/rent.\n"
    "- `src/lib/calculators/calculators.test.ts` — 12 unit tests covering all three calculators.\n"
    "- `src/components/CalculatorCards.tsx` — interactive UI with live-updating results.\n"
    "\n"
)
marker = "## [0.14.63]"
if "## [0.14.64]" not in text and marker in text:
    text = text.replace(marker, entry + marker, 1)
    p.write_text(text, encoding="utf-8")
    print("bumped to 0.14.64 + changelog")
else:
    print("bumped to 0.14.64 (changelog already present or marker missing)")
