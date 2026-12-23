"""Event poster for the Chavakkad Sargamela, with the date built from tiles: python ideas/make_event_poster.py -> ideas/event/sargamela-poster.png"""
from make import BASE, HERE
from make_more import BLUE, INK, LETTERS, RED, YELLOW, chrome
from make_tiles import ART, field
W, H, X, S = 1080, 1800, 70, 940 / 7
TWO, SEVEN = ["XXX", "..X", "XXX", "X..", "XXX"], ["XXX", "..X", "..X", "..X", "..X"]
cells = [(x + ox, y) for ox, g in ((0, TWO), (4, SEVEN)) for y, row in enumerate(g) for x, c in enumerate(row) if c == "X"]
TOP = 540                                   # top of the big 27
P = TOP + 5 * S + 60                        # top of the blue panel
hollow = X + 4 * S                          # the empty part of the 7 holds the month, year and day


def t(x, y, text, size, color, font="Dhikk", w=None, extra=""):
    fit = f" data-w={w}" if w else ""
    return f'<div{fit} style="left:{x}px;top:{y:.0f}px;white-space:nowrap;font:{font if " " in font else "400"} {size}px/1 {"Poppins,Anek" if " " in font else font};color:{color};{extra}">{text}</div>'


tiles = field(cells, S, X, TOP, seed=5, first=("mic", "ain", "book", "letter", "mosque", "palette", "qaf", "note", "pencil"))
html = BASE.replace("url(art/", "url(../art/") + LETTERS + f"""<style>body{{width:{W}px;height:{H}px;background:#fff}}</style>
<img src={ART}logos.png style="left:{X}px;top:62px;width:800px;clip-path:inset(0 43% 0 0)"><img src={ART}logos.png style="left:{X + 940 - 592}px;top:62px;width:800px;clip-path:inset(0 25.5% 0 58%)">
<div style="left:{X}px;top:212px;font:600 50px/1 Anek;color:{INK};white-space:nowrap">ചാവക്കാട് മണ്ഡലം</div>
<img src={ART}title.png style="left:{X}px;top:270px;width:940px">
<svg style="left:0;top:0" width={W} height={H}>{tiles}</svg>
{t(hollow, TOP + S * 1.94, 'ഡിസംബർ', 90, BLUE, w=2 * S - 30)}
<div data-w={2 * S - 30:.0f} style="left:{hollow:.0f}px;top:{TOP + S * 2.69:.0f}px;font:800 110px/1 Poppins;color:{RED};white-space:nowrap">2026</div>
{t(hollow, TOP + S * 3.69, 'ഞായർ', 90, BLUE, w=2 * S - 30)}
<div style="left:0;top:{P:.0f}px;width:{W}px;height:{H - P:.0f}px;background:{BLUE}"></div>
<div style="left:{X}px;top:{P + 52:.0f}px;font:600 34px/1 Anek;color:{YELLOW}">വേദി</div>
{t(X, P + 104, 'സലഫി മദ്രസ്സ, അഞ്ചങ്ങാടി', 90, '#fff', w=940)}
<div data-w=940 style="left:{X}px;top:{P + 238:.0f}px;font:600 56px/1.1 Anek;color:#fff;white-space:nowrap">രാവിലെ 8.00 മുതൽ വൈകിട്ട് 5.00 വരെ</div>
<div style="left:0;top:{H - 152}px;width:{W}px;height:152px;background:{YELLOW}"></div>
{t(X, H - 112, 'സർഗ വിരുന്ന്', 76, RED)}
<div style="right:{X}px;top:{H - 98}px;font:600 46px/1 Anek;color:{BLUE};white-space:nowrap">ഏവർക്കും സ്വാഗതം</div>
<script>addEventListener('load',()=>document.fonts.load('90px Dhikk','ഞ').then(()=>document.fonts.ready).then(()=>document.querySelectorAll('[data-w]').forEach(e=>{{const f=parseFloat(getComputedStyle(e).fontSize);e.style.fontSize=f*e.dataset.w/e.getBoundingClientRect().width+'px'}})))</script>"""
if __name__ == "__main__":
    chrome(html, f"{HERE}/event/sargamela-poster.png", W, H, 2)
