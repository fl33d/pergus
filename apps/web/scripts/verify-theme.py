#!/usr/bin/env python3
"""Static assertions for the Pergus T3 theme (t3-theme.css).

Run: python3 apps/web/scripts/verify-theme.py
Checks token contrast (>=4.5:1), gateway-row border removal at source,
model-menu entrance + reduced-motion opt-out, duplicate-selector hygiene
for the audited selectors, and the no-green rule. Pure stdlib.
"""
import re
import sys
from pathlib import Path

CSS_PATH = Path(__file__).resolve().parent.parent / "src" / "t3-theme.css"
CSS = CSS_PATH.read_text()
CODE = re.sub(r"/\*.*?\*/", "", CSS, flags=re.S)

failures = []


def check(name, ok, detail=""):
    print(f"{'PASS' if ok else 'FAIL'} {name}" + (f" ({detail})" if detail else ""))
    if not ok:
        failures.append(name)


def luminance(hexc):
    h = hexc.lstrip("#")
    rgb = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    rgb = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]


def contrast(a, b):
    l1, l2 = sorted([luminance(a), luminance(b)], reverse=True)
    return (l1 + 0.05) / (l2 + 0.05)


variables = dict(re.findall(r"(--[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{3,8})", CODE))
backgrounds = {
    "--canvas": variables.get("--canvas", "#EDEAF4"),
    "white": "#FFFFFF",
    "--t3-lav-soft": variables.get("--t3-lav-soft", "#E7E5F3"),
    "mode-select bg": "#EEEBF6",
}
for token in ("--muted", "--quiet", "--t3-lav-deep"):
    value = variables.get(token, "")
    ratios = {bg: round(contrast(value, bgv), 2) for bg, bgv in backgrounds.items()} if value else {}
    check(f"{token} contrast >=4.5:1 on all backgrounds",
          bool(value) and all(r >= 4.5 for r in ratios.values()),
          f"{value} {ratios}")

gateway = re.search(r"\.model-pool-connections \.model-gateway-row\s*\{([^}]*)\}", CODE)
check("gateway row rule found", gateway is not None)
if gateway:
    body = gateway.group(1)
    check("gateway row has no bottom border", "border-bottom: 1px" not in body, body.strip()[:60])

check("model-menu entrance keyframes", "@keyframes t3-menu-in" in CODE)
check("model-menu 160ms animation", "animation: t3-menu-in .16s" in CODE)
check("model-menu reduced-motion opt-out",
      re.search(r"prefers-reduced-motion: reduce\)[^@]*\.model-menu, \.participant-menu \{ animation: none; \}", CODE) is not None)
check("answer hr hidden", ".answer-body hr, .room-message-body hr { display: none; }" in CODE)
check("sidebar divider removed", ".sidebar-divider { display: none; }" in CODE)
check("no duplicate .sidebar-section-label rules", CODE.count(".sidebar-section-label") == 1,
      f"count={CODE.count('.sidebar-section-label')}")

green = []
for hexc in re.findall(r"#([0-9a-fA-F]{6})\b", CODE):
    r, g, b = (int(hexc[i:i + 2], 16) for i in (0, 2, 4))
    if g > r + 20 and g > b + 20:
        green.append("#" + hexc)
check("no green-dominant hex", not green, ", ".join(sorted(set(green))))

print(f"\nFAILURES: {len(failures)}")
sys.exit(1 if failures else 0)
