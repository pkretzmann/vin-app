"""Genererer iOS splash-billeder (apple-touch-startup-image) + HTML-links.
Kør: python3 scripts/splash.py   (kræver Pillow og rsvg-convert)"""
import subprocess, io
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "splash"
OUT.mkdir(parents=True, exist_ok=True)
BG = (250, 247, 244)  # --bg

# (navn, CSS-bredde, CSS-højde, pixel-ratio) – portræt
DEVICES = [
    ("iphone-16-pro-max", 440, 956, 3),
    ("iphone-16-pro", 402, 874, 3),
    ("iphone-15-pro-max", 430, 932, 3),
    ("iphone-15", 393, 852, 3),
    ("iphone-14-plus", 428, 926, 3),
    ("iphone-13", 390, 844, 3),
    ("iphone-13-mini", 375, 812, 3),
    ("iphone-se", 375, 667, 2),
    ("ipad-pro-13", 1032, 1376, 2),
    ("ipad-pro-12-9", 1024, 1366, 2),
    ("ipad-pro-11", 834, 1194, 2),
    ("ipad-air", 820, 1180, 2),
    ("ipad-mini", 744, 1133, 2),
]

def icon(px: int) -> Image.Image:
    png = subprocess.run(["rsvg-convert", "-w", str(px), "-h", str(px), str(ROOT / "public/icon.svg")],
                         capture_output=True, check=True).stdout
    return Image.open(io.BytesIO(png)).convert("RGBA")

links = []
for name, w, h, r in DEVICES:
    for orient, (pw, ph) in (("portrait", (w * r, h * r)), ("landscape", (h * r, w * r))):
        if orient == "landscape" and not name.startswith("ipad"):
            continue
        img = Image.new("RGB", (pw, ph), BG)
        size = int(min(pw, ph) * 0.28)
        ic = icon(size)
        # afrundede hjørner på ikonet
        mask = Image.new("L", (size, size), 0)
        from PIL import ImageDraw
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, size, size), radius=size // 5, fill=255)
        img.paste(ic, ((pw - size) // 2, (ph - size) // 2), mask)
        fn = f"{name}-{orient}.png"
        img.save(OUT / fn, optimize=True)
        links.append(
            f'<link rel="apple-touch-startup-image" href="/splash/{fn}" media="(device-width: {w}px) and '
            f'(device-height: {h}px) and (-webkit-device-pixel-ratio: {r}) and (orientation: {orient})" />'
        )

print("\n".join("    " + l for l in links))
