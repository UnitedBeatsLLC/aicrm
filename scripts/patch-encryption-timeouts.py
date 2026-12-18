# -*- coding: utf-8 -*-
"""Add ENCRYPTION_TEST_TIMEOUT to every it() in encryption.test.ts."""
import pathlib

p = pathlib.Path(r"C:\Users\hyper\workspace\coreconsole\src\lib\encryption.test.ts")
s = p.read_text(encoding="utf-8")

# Replace closing "  });" that ends an it() with the timeout arg.
# Each test currently ends with exactly two-space-indent "});".
count = s.count("\n  });")
s2 = s.replace("\n  });", "\n  }, ENCRYPTION_TEST_TIMEOUT);")
p.write_text(s2, encoding="utf-8")
print("patched closes:", count)
print("has timeout arg count:", s2.count("ENCRYPTION_TEST_TIMEOUT);"))
