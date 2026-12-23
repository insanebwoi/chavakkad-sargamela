import math, random, sys
from concurrent.futures import ThreadPoolExecutor
from make import BASE, HERE, ORG, NO
from make_more import ART, BLUE, CREAM, GREEN, INK, LETTERS, PINK, PURPLE, RED, SKY, SOFT, YELLOW, chrome, fact, icon, mid, signs
COLS = [BLUE, YELLOW, RED, GREEN, PURPLE, SKY, PINK]
NAMES = ["mic", "book", "pencil", "palette", "speech", "note", "quiz", "mosque", "letter", "nib", "idea", "star", "flower", "ain", "qaf", "noon", "jeem", "dad"]
STAR4 = '<path d="M50 4Q56 44 96 50Q56 56 50 96Q44 56 4 50Q44 44 50 4Z" fill="{c}"/>'
SHAPES = ['<path d="M0 0H100A100 100 0 0 1 0 100Z" fill="{c}"/>', '<path d="M50 0A50 50 0 0 1 50 100ZM0 0A50 50 0 0 1 0 100Z" fill="{c}"/>', '<path d="M0 0Q100 0 100 100Q0 100 0 0Z" fill="{c}"/>',
          '<path d="M50 50Q50 0 0 0Q0 50 50 50ZM50 50Q100 50 100 0Q50 0 50 50ZM50 50Q50 100 100 100Q100 50 50 50ZM50 50Q0 50 0 100Q50 100 50 50Z" fill="{c}"/>', '<circle cx=50 cy=50 r=50 fill="{c}"/>',
          '<path d="M0 0H100L0 100Z" fill="{c}"/>', STAR4, '<path d="M0 0H100A100 100 0 0 1 0 100ZM0 0" fill="{c}"/><path d="M0 0H62A62 62 0 0 1 0 62Z" fill="{b}"/><path d="M0 0H28A28 28 0 0 1 0 28Z" fill="{c}"/>',
          '<path d="M0 50A50 50 0 0 1 100 50ZM0 100A50 50 0 0 1 100 100Z" fill="{c}"/>']


def field(cells, s, ox=0, oy=0, seed=1, t=None, plain=(), first=(), big=(), wrap=None):
    """Tiles on the given (column, row) cells: pictures and shapes take turns, and no tile has its neighbour's colour. wrap = (columns, rows) makes a pattern that repeats without a seam."""
    at = (lambda p: (p[0] % wrap[0], p[1] % wrap[1])) if wrap else (lambda p: p)
    rnd = random.Random(seed); t = t or s; done, used, fore, tally, out = {c: YELLOW for c in big}, {}, {}, dict.fromkeys(COLS, 0), ""
    for x, y in sorted(cells, key=lambda c: (c[1], c[0])):
        near = {done.get(at(p)) for p in ((x - 1, y), (x, y - 1), (x + 1, y - 1), (x + 1, y), (x, y + 1))}
        touch = {fore.get((x - 1, y)), fore.get((x, y - 1))}      # colour of a shape that reaches this tile's edge
        free = [c for c in COLS if c not in near and c not in touch] or [c for c in COLS if c not in near]
        least = min(tally[c] for c in free); bg = rnd.choice([c for c in free if tally[c] <= least + (len(cells) > 12)]); done[x, y] = bg; tally[bg] += 1
        if (x + y) % 2 == 0 and (x, y) not in plain:
            close = {n for (a, b), n in used.items() if abs(a - x) + abs(b - y) < 5}
            count = {n: sum(1 for v in used.values() if v == n) for n in NAMES}
            pick = [n for n in NAMES if n not in close] or NAMES
            low = min(count[n] for n in pick); n = first[len(used)] if len(used) < len(first) else rnd.choice([n for n in pick if count[n] == low]); used[x, y] = n
            f, a = (BLUE, RED) if bg == YELLOW else (CREAM, YELLOW)
            body = f'<g transform="translate(12 12) scale(.76)">{icon(n, f, a, bg)}</g>'
        else:
            c = rnd.choice([c for c in COLS if c != bg and c not in near]); fore[x, y] = c
            body = f'<g transform="rotate({rnd.randrange(4) * 90} 50 50)">{rnd.choice(SHAPES).format(c=c, b=bg)}</g>'
        out += f'<svg x="{ox + x * s:.2f}" y="{oy + y * t:.2f}" width="{s + .4:.2f}" height="{t + .4:.2f}" viewBox="0 0 100 100" preserveAspectRatio="none"><rect width=101 height=101 fill="{bg}"/>{body}</svg>'
    return out


