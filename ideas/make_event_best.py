"""Two event posters built on one idea each: python ideas/make_event_best.py -> ideas/event/feast.png, ideas/event/tile-mosque.png"""
import math
from concurrent.futures import ThreadPoolExecutor
from make import BASE, HERE
from make_more import BLUE, CREAM, GREEN, INK, LETTERS, PINK, PURPLE, RED, SKY, YELLOW, chrome, icon
from make_tiles import ART, field
W, H, X = 1080, 1800, 70
MONTH, DAY = "ഡിസംബർ 2026", "ഞായർ"
FIT = """<script>addEventListener('load',()=>document.fonts.load('90px Dhikk','ഞ').then(()=>document.fonts.ready).then(()=>document.querySelectorAll('[data-w]').forEach(e=>{const f=parseFloat(getComputedStyle(e).fontSize);e.style.fontSize=f*e.dataset.w/e.getBoundingClientRect().width+'px'})))</script>"""


def words(y, text, size, color, font="Dhikk", fit=None, mid=False, weight=600):
    face = f"{size}px/1 Dhikk" if font == "Dhikk" else f"{weight} {size}px/1 {font}"
    place = f"left:50%;translate:-50%" if mid else f"left:{X}px"
    return f'<div{f" data-w={fit}" if fit else ""} style="{place};top:{y}px;white-space:nowrap;font:{face};color:{color}">{text}</div>'


def head(y=50):
    return f"""<img src={ART}logos.png style="left:{X}px;top:{y}px;width:760px;clip-path:inset(0 43% 0 0)"><img src={ART}logos.png style="left:{X + 940 - 563}px;top:{y}px;width:760px;clip-path:inset(0 25.5% 0 58%)">
{words(y + 142, 'ചാവക്കാട് മണ്ഡലം', 46, INK, 'Anek')}<img src={ART}title.png style="left:{X}px;top:{y + 192}px;width:940px">"""


def foot(y):
    return f"""{words(y, 'വേദി', 32, YELLOW, 'Anek')}{words(y + 44, 'സലഫി മദ്രസ്സ, അഞ്ചങ്ങാടി', 90, '#fff', fit=940)}{words(y + 164, 'രാവിലെ 8.00 മുതൽ വൈകിട്ട് 5.00 വരെ', 50, '#fff', 'Anek', fit=940)}"""


def page(body):
    return BASE.replace("url(art/", "url(../art/") + LETTERS + f"<style>body{{width:{W}px;height:{H}px;background:#fff}}</style>" + body + FIT


def feast():
    top, bottom, cx, cy = 492, 1387, 540, 934
    s = W / 8
    cloth = field([(x, y) for x in range(8) for y in range(7)], s, 0, top, seed=14, t=(bottom - top) / 7, plain={(x, y) for x in range(8) for y in range(7) if math.hypot(min(abs(x * s - 540), abs((x + 1) * s - 540)), min(abs(top + y * 128 - cy), abs(top + (y + 1) * 128 - cy))) < 425})
    rim = "".join(f'<path d="M0-404L13-384L-13-384Z" fill="{c}" transform="rotate({i * 6})"/>' for i, c in ((i, (RED, BLUE, GREEN)[i % 3]) for i in range(60)))
    food = [("mic", BLUE), ("ain", GREEN), ("palette", RED), ("book", SKY), ("note", PINK), ("letter", RED), ("pencil", GREEN), ("quiz", PURPLE)]
    bowls = ""
    for i, (n, c) in enumerate(food):
        a = math.radians(i * 45 - 90); x, y = 281 * math.cos(a), 281 * math.sin(a)
        bowls += f'<g transform="translate({x:.1f} {y:.1f})"><circle r=97 fill="#fff" filter="url(#sh)"/><circle r=87 fill="{c}"/><path d="M-76 0A76 76 0 0 1 0-76" fill=none stroke="#fff" stroke-width=5 stroke-linecap=round opacity=.45 /><g transform="translate(-56 -56) scale(1.12)">{icon(n, CREAM, YELLOW, c)}</g></g>'
    return page(f"""{head()}<svg style="left:0;top:0" width={W} height={H}><defs><filter id=sh x=-30% y=-30% width=160% height=160%><feDropShadow dx=0 dy=7 stdDeviation=8 flood-color="#2a1d10" flood-opacity=.3 /></filter></defs>{cloth}
<g transform="translate({cx} {cy})"><circle r=428 fill="#fffaf0" filter="url(#sh)"/><circle r=410 fill=none stroke="{YELLOW}" stroke-width=7 />{rim}{bowls}<circle r=176 fill="{YELLOW}"/>
<text y=36 text-anchor=middle font-family=Poppins font-weight=800 font-size=224 fill="{RED}">27</text></g></svg>
{words(cy + 62, MONTH, 37, BLUE, 'Anek', mid=True, weight=800)}{words(cy + 104, DAY, 42, BLUE, 'Anek', mid=True, weight=800)}
<div style="left:0;top:{bottom}px;width:{W}px;height:{H - bottom}px;background:{BLUE}"></div>
<div style="left:190px;top:{bottom - 58}px;width:700px;height:124px;background:{RED};border-radius:62px"></div>{words(bottom - 26, 'സർഗ വിരുന്ന്', 84, '#fff', mid=True)}
{foot(bottom + 88)}{words(H - 76, 'ഏവർക്കും സ്വാഗതം', 40, YELLOW, 'Anek')}""")


