"""Rebuild the certificate background from the designer's PDF.

Usage:  python tools/build_template.py "<Kaipamangalam Certificate.pdf>" public/assets/img
Needs:  pip install pymupdf pillow

Every part of the PDF is its own group, so parts are removed exactly, with nothing else touched:
the complex's name, the five dotted rows (the website writes those), and Kaipamangalam's two
signatures and seal (each complex adds its own in the admin panel).
"""
import io, sys, pymupdf
from PIL import Image

src, out = sys.argv[1], sys.argv[2].rstrip("/")
ROWS = ["R113", "R111", "R109", "R107", "R105"]
COMPLEX, SEAL, MERIT = "R93", "R42", "R99"
SIGNATURE_PX = (720, 1280)          # the two signatures share one picture of this size


def cleaned(extra=(), clear=False):
    doc = pymupdf.open(src)
    page = doc[0]
    names = {x[1]: x[0] for x in page.get_xobjects()}
    for n in [*ROWS, COMPLEX, SEAL, *extra]:
        doc.update_stream(names[n], b" ")
    for im in page.get_images(full=True):
        if (im[2], im[3]) == SIGNATURE_PX:
            page.delete_image(im[0])
    if clear:                        # drop the white page fill, for see-through crops
        x = page.get_contents()[0]
        doc.update_stream(x, doc.xref_stream(x).replace(b"0 0 8422.5 5955 re\nf\n", b""))
    return doc


doc = cleaned()
page = doc[0]
m = pymupdf.Matrix(300 / 72, 300 / 72)
pix = page.get_pixmap(matrix=m, alpha=False)
im = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
im.save(f"{out}/base-300dpi.jpg", quality=92, subsampling=0, optimize=True)
im.resize((1684, 1191), Image.LANCZOS).save(f"{out}/base-preview.webp", quality=90)
print("base", im.size)

clear = cleaned([MERIT], clear=True)[0]
for name, box, width in [("title", (344, 154, 760, 260), 1100), ("logos", (343, 56, 742, 122), 900)]:
    r = pymupdf.Rect(*box)
    k = width / r.width
    p = clear.get_pixmap(matrix=pymupdf.Matrix(k, k), clip=r, alpha=True)
    c = Image.open(io.BytesIO(p.tobytes("png"))).convert("RGBA")
    c.save(f"{out}/{name}.webp", quality=92)
    print(name, c.size, "corner alpha", c.getpixel((2, 2))[3])