def place(x, y, w, h=None):
    h = h or w
    return f'<rect x={x} y={y} width={w + .4} height={h + .4} fill="{YELLOW}"/><text x={x + w / 2} y={y + h / 2 + w * .305} text-anchor=middle font-family=Poppins font-weight=800 font-size={w * .86} fill="{RED}">1</text>'


def svg(body):
    return f'<svg style="left:0;top:0" width=1123 height=794>{body}</svg>'


def left(x, y=58, k=1.0):           # logos, complex and title, left-aligned
    return f'<img class=logos src={ART}logos.png style="left:{x}px;top:{y}px;width:372px"><div class=org style="left:{x + 1}px;top:{y + 82}px;font-size:26px;color:{INK}">{ORG}</div><img src={ART}title.png style="left:{x - 1}px;top:{y + 114}px;width:{456 * k}px"><div style="left:{x}px;top:{y + 114 + 110 * k:.0f}px;font-size:{22 * k:.1f}px;line-height:1;font-weight:600">CERTIFICATE OF MERIT</div>'


def winner(x, y, size=58):
    return f'<div style="left:{x}px;top:{y}px;font-size:16px;color:{SOFT}">This certificate is awarded to</div><div class=name style="left:{x - 3}px;top:{y + 30}px;font-size:{size}px;font-weight:700;color:{BLUE}">Ayisha Nasrin</div>'


def four(x, x2, y):
    return fact(x, y, "Position", "First (A Grade)") + fact(x2, y, "Item", "Poem Recitation (Arabic) – Girls") + fact(x, y + 62, "Category", "Senior") + fact(x2, y + 62, "Madrasa", "Thiruvatra")


def centre(y):                       # the same words, centred
    return f"""<img class=logos src={ART}logos.png style="left:384px;top:{y}px;width:356px">{mid(y + 71, ORG, 'font:500 25px/1 Anek')}<img src={ART}title.png style="left:334px;top:{y + 101}px;width:456px">{mid(y + 210, 'CERTIFICATE OF MERIT', 'font-size:22px;font-weight:600')}
{mid(y + 262, 'This certificate is awarded to', f'font-size:16px;color:{SOFT}')}{mid(y + 286, 'Ayisha Nasrin', f'font-size:56px;line-height:1.1;font-weight:700;color:{BLUE}')}
{mid(y + 362, '<b style="font-weight:600">First (A Grade)</b> in <b style="font-weight:600">Poem Recitation (Arabic) – Girls</b><br>Senior category, Thiruvatra Madrasa', 'font-size:18.500px;line-height:1.55')}"""


def wall():
    s = 794 / 8
    big = {(x, y) for x in (1, 2) for y in (3, 4)}
    return svg(field([(x, y) for x in range(4) for y in range(8) if (x, y) not in big], s, seed=4, big=big, first=('mic', 'ain', 'book', 'palette', 'letter', 'mosque', 'qaf', 'note')) + place(s, 3 * s, 2 * s)) + left(462, 64, 1.12) + winner(462, 364) + four(462, 666, 470) + signs((462, 790), 684) + f'<div class=no style="left:462px;top:738px">{NO}</div>'


