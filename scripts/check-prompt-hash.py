#!/usr/bin/env python3
"""Hash prompts.txt variants to match the owner-declared prompt-cycle.txt SHA-256."""
import hashlib
import subprocess

raw = subprocess.check_output(["git", "show", "11a1e89:prompts.txt"])
expected = "7ead75eaad3655f5fd28f05f863da9478c1f4af618da4aae70c8c29ee8b316ae"
print("raw     ", hashlib.sha256(raw).hexdigest(), "len", len(raw))
print("lf      ", hashlib.sha256(raw.replace(b"\r\n", b"\n")).hexdigest())
print("crlf    ", hashlib.sha256(raw.replace(b"\r\n", b"\n").replace(b"\n", b"\r\n")).hexdigest())
print("nobom   ", hashlib.sha256(raw.lstrip(b"\xef\xbb\xbf")).hexdigest())
text = raw.decode("utf-8")
if text.startswith("/loop 29m # "):
    body = text[len("/loop 29m # "):]
    print("body    ", hashlib.sha256(body.encode()).hexdigest(), "len", len(body))
    print("body_crlf", hashlib.sha256(body.replace("\n", "\r\n").encode()).hexdigest())
    print("body_lf ", hashlib.sha256(body.replace("\r\n", "\n").encode()).hexdigest())
print("expected", expected)
print("MATCH" if hashlib.sha256(raw).hexdigest() == expected else "NO MATCH on raw")
