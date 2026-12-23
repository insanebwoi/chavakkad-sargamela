"""Make the tile artwork: the Tiles certificate, the pattern on the website, the small icon and the number font.

Usage:  python tools/build_tiles.py [--qr]      (--qr keeps the corner for the QR code in the files for the press)
Needs:  pip install pillow fonttools brotli pymupdf uharfbuzz, Node, and Google Chrome (set CHROME if it is somewhere else)

Makes public/assets/img/tiles-300dpi.jpg, tiles-preview.webp, the same two as tiles-qr with the corner for the QR code, tiles.svg, favicon.svg and
public/assets/fonts/poppins-extrabold.woff2 (only 1st 2nd 3rd A B C), and the empty certificate for a press in print/. The tiles come from ideas/make_more.py and
ideas/make_tiles.py. Words that change, the number and the QR code are placed by public/js/cert-render.js.
"""
import io, os, re, subprocess, sys, tempfile
import pymupdf, uharfbuzz as hb
from PIL import Image
from fontTools import subset
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
QR = "--qr" in sys.argv; sys.argv = [a for a in sys.argv if a != "--qr"]
sys.path.insert(0, ROOT + "/ideas"); sys.dont_write_bytecode = True
import make_more as M, make_tiles as T
IMG, FONTS, ART = ROOT + "/public/assets/img/", ROOT + "/public/assets/fonts/", ROOT + "/ideas/art/"


def outline(font, char, w, h):
    """A letter as a shape in the middle of a 100 × 100 tile, so no font has to be loaded."""
    glyphs = font.getGlyphSet(); g = glyphs[font.getBestCmap()[ord(char)]]
    b = BoundsPen(glyphs); g.draw(b); x0, y0, x1, y1 = b.bounds; k = min(w / (x1 - x0), h / (y1 - y0))
    pen = SVGPathPen(glyphs, ntos=lambda v: f"{v:.1f}".rstrip("0").rstrip("."))
    g.draw(TransformPen(pen, (k, 0, 0, -k, 50 - k * (x0 + x1) / 2, 50 + k * (y0 + y1) / 2)))
    return f'<path d="{pen.getCommands()}" fill="@F"/>'


arabic = TTFont(ART + "Lalezar-Regular.ttf")
M.ICON.update({k: outline(arabic, c, 72, 74) for k, c in M.ARABIC.items()})
M.ICON["letter"] = outline(TTFont(FONTS + "dhikk-extrabold.woff2"), "അ", 68, 68)
xml = lambda s: re.sub(r'(\s[\w-]+)=([^\s"\'>/]+)', r'\1="\2"', s)      # HTML lets quotes be left out; an SVG file does not

T.NAMES = [n for n in T.NAMES if n not in ("note", "star")]      # no music note or stars on the site or the certificate
T.SHAPES = [s for s in T.SHAPES if s != T.STAR4]
# the website: 8 × 8 tiles that repeat without a seam; a phone shows the first two rows
wall = T.field([(x, y) for x in range(8) for y in range(8)], 100, seed=26, wrap=(8, 8), first=("mic", "letter", "book", "ain", "palette", "mosque", "qaf", "flower"))
open(IMG + "tiles.svg", "w").write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800">{xml(wall)}</svg>')
open(IMG + "favicon.svg", "w").write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="18" fill="{M.BLUE}"/>{M.icon("letter", M.CREAM, M.YELLOW, M.BLUE)}</svg>')

