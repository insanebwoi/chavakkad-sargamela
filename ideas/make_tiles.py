"""A field of tiles in any shape: the pattern of the website, the letterhead and the event poster."""
import random
from make_more import ART, BLUE, CREAM, GREEN, INK, LETTERS, PINK, PURPLE, RED, SKY, YELLOW, icon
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
