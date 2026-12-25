"""Make the A4 letterhead in the tile style, in print/letterhead/: a PDF for a press (3 mm bleed), an A4 PDF, a JPG and a Word file to type in.
Each comes plain, and "signed" with the signatures and seal from print/signatures/.

Usage:  python tools/build_letterhead.py
Needs:  the same as tools/build_tiles.py, and pip install python-docx
"""
import io, os, re, subprocess, sys, tempfile
import pymupdf, uharfbuzz as hb
from PIL import Image
from docx import Document
from docx.enum.text import WD_TAB_ALIGNMENT
from docx.oxml import parse_xml
from docx.oxml.ns import qn
from docx.shared import Mm, Pt, RGBColor
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT + "/ideas"); sys.dont_write_bytecode = True
import make_more as M, make_tiles as T
FONTS, ART, OUT = ROOT + "/public/assets/fonts/", ROOT + "/ideas/art/", ROOT + "/print/letterhead/"
os.makedirs(OUT, exist_ok=True)
ORG = "KNM ചാവക്കാട് കോംപ്ലക്സ്"
PEOPLE = (("Muhammedali Thachampara", "Convener"), ("Abdul Latheef", "Chairman"))      # the names and address are on the seal and the certificate
ADDRESS = ("Chavakkad, Thrissur Dt.", "Kerala 680 506")


def font(path, **axes):
    f = TTFont(path); f.flavor = None
    if axes: f = instancer.instantiateVariableFont(f, axes)
    b = io.BytesIO(); f.save(b); return f, hb.Font(hb.Face(b.getvalue()))


def tile_letter(f, char, w, h):
    """A letter as a shape in the middle of a 100 x 100 tile."""
    glyphs = f.getGlyphSet(); g = glyphs[f.getBestCmap()[ord(char)]]
    b = BoundsPen(glyphs); g.draw(b); x0, y0, x1, y1 = b.bounds; k = min(w / (x1 - x0), h / (y1 - y0)); pen = SVGPathPen(glyphs)
    g.draw(TransformPen(pen, (k, 0, 0, -k, 50 - k * (x0 + x1) / 2, 50 + k * (y0 + y1) / 2))); return f'<path d="{pen.getCommands()}" fill="@F"/>'


arabic = TTFont(ART + "Lalezar-Regular.ttf")
M.ICON.update({k: tile_letter(arabic, c, 72, 74) for k, c in M.ARABIC.items()})
M.ICON["letter"] = tile_letter(TTFont(ROOT + "/ideas/art/dhikk-extrabold.woff2"), "അ", 68, 68)
T.NAMES = [n for n in T.NAMES if n not in ("note", "star")]                              # no music note or stars
T.SHAPES = [s for s in T.SHAPES[:5]]
LATIN = {500: font(FONTS + "poppins-medium.woff2"), 600: font(FONTS + "poppins-semibold.woff2")}
MALAYALAM = font(FONTS + "anek-sc-ml.woff2", wght=500)


def said(x, y, size, weight, color, t, back=0):
    """Words as shapes, in css px, on the baseline y; they start at x (back=1: end at x)."""
    at = 0; out = ""
    for run in re.findall(r"[\u0d00-\u0d7f\u200c\u200d]+(?: +(?=[\u0d00-\u0d7f]))?|[^\u0d00-\u0d7f]+", t):
        f, face = MALAYALAM if re.search(r"[\u0d00-\u0d7f]", run) else LATIN[weight]
        k = size / f["head"].unitsPerEm; glyphs = f.getGlyphSet(); names = f.getGlyphOrder()
        b = hb.Buffer(); b.add_str(run); b.guess_segment_properties(); hb.shape(face, b)
        for g, p in zip(b.glyph_infos, b.glyph_positions):
            assert g.codepoint, f"no letter for part of {run!r}"
            pen = SVGPathPen(glyphs, ntos=lambda v: f"{v:.3f}".rstrip("0").rstrip("."))
            glyphs[names[g.codepoint]].draw(TransformPen(pen, (k, 0, 0, -k, at + p.x_offset * k, -p.y_offset * k))); out += pen.getCommands(); at += p.x_advance * k
    return f'<path transform="translate({x - at * back:.3f} {y})" fill="{color}" d="{out}"/>'


W, H, B, U, L = 794, 1123, 12, 794 / 14, 66                                             # css px: page, bleed, tile, left edge of the words
corner = T.field([(10, 0), (11, 0), (12, 0), (13, 0), (12, 1), (13, 1), (13, 2)], U, seed=5, first=("mic", "mosque", "letter", "book"))
band = T.field([(x, 0) for x in range(14)], U, oy=H - U, seed=11, first=("pencil", "ain", "palette", "book", "qaf", "flower", "idea"))
copies = "".join(f'<use href="#f" transform="translate({x} {y}) scale({a} {b})"/>' for x, a in ((0, 1), (1, -1), (2 * W - 1, -1)) for y, b in ((0, 1), (1, -1), (2 * H - 1, -1)) if (a, b) != (1, 1))
foot = H - U - 41
words = f"""<image href="file://{ART}logos.png" x="{L}" y="46" width="310"/>{said(L, 121, 20, 500, M.INK, ORG)}<image href="file://{ART}title.png" x="{L - 1}" y="132" width="246"/>"""
rule = lambda y: f'<rect x="{L}" y="{y}" width="{W - 2 * L}" height=".6" fill="#8a847b"/>'
plain = rule(foot - 18)
for x, (a, b), back in ((L, PEOPLE[0], 0), (L + 236, PEOPLE[1], 0), (W - L, ADDRESS, 1)):
    plain += said(x, foot + 5, 12, 600, M.INK, a, back) + said(x, foot + 22, 11, 500, M.SOFT, b, back)