# the certificate: the frame with a yellow corner for the number and a blue one for the QR code
sign = lambda x: f'<div style="left:{x}px;top:634px;width:216px;border-top:1px solid"></div>'
for name, qr in (("tiles", False), ("tiles-qr", True)):
    page = f"""<!doctype html><meta charset=utf-8><style>@font-face{{font-family:Poppins;font-weight:600;src:url("file://{FONTS}poppins-semibold.woff2")}}@font-face{{font-family:Poppins;font-weight:500;src:url("file://{FONTS}poppins-medium.woff2")}}
*{{margin:0;box-sizing:border-box}} html{{overflow:hidden;background:#fff}} body{{width:1123px;height:794px;position:relative;overflow:hidden;transform-origin:0 0;transform:scale({1755 / 1123},{1241 / 794});color:{M.INK};font:500 14px/1.3 Poppins}} body>*{{position:absolute}}</style><body>
<svg style="left:0;top:0" width=1123 height=794>{M.frame(number=False, qr=qr)}</svg><img src="file://{ART}logos.png" style="left:384px;top:100px;width:356px"><img src="file://{ART}title.png" style="left:334px;top:204px;width:456px">
<div style="left:0;width:1123px;text-align:center;top:314px;font-size:22px;font-weight:600">CERTIFICATE OF MERIT</div>{sign(208)}{sign(699)}"""
    with tempfile.TemporaryDirectory() as tmp:
        open(tmp + "/t.html", "w").write(page)
        subprocess.run([M.chrome.__globals__["CHROME"], "--headless=new", "--hide-scrollbars", "--force-device-scale-factor=2", "--window-size=1755,1241", "--virtual-time-budget=5000", "--allow-file-access-from-files",
                        f"--user-data-dir={tmp}/c", f"--screenshot={tmp}/t.png", f"file://{tmp}/t.html"], check=True, stderr=subprocess.DEVNULL)
        im = Image.open(tmp + "/t.png").convert("RGB")
    assert im.size == (3510, 2482), im.size
    im.save(IMG + f"{name}-300dpi.jpg", quality=90, subsampling=0, dpi=(300, 300), optimize=True)
    im.resize((1684, 1191), Image.LANCZOS).save(IMG + f"{name}-preview.webp", quality=88, method=6)

o = subset.Options(); o.flavor = "woff2"; o.layout_features = []
f = subset.load_font(sys.argv[1] if len(sys.argv) > 1 else os.path.expanduser("~/Library/Fonts/Poppins-ExtraBold.ttf"), o)
s = subset.Subsetter(o); s.populate(text="123ABCstndr"); s.subset(f); subset.save_font(f, FONTS + "poppins-extrabold.woff2", o)

# the empty certificate for a press, in sharp vector shapes: the same page with 3 mm of colour past the cut on every
# side (the tiles mirrored at the edge, half a pixel under it so that no white line shows), and the words that never change. The winner's details are printed on it later
# with Admin -> "Print details of selected". So these places must stay as they are in public/js/cert-render.js.
B, W, H = 12, 1123, 794                                                     # css px; 12 px = 9 pt = 3.2 mm
def shaper(file, **axes):
    f = TTFont(FONTS + file + ".woff2"); f.flavor = None
    if axes: f = instancer.instantiateVariableFont(f, axes)
    b = io.BytesIO(); f.save(b); return f, hb.Font(hb.Face(b.getvalue()))
LATIN = {500: shaper("poppins-medium"), 600: shaper("poppins-semibold")}
MALAYALAM = shaper("anek-sc-ml", wght=500)
def said(x, y, size, weight, color, t):
    """Words centred on x, on the baseline y (points), as shapes: a press then needs no fonts."""
    size /= .75; at = 0; out = ""
    for run in re.findall(r"[\u0d00-\u0d7f\u200c\u200d]+(?: +(?=[\u0d00-\u0d7f]))?|[^\u0d00-\u0d7f]+", t):
        f, font = MALAYALAM if re.search(r"[\u0d00-\u0d7f]", run) else LATIN[weight]
        k = size / f["head"].unitsPerEm; glyphs = f.getGlyphSet(); names = f.getGlyphOrder()
        b = hb.Buffer(); b.add_str(run); b.guess_segment_properties(); hb.shape(font, b)
        for g, p in zip(b.glyph_infos, b.glyph_positions):
            assert g.codepoint, f"no letter for part of {run!r}"
            pen = SVGPathPen(glyphs, ntos=lambda v: f"{v:.3f}".rstrip("0").rstrip("."))
            glyphs[names[g.codepoint]].draw(TransformPen(pen, (k, 0, 0, -k, at + p.x_offset * k, -p.y_offset * k))); out += pen.getCommands(); at += p.x_advance * k
    return f'<path transform="translate({x / .75 - at / 2:.3f} {y / .75:.3f})" fill="{color}" d="{out}"/>'
