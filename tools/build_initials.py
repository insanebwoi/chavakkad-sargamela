"""Make the letters at the bottom of the public pages.

Usage:  python tools/build_initials.py
Needs:  pip install fonttools brotli; Impact (it comes with Mac and Windows); Montserrat Medium and ExtraBold
        in ~/Library/Fonts (set MONTSERRAT to another folder if needed)

Makes public/assets/img/initials.svg: KNM, ISM, MSM, MGM and MGM SW as shapes drawn from Impact. Impact itself may not
be put on a website, and phones do not have it. Prints the sizes that index.html and poster.html use.
Makes public/assets/fonts/montserrat-*.woff2: Montserrat (SIL Open Font License), only the Latin letters.
"""
import os
from fontTools import subset
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMPACT = os.environ.get("IMPACT", "/System/Library/Fonts/Supplemental/Impact.ttf")
MONTSERRAT = os.environ.get("MONTSERRAT", os.path.expanduser("~/Library/Fonts"))
HIGH, GAP = 100, 3  # the letters are 100 high; a little air between them

font = TTFont(IMPACT)
glyphs, cmap = font.getGlyphSet(), font.getBestCmap()
box = BoundsPen(glyphs)
glyphs[cmap[ord("M")]].draw(box)
k = HIGH / box.bounds[3]
symbols = []
for word in ("KNM", "ISM", "MSM", "MGM", "MGM SW"):
    pen, x, left, right = SVGPathPen(glyphs, ntos=lambda n: f"{n:.1f}".rstrip("0").rstrip(".")), 0, None, 0
    for ch in word:
        g = glyphs[cmap[ord(ch)]]
        b = BoundsPen(glyphs)
        g.draw(b)
        if b.bounds:
            left = b.bounds[0] * k if left is None else left
            g.draw(TransformPen(pen, (k, 0, 0, -k, x - left, HIGH)))
            right = x - left + b.bounds[2] * k
        x += g.width * k + GAP
    name = word.lower().replace(" ", "-")
    symbols.append(f'<path id="{name}" d="{pen.getCommands()}"/>')
    print(f'{name}: viewBox="0 -2 {right:.0f} {HIGH + 4}"')  # S and G are a little taller than M
with open(ROOT + "/public/assets/img/initials.svg", "w") as f:
    f.write('<svg xmlns="http://www.w3.org/2000/svg">' + "".join(symbols) + "</svg>\n")

for name, file in (("medium", "Montserrat-Medium.otf"), ("extrabold", "Montserrat-ExtraBold.ttf")):
    opt = subset.Options(flavor="woff2", layout_features=["kern", "liga", "mark"], name_IDs=[0, 1, 2, 3, 4, 5, 6, 13, 14], hinting=False)
    f = subset.load_font(os.path.join(MONTSERRAT, file), opt)
    s = subset.Subsetter(opt)
    s.populate(unicodes=[*range(0x20, 0x7F), 0xA0, 0xA9, 0xB7, 0x2013, 0x2019, 0x2026])
    s.subset(f)
    out = f"{ROOT}/public/assets/fonts/montserrat-{name}.woff2"
    subset.save_font(f, out, opt)
    print(name, os.path.getsize(out), "bytes")
