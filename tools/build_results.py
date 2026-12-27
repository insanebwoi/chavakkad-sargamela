"""Make the pictures of the results poster: the Sargamela tiles as toy blocks, stacked into a small madrasa.

Usage:  THREE=/path/to/node_modules/three python tools/build_results.py
Needs:  pip install pillow fonttools brotli; three.js (npm install three, anywhere); and Google Chrome (set CHROME if it is somewhere else)

Makes in public/assets/img: tower-1, -2, -3.webp and, for the poster with a photo, block-1, -2, -3.webp. The blocks themselves are in
tools/results-blocks.html; the tiles on them come from public/assets/img/tiles.svg. All pictures have the same scale and the same ground.
"""
import json, os, re, subprocess, sys, tempfile
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from PIL import Image, ImageChops

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG = ROOT + "/public/assets/img/"
CHROME = os.environ.get("CHROME", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
THREE = os.path.abspath(os.environ["THREE"])
CELLS = ["one", "two", "three", "first", "second", "third"]
W, H = 760, 1240  # one picture; the poster draws it at this size
ZOOM = 1.25
ROUNDS = int(os.environ.get("ROUNDS", 200))


def tiles():
    wall = open(IMG + "tiles.svg").read()
    found = re.findall(r'<svg x="[\d.]+" y="[\d.]+"[^>]*>(.*?)</svg>', wall, re.S)
    return [f'<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 100 100">{t}</svg>' for t in found[:16]]


def digits():
    font = TTFont(ROOT + "/public/assets/fonts/poppins-extrabold.woff2")
    glyphs, cmap, out = font.getGlyphSet(), font.getBestCmap(), {}
    for n in "123":
        g = glyphs[cmap[ord(n)]]
        b = BoundsPen(glyphs)
        g.draw(b)
        k = 100 / (b.bounds[3] - b.bounds[1])
        p = SVGPathPen(glyphs, lambda v: f"{v:.2f}")
        g.draw(TransformPen(p, (k, 0, 0, -k, 0, 0)))
        out[n] = p.getCommands()
    return out


w, h = round(W * ZOOM), round(H * ZOOM)
data = {"tiles": tiles(), "digits": digits(), "cells": CELLS, "w": w, "h": h, "rounds": ROUNDS}
with tempfile.TemporaryDirectory() as tmp:
    os.symlink(THREE, tmp + "/three")
    page = open(ROOT + "/tools/results-blocks.html").read().replace("THREE/", "./three/").replace("DATA;", json.dumps(data) + ";")
    open(tmp + "/page.html", "w").write(page)
    subprocess.run([CHROME, "--headless=new", "--hide-scrollbars", f"--window-size={w * len(CELLS)},{h}", "--timeout=100000", "--virtual-time-budget=60000", "--allow-file-access-from-files",
                    "--default-background-color=00000000", f"--user-data-dir={tmp}/chrome", f"--screenshot={tmp}/shot.png", f"file://{tmp}/page.html"], check=True, stderr=None if "-v" in sys.argv else subprocess.DEVNULL)
    sheet = Image.open(tmp + "/shot.png").convert("RGBA")
# the shadow fades out before the picture ends
fade = Image.new("L", (w, 1))
fade.putdata([round(255 * min(1, x / (150 * ZOOM), (w - 1 - x) / (150 * ZOOM))) for x in range(w)])
fade = fade.resize((w, h))
end = Image.new("L", (1, h))
end.putdata([round(255 * min(1, (h - 1 - y) / (110 * ZOOM))) for y in range(h)])
fade = ImageChops.multiply(fade, end.resize((w, h)))
for i, name in enumerate(CELLS):
    im = sheet.crop((i * w, 0, (i + 1) * w, h))
    im.putalpha(ImageChops.multiply(im.getchannel("A"), fade))
    if i > 2:
        im = im.crop((0, h - round(480 * ZOOM), w, h))  # a single block needs no sky
    im.save(f"{IMG}{'tower' if i < 3 else 'block'}-{i % 3 + 1}.webp", quality=90, method=6)
print(sheet.size, sheet.getbbox())
