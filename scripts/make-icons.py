#!/usr/bin/env python3
"""Make the favicon and app icons from the logo geometry in src/brand/logo.json.

Run from the repository root:  python3 scripts/make-icons.py   (needs Pillow)
Writes: src/app/icon.svg, src/app/favicon.ico, src/app/apple-icon.png,
        public/icon-192.png, public/icon-512.png, public/icon-maskable-512.png
"""
import json
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
LOGO = json.loads((ROOT / "src/brand/logo.json").read_text())


def bars():
    n = len(LOGO["heights"])
    total = n * LOGO["barWidth"] + (n - 1) * LOGO["gap"]
    left = (LOGO["size"] - total) / 2
    for i, h in enumerate(LOGO["heights"]):
        yield left + i * (LOGO["barWidth"] + LOGO["gap"]), (LOGO["size"] - h) / 2, LOGO["barWidth"], h


def svg() -> str:
    s = LOGO["size"]
    rects = "".join(
        f'<rect x="{x:g}" y="{y:g}" width="{w:g}" height="{h:g}" rx="{w / 2:g}" fill="{LOGO["bar"]}"/>'
        for x, y, w, h in bars()
    )
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {s} {s}"><title>BidByVoice</title>'
        f'<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">'
        f'<stop offset="0" stop-color="{LOGO["from"]}"/><stop offset="1" stop-color="{LOGO["to"]}"/>'
        f"</linearGradient></defs>"
        f'<rect width="{s}" height="{s}" rx="{LOGO["radius"]}" fill="url(#g)"/>{rects}</svg>\n'
    )


def hex_rgb(h: str):
    h = h.lstrip("#")
    return tuple(int(h[i : i + 2], 16) for i in (0, 2, 4))


def png(px: int, rounded: bool = True, padding: float = 0.0) -> Image.Image:
    """Draw at 4x and scale down for smooth edges. `padding` shrinks the mark (maskable icons)."""
    k = 4
    big = px * k
    s = LOGO["size"]
    img = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    # Diagonal gradient tile.
    a, b = hex_rgb(LOGO["from"]), hex_rgb(LOGO["to"])
    grad = Image.new("RGBA", (big, big))
    gp = grad.load()
    for yy in range(big):
        for xx in range(big):
            t = (xx + yy) / (2 * (big - 1))
            gp[xx, yy] = tuple(round(a[c] + (b[c] - a[c]) * t) for c in range(3)) + (255,)
    mask = Image.new("L", (big, big), 0)
    radius = LOGO["radius"] / s * big if rounded else 0
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, big - 1, big - 1], radius=radius, fill=255)
    img.paste(grad, (0, 0), mask)
    d = ImageDraw.Draw(img)
    scale = big / s * (1 - 2 * padding)
    off = big * padding
    for x, y, w, h in bars():
        d.rounded_rectangle(
            [off + x * scale, off + y * scale, off + (x + w) * scale, off + (y + h) * scale],
            radius=w / 2 * scale,
            fill=hex_rgb(LOGO["bar"]) + (255,),
        )
    return img.resize((px, px), Image.LANCZOS)


def main():
    app, public = ROOT / "src/app", ROOT / "public"
    public.mkdir(exist_ok=True)
    (app / "icon.svg").write_text(svg())
    png(48).save(app / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
    # Apple draws its own rounded corners: a square tile.
    png(180, rounded=False).save(app / "apple-icon.png")
    png(192).save(public / "icon-192.png")
    png(512).save(public / "icon-512.png")
    # Maskable: full-bleed tile, mark inside the safe zone.
    png(512, rounded=False, padding=0.12).save(public / "icon-maskable-512.png")
    print("icons written")


if __name__ == "__main__":
    main()