def curve(p):                                  # points along a path of straight lines and cubic curves
    out = [p[0]]
    for seg in p[1:]:
        if len(seg) == 2:
            out.append(seg); continue
        a, (b, c, d) = out[-1], seg
        out += [tuple((1 - t) ** 3 * a[k] + 3 * (1 - t) ** 2 * t * b[k] + 3 * (1 - t) * t * t * c[k] + t ** 3 * d[k] for k in (0, 1)) for t in (j / 24 for j in range(1, 25))]
    return out


def inside(poly, x, y):
    hit = False
    for (a, b), (c, d) in zip(poly, poly[1:] + poly[:1]):
        if (b > y) != (d > y) and x < (c - a) * (y - b) / (d - b) + a:
            hit = not hit
    return hit


def onion(cx, base, half, top):
    h = base - top
    return curve([(cx - half * .86, base), ((cx - half * 1.32, base - h * .42), (cx - half * .5, base - h * .62), (cx, top)), ((cx + half * .5, base - h * .62), (cx + half * 1.32, base - h * .42), (cx + half * .86, base))])


def mosque():
    G = 1400                                   # ground line
    parts = [onion(540, 902, 262, 536), [(204, 890), (876, 890), (876, G), (204, G)], onion(258, 894, 50, 800), onion(822, 894, 50, 800)]
    for x in (117, 963):
        parts += [onion(x, 714, 44, 596), [(x - 47, 702), (x + 47, 702), (x + 47, G), (x - 47, G)]]
    door = curve([(352, G), (352, 1100), ((352, 1010), (480, 1000), (540, 930)), ((600, 1000), (728, 1010), (728, 1100)), (728, G)])
    s, top = 94, 1400 - 94 * 10
    full, used = set(), []
    for i in range(10):
        for j in range(10):
            x, y = X + i * s, top + j * s
            pts = [(x + s * a, y + s * b) for a in (.1, .5, .9) for b in (.1, .5, .9)]
            ins = [any(inside(p, *q) for p in parts) and not inside(door, *q) for q in pts]
            if all(ins) and not (y < 904 and y + s > 884 and 0 < i < 9): full.add((i, j))
            used.append((i, j))
    d = "".join("M" + "L".join(f"{a:.1f} {b:.1f}" for a, b in p) + "Z" for p in parts)
    dd = "M" + "L".join(f"{a:.1f} {b:.1f}" for a, b in door) + "Z"
    balcony = "".join(f'<rect x={x - 62} y=694 width=124 height=20 rx=4 fill="{BLUE}"/><circle cx={x} cy=584 r=10 fill="{RED}"/>' for x in (117, 963)) + f'<rect x=192 y=884 width=696 height=20 rx=4 fill="{BLUE}"/><circle cx=258 cy=790 r=9 fill="{RED}"/><circle cx=822 cy=790 r=9 fill="{RED}"/><circle cx=540 cy=522 r=13 fill="{RED}"/>'
    return page(f"""{head(46)}<svg style="left:0;top:0" width={W} height={H}><defs><clipPath id=m><path d="{d}"/></clipPath></defs><g clip-path="url(#m)">{field(used, s, X, top, seed=6, plain=set(used) - full)}</g>{balcony}
<path d="{dd}" fill="#fff" stroke="#fff" stroke-width=20 /><path d="{dd}" fill="{YELLOW}"/><text x=540 y=1232 text-anchor=middle font-family=Poppins font-weight=800 font-size=222 fill="{RED}">27</text></svg>
{words(1266, MONTH, 43, BLUE, 'Anek', mid=True, weight=800)}{words(1318, DAY, 50, BLUE, 'Anek', mid=True, weight=800)}
<div style="left:0;top:{G}px;width:{W}px;height:{H - G}px;background:{BLUE}"></div>{foot(G + 38)}
<div style="left:0;top:{H - 124}px;width:{W}px;height:124px;background:{YELLOW}"></div>{words(H - 97, 'സർഗ വിരുന്ന്', 70, RED)}<div style="right:{X}px;top:{H - 82}px;font:600 44px/1 Anek;color:{BLUE};white-space:nowrap">ഏവർക്കും സ്വാഗതം</div>""")


if __name__ == "__main__":
    with ThreadPoolExecutor(2) as ex:
        list(ex.map(lambda a: chrome(a[1](), f"{HERE}/event/{a[0]}.png", W, H, 2), (("feast", feast), ("tile-mosque", mosque))))
