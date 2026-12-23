"""Draw the backgrounds and result numerals of the "Poster" certificate (from the Palakkad winner poster).

Usage:  python tools/build_poster_certificate.py public/assets/img
Needs:  pip install pillow, and Google Chrome (set CHROME if it is somewhere else)

Makes poster-<gold|green|blue>-300dpi.jpg and -preview.webp, and numeral-<1|2|3|A|B|C>.webp.
The artwork is in ideas/art. Words that change are written by public/js/cert-render.js.
"""
import os, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageFilter

out = sys.argv[1].rstrip("/")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = ROOT + "/ideas/art/"
CHROME = os.environ.get("CHROME", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
TONES = {"gold": "#b07a16", "green": "#32620e", "blue": "#2468d8"}


def sharp(name, tmp):
    """The handwriting is one flat colour and small: enlarge it and firm up its edge."""
    im = Image.open(ART + name).convert("RGBA")
    a = im.getchannel("A")
    solid = max(im.getcolors(im.width * im.height), key=lambda c: (c[1][3] > 250) * c[0])[1][:3]
    a = a.resize((im.width * 4, im.height * 4), Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.6))
    a = a.point(lambda v: max(0, min(255, round((v - 128) * 2.6 + 128))))
    a.paste(0, (0, int(a.height * .78), a.width, a.height))   # a stray dot below the words
    big = Image.new("RGBA", a.size, solid + (0,))
    big.putalpha(a)
    big.save(f"{tmp}/{name}")


def background(tone):
    with tempfile.TemporaryDirectory() as tmp:
        for n in (f"cheer_{tone}.png", "cheer_grey.png"):
            sharp(n, tmp)
        page = f"""<!doctype html><meta charset=utf-8><style>
@font-face{{font-family:Dhikk;src:url("file://{ROOT}/public/assets/fonts/dhikk-extrabold.woff2")}}
@font-face{{font-family:Poppins;font-weight:600;src:url("file://{ROOT}/public/assets/fonts/poppins-semibold.woff2")}}
@font-face{{font-family:Poppins;font-weight:500;src:url("file://{ROOT}/public/assets/fonts/poppins-medium.woff2")}}
*{{margin:0;box-sizing:border-box}} html{{overflow:hidden;background:#fff}}
body{{width:1123px;height:794px;position:relative;overflow:hidden;transform-origin:0 0;transform:scale({1755 / 1123},{1241 / 794});color:#231f20;font:500 14px/1.3 Poppins}}
body>*{{position:absolute}} .sign{{border-top:1px solid;width:190px;top:694px;padding-top:7px;text-align:center}} .cheer{{left:742px;top:552px;width:262px}}</style><body>
<img src="{ART}silk.png" style="left:-60px;top:-330px;width:1300px;opacity:.8"><img src="{ART}silk.png" style="left:-90px;top:420px;width:1320px;transform:scaleY(-1);opacity:.9">
<img src="{ART}ribbon_{tone}.png" style="left:-318px;top:-156px;width:800px"><img src="{ART}ribbon_{tone}.png" style="left:641px;top:225px;width:800px;transform:rotate(180deg)">
<img src="{ART}logos.png" style="left:190px;top:62px;width:372px;mix-blend-mode:multiply">
<div style="left:188px;top:188px;font:84px/1 Dhikk;white-space:nowrap;color:{TONES[tone]}">മദ്റസ സർഗമേള</div>
<div style="left:190px;top:286px;font-size:25px;font-weight:600">Certificate of Merit</div>
<img src="{ART}pen.png" style="left:856px;top:-62px;width:182px">
<svg style="left:0;top:0" width=1123 height=794 fill=none stroke="#7a4a10" stroke-linecap=round><path stroke-width=2.4 d="M902 344C868 356 838 330 800 334C770 337 800 352 776 356C744 361 716 346 690 354"/><path stroke-width=1.6 d="M902 344C950 330 960 250 1010 236C1050 226 1062 262 1034 274"/></svg>
<img class=cheer src="cheer_{tone}.png"><img class=cheer src="cheer_grey.png">
<div class=sign style="left:190px">General Convenor</div><div class=sign style="left:500px">Chairman</div>"""
        open(tmp + "/page.html", "w").write(page)
        subprocess.run([CHROME, "--headless=new", "--hide-scrollbars", "--force-device-scale-factor=2", "--window-size=1755,1241", "--virtual-time-budget=4000",
                        "--allow-file-access-from-files", f"--user-data-dir={tmp}/chrome", f"--screenshot={tmp}/shot.png", f"file://{tmp}/page.html"], check=True, stderr=subprocess.DEVNULL)
        im = Image.open(tmp + "/shot.png").convert("RGB")
    im.save(f"{out}/poster-{tone}-300dpi.jpg", quality=93, subsampling=0, optimize=True, dpi=(300, 300))
    im.resize((1684, 1191), Image.LANCZOS).save(f"{out}/poster-{tone}-preview.webp", quality=90)
    return tone, im.size


with ThreadPoolExecutor(3) as ex:
    print(*ex.map(background, TONES))
for n in "123ABC":
    im = Image.open(f"{ART}m{n}.png").convert("RGBA")
    im.save(f"{out}/numeral-{n}.webp", quality=92, method=6)
