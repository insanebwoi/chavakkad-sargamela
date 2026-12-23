"""The feast poster in every size: python ideas/make_event_final.py -> ideas/event/final/ (poster, WhatsApp status, Instagram, A3 PDF)"""
import math, os, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from make import BASE, CHROME, HERE
from make_more import BLUE, CREAM, GREEN, LETTERS, PINK, PURPLE, RED, SKY, YELLOW, chrome, icon
from make_tiles import field
from make_event_best import DAY, MONTH, W, X, head, words
FIT = """<script>addEventListener('load',()=>document.fonts.load('90px Dhikk','ഞ').then(()=>document.fonts.ready).then(()=>document.querySelectorAll('[data-w]').forEach(e=>{for(let i=0;i<2;i++)e.style.fontSize=parseFloat(getComputedStyle(e).fontSize)*e.dataset.w/e.offsetWidth+'px'})))</script>"""
FOOD = [("mic", BLUE), ("ain", GREEN), ("palette", RED), ("book", SKY), ("note", PINK), ("letter", RED), ("pencil", GREEN), ("quiz", PURPLE)]
CLOTH = ("star", "qaf", "idea", "mosque", "noon", "nib", "jeem", "speech", "dad", "flower")


def feast(H, y, top, bottom, k, foot, seed):
    """y: top of the logos; top and bottom: the tile cloth; k: size of the plate; foot: distances of the four lines below the cloth"""
    cx, cy, n = 540, (top + bottom) / 2 - 6, round((bottom - top) / 135)
    s, t = W / 8, (bottom - top) / n
    near = lambda a, b, c: max(a - c, 0, c - b)
    cells = [(i, j) for i in range(8) for j in range(n)]
    cut = {(i, j) for i, j in cells if math.hypot(near(i * s, i * s + s, cx), near(top + j * t, top + j * t + t, cy)) < 428 * k or (j == n - 1 and 0 < i < 7)}
    rim = "".join(f'<path d="M0-404L13-384L-13-384Z" fill="{(RED, BLUE, GREEN)[i % 3]}" transform="rotate({i * 6})"/>' for i in range(60))
    bowls = ""
    for i, (name, c) in enumerate(FOOD):
        a = math.radians(i * 45 - 90)
        bowls += f'<g transform="translate({281 * math.cos(a):.1f} {281 * math.sin(a):.1f})"><circle cy=7 r=100 fill="#2a1d10" opacity=.13 /><circle r=97 fill="#fff"/><circle r=87 fill="{c}"/><path d="M-76 0A76 76 0 0 1 0-76" fill=none stroke="#fff" stroke-width=5 stroke-linecap=round opacity=.45 /><g transform="translate(-56 -56) scale(1.12)">{icon(name, CREAM, YELLOW, c)}</g></g>'
    pill = 124 * (.55 + .45 * k)
    return BASE.replace("url(art/", "url(../../art/") + LETTERS + f"""<style>body{{width:{W}px;height:{H}px;background:#fff;print-color-adjust:exact}}</style>{head(y).replace('src=../art', 'src=../../art')}
<svg style="left:0;top:0" width={W} height={H}>{field(cells, s, 0, top, seed=seed, t=t, plain=cut, first=CLOTH)}<g transform="translate({cx} {cy}) scale({k})"><circle cy=12 r=434 fill="#1a1030" opacity=.22 /><circle r=428 fill="#fffaf0"/><circle r=410 fill=none stroke="{YELLOW}" stroke-width=7 />{rim}{bowls}<circle r=176 fill="{YELLOW}"/>
<text y=30 text-anchor=middle font-family=Poppins font-weight=800 font-size=204 fill="{RED}">27</text></g></svg>
{words(cy + 56 * k, MONTH, 39 * k, BLUE, 'Anek', mid=True, weight=800)}{words(cy + 101 * k, DAY, 44 * k, BLUE, 'Anek', mid=True, weight=800)}
<div style="left:0;top:{bottom}px;width:{W}px;height:{H - bottom + 2}px;background:{BLUE}"></div>
<div style="left:50%;translate:-50%;top:{bottom - pill * .47}px;width:{pill * 5.65}px;height:{pill}px;background:{RED};border-radius:{pill / 2}px"></div>{words(bottom - pill * .21, 'സർഗ വിരുന്ന്', pill * .68, '#fff', mid=True)}
{words(bottom + foot[0], 'വേദി', 32, YELLOW, 'Anek')}{words(bottom + foot[1], 'സലഫി മദ്രസ്സ, അഞ്ചങ്ങാടി', 90, '#fff', fit=940)}{words(bottom + foot[2], 'രാവിലെ 8.00 മുതൽ വൈകിട്ട് 5.00 വരെ', 50, '#fff', 'Anek', fit=940)}{words(bottom + foot[3], 'ഏവർക്കും സ്വാഗതം', 42, YELLOW, 'Anek')}{FIT}"""


SIZES = {"poster": (1800, 50, 492, 1387, 1, (88, 132, 252, 336), 14), "whatsapp-status": (1920, 104, 548, 1424, .98, (88, 132, 252, 336), 3), "instagram": (1350, 26, 460, 998, .605, (62, 102, 212, 288), 5), "print-a3": (1527, 44, 486, 1112, .7, (74, 116, 232, 308), 9)}


def make(name):
    page = feast(*SIZES[name]); out = f"{HERE}/event/final/{name}"
    if name != "print-a3":
        chrome(page, out + ".png", W, SIZES[name][0], 2)
    else:                                      # the same page at exact A3 size, sharp at any zoom
        k = 297 / 25.4 * 96 / W
        page = page.replace("<img src=../../art/logos.png", '<div style="inset:0;transform:scale(%f);transform-origin:0 0;width:1080px;height:1527px;overflow:hidden"><img src=../../art/logos.png' % k, 1).replace("body>*,.abs{", "body>*,body>div>*,.abs{") + "<style>@page{size:297mm 420mm;margin:0}body{width:297mm!important;height:419.8mm!important}</style>"
        open(out + ".html", "w").write(page)
        with tempfile.TemporaryDirectory() as tmp:
            subprocess.run([CHROME, "--headless=new", "--allow-file-access-from-files", "--virtual-time-budget=6000", "--no-pdf-header-footer", f"--user-data-dir={tmp}", f"--print-to-pdf={out}.pdf", "file://" + out + ".html"], check=True, stderr=subprocess.DEVNULL)
        os.remove(out + ".html")


if __name__ == "__main__":
    with ThreadPoolExecutor(3) as ex:
        list(ex.map(make, sys.argv[1:] or SIZES))