# signed: Convener, seal and Chairman in one row above the address
SIGN = ROOT + "/print/signatures/"
signed = rule(1031) + said(W / 2, 1052, 11.5, 500, M.SOFT, ", ".join(ADDRESS), .5) + f'<image href="file://{SIGN}seal.png" x="{W / 2 - 52}" y="908" width="104" height="104"/>'
for x, (a, b), pic in ((L + 90, PEOPLE[0], "convener"), (W - L - 90, PEOPLE[1], "chairman")):
    signed += f'<image href="file://{SIGN}{pic}.png" x="{x - 80}" y="898" width="160" height="77" preserveAspectRatio="xMidYMax meet"/>' + said(x, 994, 12, 600, M.INK, a, .5) + said(x, 1011, 11, 500, M.SOFT, b, .5)
labels = said(L, 236, 13, 500, M.SOFT, "Ref:") + said(W - L - 130, 236, 13, 500, M.SOFT, "Date:")


def pdf(extra, path):
    page = f"""<!doctype html><meta charset=utf-8><style>@page{{size:{W + 2 * B}px {H + 2 * B}px;margin:0}} *{{margin:0}} svg{{display:block}}</style>
<svg width="{W + 2 * B}" height="{H + 2 * B}" viewBox="{-B} {-B} {W + 2 * B} {H + 2 * B}"><defs><g id="f">{corner}{band}</g></defs>{copies}<use href="#f"/>{words}{extra}</svg>"""
    with tempfile.TemporaryDirectory() as tmp:
        open(tmp + "/p.html", "w").write(page)
        subprocess.run([M.CHROME, "--headless=new", "--no-pdf-header-footer", "--virtual-time-budget=3000", "--allow-file-access-from-files", f"--user-data-dir={tmp}/c", f"--print-to-pdf={path}", f"file://{tmp}/p.html"], check=True, stderr=subprocess.DEVNULL)


b, A4 = B * .75, (595.28, 841.89)
def cut(p): h = p.mediabox.height; p.set_mediabox(pymupdf.Rect(b, h - b - A4[1], b + A4[0], h - b))
def picture(p, dpi): x = p.get_pixmap(dpi=dpi); return Image.frombytes("RGB", (x.width, x.height), x.samples)


def make(title, extra, bottom):
    with tempfile.TemporaryDirectory() as tmp:
        pdf(labels + extra, tmp + "/p.pdf"); pdf(extra, tmp + "/w.pdf")
        for name, bleed in ((title + " - press with bleed", True), (title + " - A4", False)):
            d = pymupdf.open(tmp + "/p.pdf"); assert len(d) == 1, len(d)
            if bleed: d[0].set_trimbox(pymupdf.Rect(b, b, b + A4[0], b + A4[1]))
            else: cut(d[0]); picture(d[0], 300).save(OUT + title + " - A4.jpg", quality=96, subsampling=0, dpi=(300, 300), optimize=True)
            d.set_metadata({"title": name}); d.save(OUT + name + ".pdf", garbage=4, deflate=True)
        d = pymupdf.open(tmp + "/w.pdf"); cut(d[0]); picture(d[0], 300).save(tmp + "/back.png", dpi=(300, 300), optimize=True)

        # Word: the artwork stands behind the words on every page (it is in the header), and only the letter is typed
        doc = Document(); s = doc.sections[0]
        s.page_width, s.page_height, s.left_margin, s.right_margin, s.top_margin, s.bottom_margin = Mm(210), Mm(297), Mm(17.5), Mm(17.5), Mm(57), Mm(bottom)
        s.header_distance = s.footer_distance = Mm(5)
        run = s.header.paragraphs[0].add_run(); run.add_picture(tmp + "/back.png", Mm(210), Mm(297)); inline = run._r.find(".//" + qn("wp:inline"))
        anchor = parse_xml('<wp:anchor xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="1" behindDoc="1" locked="1" layoutInCell="1" allowOverlap="1">'
            '<wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionH><wp:positionV relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionV></wp:anchor>')
        kids = {k.tag: k for k in inline}; anchor.append(kids[qn("wp:extent")]); anchor.append(parse_xml('<wp:wrapNone xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"/>'))
        for t in ("wp:docPr", "wp:cNvGraphicFramePr", "a:graphic"): anchor.append(kids[qn(t)])
        anchor.find(qn("wp:docPr")).set("descr", "Letterhead of KNM Chavakkad Complex Madrasa Sargamela"); inline.getparent().replace(inline, anchor)
        n = doc.styles["Normal"]; n.font.name, n.font.size = "Calibri", Pt(11.5); n.element.rPr.rFonts.set(qn("w:cs"), "Nirmala UI"); n.paragraph_format.space_after = Pt(8); n.paragraph_format.line_spacing = 1.2
        p = doc.add_paragraph(); p.paragraph_format.tab_stops.add_tab_stop(Mm(132), WD_TAB_ALIGNMENT.LEFT); p.paragraph_format.space_after = Pt(18)
        r = p.add_run("Ref: \tDate: "); r.font.color.rgb = RGBColor(0x67, 0x60, 0x5D)
        doc.add_paragraph("Type your letter here."); doc.core_properties.title = "Letterhead"; doc.core_properties.author = ""; doc.core_properties.comments = ""
        doc.save(OUT + title + " - Word.docx")


make("Letterhead", plain, 36)
make("Letterhead signed", signed, 63)