def banner():
    s = 1123 / 14
    big = {(x, y) for x in (6, 7) for y in (0, 1)}
    strip = "".join(f'<rect x={i * s:.2f} y=776 width={s + .4:.2f} height=18 fill="{COLS[(i * 3) % 7]}"/>' for i in range(14))
    return svg(field([(x, y) for x in range(14) for y in range(2) if (x, y) not in big], s, seed=9, big=big, first=('mic', 'ain', 'book', 'letter', 'palette', 'qaf', 'note', 'pencil', 'mosque', 'noon', 'nib', 'quiz')) + place(6 * s, 0, 2 * s) + strip) + centre(190) + signs((210, 733), 700) + mid(728, NO, "font-size:12px")


def steps():
    s, t = 1123 / 14, 794 / 10
    cells = [(13 - i, y) for y, n in enumerate((7, 5, 4, 3, 2, 2, 3, 4, 5, 7)) for i in range(n)]
    big = {(x, y) for x in (12, 13) for y in (4, 5)}
    return svg(field([c for c in cells if c not in big], s, seed=12, t=t, big=big) + place(12 * s, 4 * t, 2 * s, 2 * t)) + left(62, 58) + winner(62, 344, 62) + four(62, 270, 452) + signs((62, 330), 672) + f'<div class=no style="left:62px;top:738px">{NO}</div>'


def number():
    s = 134
    shape = [".X.", "XX.", ".X.", ".X.", "XXX"]
    return svg(field([(x, y) for y, row in enumerate(shape) for x, c in enumerate(row) if c == "X"], s, 662, 62, seed=3, first=("mic", "ain", "book", "letter"))) + left(62, 62, 1.1) + winner(62, 356, 62) + four(62, 270, 464) + signs((62, 330), 676) + f'<div class=no style="left:62px;top:736px">{NO}</div>'


def arch(cx, top, half, spring, bottom):
    l, r = cx - half, cx + half
    return (f"M{l} {bottom}V{spring}C{l} {spring - 100} {cx - half * .72} {top + 80} {cx - half * .36} {top + 52}C{cx - half * .18} {top + 38} {cx - half * .05} {top + 24} {cx} {top}"
            f"C{cx + half * .05} {top + 24} {cx + half * .18} {top + 38} {cx + half * .36} {top + 52}C{cx + half * .72} {top + 80} {r} {spring - 100} {r} {spring}V{bottom}Z")


def window():
    s, t = 1123 / 14, 794 / 10
    a = arch(561.5, 16, 401, 236, 810)
    return svg(field([(x, y) for x in range(14) for y in range(10)], s, seed=21, t=t, plain={(x, 0) for x in range(4, 10)} | {(x, 1) for x in (2, 3, 4, 9, 10, 11)} | {(1, 2), (2, 2), (11, 2), (12, 2)}, first=('letter', 'mic', 'ain', 'book', 'mosque', 'palette', 'qaf', 'note')) + f'<path d="{a}" fill="#fff" stroke="#fff" stroke-width=14 /><path d="{a}" fill=none stroke="{BLUE}" stroke-width=3 transform="translate(561.5 0) scale(.972 1) translate(-561.5 13)"/>' + place(6 * s, 8 * t, 2 * s, 2 * t)) + centre(112) + mid(566, NO, "font-size:12px") + signs((228, 715), 700)


IDEAS = {"1-tile-wall": wall, "2-tile-banner": banner, "3-tile-steps": steps, "4-tile-number": number, "5-tile-arch": window}

if __name__ == "__main__":
    want = [k for k in IDEAS if not sys.argv[1:] or k[0] in sys.argv[1:]]
    with ThreadPoolExecutor(3) as ex:
        list(ex.map(lambda k: chrome(BASE.replace("url(art/", "url(../art/") + LETTERS + IDEAS[k](), f"{HERE}/tiles/{k}.png", 1123, 794, 2), want))
