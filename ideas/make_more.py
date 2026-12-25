"""The colours, the small pictures and the frame of tiles of the certificate; used by tools/build_tiles.py, tools/build_letterhead.py and the event poster."""
import json, os, subprocess, tempfile
from make import CHROME, HERE
INK, SOFT = "#231f20", "#67605d"
ART = "../art/"
RED, BLUE, PINK, PURPLE, GREEN, YELLOW, SKY, CREAM = "#ea4c46", "#1d4792", "#b01c6c", "#68348c", "#1e9e5a", "#ffd04f", "#2fa8dc", "#fff7e4"
ICON = json.loads(subprocess.run(["node", "--input-type=module", "-e", "import {ICONS} from './ideas/icons.js';console.log(JSON.stringify(Object.fromEntries(Object.entries(ICONS).map(([k,f])=>[k,f('@F','@A','@T')]))))"],
                                 capture_output=True, text=True, check=True, cwd=HERE + "/..").stdout)

ARABIC = {"ain": "ع", "qaf": "ق", "noon": "ن", "jeem": "ج", "dad": "ض"}      # letter tiles, like അ
ICON.update({k: f'<text class=ar font-family=Lalezar font-size=100 fill="@F">{c}</text>' for k, c in ARABIC.items()})
# puts every Arabic letter in the middle of its tile by its drawn shape, all at one visual size
LETTERS = '''<link href="https://fonts.googleapis.com/css2?family=Lalezar&display=block" rel=stylesheet><script>addEventListener('load',()=>document.fonts.load('100px Lalezar','عقنجض').then(()=>{const c=document.createElement('canvas').getContext('2d');c.font='100px Lalezar';
document.querySelectorAll('.ar').forEach(t=>{const m=c.measureText(t.textContent),l=m.actualBoundingBoxLeft,r=m.actualBoundingBoxRight,u=m.actualBoundingBoxAscent,d=m.actualBoundingBoxDescent,k=Math.min(72/(l+r),74/(u+d));t.setAttribute('direction','ltr');t.setAttribute('transform',`translate(${50-k*(r-l)/2} ${50+k*(u-d)/2}) scale(${k})`)})}))</script>'''


def icon(k, f, a, t):
    return ICON[k].replace("@F", f).replace("@A", a).replace("@T", t)


def frame():                         # the ring of tiles, with a yellow corner for the result
    W, H = 1123 / 14, 794 / 10
    cols = [BLUE, YELLOW, RED, GREEN, PURPLE, SKY, PINK]
    names = ["mic", "book", "pencil", "palette", "speech", "jeem", "quiz", "mosque", "letter", "nib", "idea", "pencil", "flower", "ain", "book", "qaf", "palette", "jeem", "dad", "noon", "mosque"]
    ring = [(x, 0) for x in range(14)] + [(13, y) for y in range(1, 10)] + [(x, 9) for x in range(12, -1, -1)] + [(0, y) for y in range(8, 0, -1)]
    shapes = [lambda c: f'<path d="M0 0H100A100 100 0 0 1 0 100Z" fill="{c}"/>', lambda c: f'<path d="M50 0A50 50 0 0 1 50 100ZM0 0A50 50 0 0 1 0 100Z" fill="{c}"/>',
              lambda c: f'<path d="M0 0Q100 0 100 100Q0 100 0 0Z" fill="{c}"/>', lambda c: f'<path d="M50 50Q50 0 0 0Q0 50 50 50ZM50 50Q100 50 100 0Q50 0 50 50ZM50 50Q50 100 100 100Q100 50 50 50ZM50 50Q0 50 0 100Q50 100 50 50Z" fill="{c}"/>',
              lambda c: f'<circle cx=50 cy=50 r=50 fill="{c}"/>']
    out, k = "", 0
    for i, (x, y) in enumerate(ring):
        if y >= 8 and x >= 12:
            continue
        bg = cols[(i * 3) % 7]
        light = bg in (YELLOW,)
        if i % 2 == 0:
            body = icon(names[k % len(names)], BLUE if light else CREAM, RED if light else YELLOW, bg); k += 1
            body = f'<g transform="translate(12 12) scale(.76)">{body}</g>'
        else:
            body = shapes[(i // 2) % 5](cols[(i * 3 + 2) % 7])
        out += f'<svg x="{x * W}" y="{y * H}" width="{W + .4}" height="{H + .4}" viewBox="0 0 100 100" preserveAspectRatio="none"><rect width=101 height=101 fill="{bg}"/>{body}</svg>'
    out += f'<g transform="translate({12 * W} {8 * H})"><rect width=162 height=160 fill="{YELLOW}"/></g>'
    return out


def chrome(html, png, w, h, scale):
    f = png + ".html"
    open(f, "w").write(html)
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run([CHROME, "--headless=new", "--hide-scrollbars", f"--force-device-scale-factor={scale}", f"--window-size={w},{h}", "--virtual-time-budget=6000", "--allow-file-access-from-files",
                        f"--user-data-dir={tmp}", f"--screenshot={png}", "file://" + f], check=True, stderr=subprocess.DEVNULL)
    os.remove(f)