copies = "".join(f'<use href="#f" transform="translate({x} {y}) scale({a} {b})"/>' for x, a in ((0, 1), (1, -1), (2 * W - 1, -1)) for y, b in ((0, 1), (1, -1), (2 * H - 1, -1)) if (a, b) != (1, 1))
# signatures and seal from print/signatures, each in the same box as in cert-render.js; a missing one leaves its place empty
def picture(name, x, y, w, h, foot):
    path = f"{ROOT}/print/signatures/{name}.png"
    if not os.path.exists(path): return ""
    return f'<image href="file://{path}" x="{x / .75}" y="{y / .75}" width="{w / .75}" height="{h / .75}" preserveAspectRatio="xMidY{"Max" if foot else "Mid"} meet"/>'
signed = "".join(f'<rect x="{x}" y="634" width="216" height="1" fill="{M.INK}"/>' + said((x + 108) * .75, 490, 10.5, 600, M.INK, name) + said((x + 108) * .75, 503, 9.5, 500, M.SOFT, office)
    for x, name, office in ((208, "Muhammedali Thachampara", "Convener"), (699, "Abdul Latheef", "Chairman"))) + picture("convener", 177, 414, 120, 58, True) + picture("chairman", 545.25, 414, 120, 58, True) + picture("seal", 382.1, 422, 78, 78, False)
# very thin lines (0.25 pt, the least a press prints safely) for writing by hand if the printer fails; printed details stand just above them
# (names and details are at most 520 pt wide in cert-render.js, so they never run past the lines)
lines = "".join(f'<rect x="{160 / .75}" y="{y / .75}" width="{522 / .75}" height="{.25 / .75}" fill="#8a847b"/>'
    for y in (351.5, 384.5, 408))
page = f"""<!doctype html><meta charset=utf-8><style>
@page{{size:{W + 2 * B}px {H + 2 * B}px;margin:0}} *{{margin:0}} svg{{display:block}}</style>
<svg width="{W + 2 * B}" height="{H + 2 * B}" viewBox="{-B} {-B} {W + 2 * B} {H + 2 * B}"><defs><g id="f">{M.frame(number=False, qr=QR)}</g></defs>{copies}<use href="#f"/>
<image href="file://{ART}logos.png" x="384" y="100" width="356"/><image href="file://{ART}title.png" x="334" y="204" width="456"/>
{said(421.125, 144.5, 19.5, 500, M.INK, "KNM ചാവക്കാട് കോംപ്ലക്സ്")}{said(421.125, 292.5, 12, 500, M.SOFT, "This certificate is awarded to")}{said(60.15, 587, 8.4, 600, "#fff", "Download e-certificate") if QR else ""}
{said(421.125, 252.2, 16.5, 600, M.INK, "CERTIFICATE OF MERIT")}{lines}{signed}</svg>"""
os.makedirs(ROOT + "/print", exist_ok=True)
with tempfile.TemporaryDirectory() as tmp:
    open(tmp + "/p.html", "w").write(page)
    subprocess.run([M.chrome.__globals__["CHROME"], "--headless=new", "--no-pdf-header-footer", "--virtual-time-budget=5000", "--allow-file-access-from-files", f"--user-data-dir={tmp}/c", f"--print-to-pdf={tmp}/p.pdf", f"file://{tmp}/p.html"], check=True, stderr=subprocess.DEVNULL)
    for name, bleed in (("Sargamela certificate base - press with bleed", True), ("Sargamela certificate base - A4", False)):
        d = pymupdf.open(tmp + "/p.pdf"); assert len(d) == 1, len(d)
        p = d[0]; h = p.mediabox.height; b = B * .75; cut = pymupdf.Rect(b, h - b - 595.28, b + 841.89, h - b)
        if bleed: p.set_trimbox(pymupdf.Rect(b, b, b + 841.89, b + 595.28))
        else: p.set_mediabox(cut)
        d.set_metadata({"title": name}); d.save(f"{ROOT}/print/{name}.pdf", garbage=4, deflate=True)
