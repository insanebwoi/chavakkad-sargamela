"""Five more certificate designs, each with its own layout: python ideas/make_more.py [1 …5] -> ideas/more/N-name.png + all-five.png"""
import json, math, os, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from make import BASE, CHROME, HERE, ORG, NO
INK, SOFT = "#231f20", "#67605d"
ART = "../art/"
TITLE = "മദ്റസ സർഗ്ഗമേള"            # spelled as on the Kaipamangalam certificate
RED, BLUE, PINK, PURPLE, GREEN, YELLOW, SKY, CREAM = "#ea4c46", "#1d4792", "#b01c6c", "#68348c", "#1e9e5a", "#ffd04f", "#2fa8dc", "#fff7e4"
ICON = json.loads(subprocess.run(["node", "--input-type=module", "-e", "import {ICONS} from './ideas/blocks/icons.js';console.log(JSON.stringify(Object.fromEntries(Object.entries(ICONS).map(([k,f])=>[k,f('@F','@A','@T')]))))"],
                                 capture_output=True, text=True, check=True, cwd=HERE + "/..").stdout)

ARABIC = {"ain": "ع", "qaf": "ق", "noon": "ن", "jeem": "ج", "dad": "ض"}      # letter tiles, like അ
ICON.update({k: f'<text class=ar font-family=Lalezar font-size=100 fill="@F">{c}</text>' for k, c in ARABIC.items()})
# puts every Arabic letter in the middle of its tile by its drawn shape, all at one visual size
LETTERS = '''<link href="https://fonts.googleapis.com/css2?family=Lalezar&display=block" rel=stylesheet><script>addEventListener('load',()=>document.fonts.load('100px Lalezar','عقنجض').then(()=>{const c=document.createElement('canvas').getContext('2d');c.font='100px Lalezar';
document.querySelectorAll('.ar').forEach(t=>{const m=c.measureText(t.textContent),l=m.actualBoundingBoxLeft,r=m.actualBoundingBoxRight,u=m.actualBoundingBoxAscent,d=m.actualBoundingBoxDescent,k=Math.min(72/(l+r),74/(u+d));t.setAttribute('direction','ltr');t.setAttribute('transform',`translate(${50-k*(r-l)/2} ${50+k*(u-d)/2}) scale(${k})`)})}))</script>'''


def icon(k, f, a, t):
    return ICON[k].replace("@F", f).replace("@A", a).replace("@T", t)


def fact(x, y, a, b, c=INK, s=SOFT, size=18):
    return f'<div style="left:{x}px;top:{y}px;white-space:nowrap"><div style="font-size:13px;color:{s};margin-bottom:1px">{a}</div><div style="font-size:{size}px;font-weight:600;color:{c}">{b}</div></div>'


def signs(xs, y, c=INK, w=180):
    return "".join(f'<div class=sign style="left:{a}px;top:{y}px;width:{w}px;color:{c}">{t}</div>' for a, t in zip(xs, ("General Convenor", "Chairman")))


def mid(y, html, style=""):
    return f'<div style="left:0;width:1123px;text-align:center;top:{y}px;white-space:nowrap;{style}">{html}</div>'


def frame(number=True, qr=False):     # the ring of tiles; also used by tools/build_tiles.py
    W, H = 1123 / 14, 794 / 10
    cols = [BLUE, YELLOW, RED, GREEN, PURPLE, SKY, PINK]
    names = ["mic", "book", "pencil", "palette", "speech", "jeem", "quiz", "mosque", "letter", "nib", "idea", "pencil", "flower", "ain", "book", "qaf", "palette", "jeem", "dad", "noon", "mosque"]
    ring = [(x, 0) for x in range(14)] + [(13, y) for y in range(1, 10)] + [(x, 9) for x in range(12, -1, -1)] + [(0, y) for y in range(8, 0, -1)]
    shapes = [lambda c: f'<path d="M0 0H100A100 100 0 0 1 0 100Z" fill="{c}"/>', lambda c: f'<path d="M50 0A50 50 0 0 1 50 100ZM0 0A50 50 0 0 1 0 100Z" fill="{c}"/>',
              lambda c: f'<path d="M0 0Q100 0 100 100Q0 100 0 0Z" fill="{c}"/>', lambda c: f'<path d="M50 50Q50 0 0 0Q0 50 50 50ZM50 50Q100 50 100 0Q50 0 50 50ZM50 50Q50 100 100 100Q100 50 50 50ZM50 50Q0 50 0 100Q50 100 50 50Z" fill="{c}"/>',
              lambda c: f'<circle cx=50 cy=50 r=50 fill="{c}"/>']
    out, k = "", 0
    for i, (x, y) in enumerate(ring):
        if y >= 8 and (x >= 12 or (qr and x < 2)):
            k += i % 2 == 0 and x < 2
            continue
        bg = cols[(i * 3) % 7]
        light = bg in (YELLOW,)
        if i % 2 == 0:
            body = icon(names[k % len(names)], BLUE if light else CREAM, RED if light else YELLOW, bg); k += 1
            body = f'<g transform="translate(12 12) scale(.76)">{body}</g>'
        else:
            body = shapes[(i // 2) % 5](cols[(i * 3 + 2) % 7])
        out += f'<svg x="{x * W}" y="{y * H}" width="{W + .4}" height="{H + .4}" viewBox="0 0 100 100" preserveAspectRatio="none"><rect width=101 height=101 fill="{bg}"/>{body}</svg>'
    if qr:                             # white square for the code, room for a line of words below it
        out += f'<rect x=0 y={8 * H} width={2 * W} height=160 fill="{BLUE}"/><rect x=18.2 y=643 width=124 height=124 rx=8 fill="#fff"/>'
    out += f'<g transform="translate({12 * W} {8 * H})"><rect width=162 height=160 fill="{YELLOW}"/>' + ('<text x=80 y=127 text-anchor=middle font-family=Poppins font-weight=800 font-size=138 fill="' + RED + '">1</text>' if number else '') + '</g>'
    return out


def tiles():
    out = frame()
    return f"""<svg style="left:0;top:0" width=1123 height=794>{out}</svg><img class=logos src={ART}logos.png style="left:384px;top:108px;width:356px">
{mid(180, ORG, 'font:500 26px/1 Anek')}<img src={ART}title.png style="left:334px;top:212px;width:456px">{mid(322, 'CERTIFICATE OF MERIT', 'font-size:22px;font-weight:600')}
{mid(382, 'This certificate is awarded to', f'font-size:16px;color:{SOFT}')}{mid(408, 'Ayisha Nasrin', f'font-size:58px;line-height:1.1;font-weight:700;color:{BLUE}')}
{mid(492, '<b style="font-weight:600">First (A Grade)</b> in <b style="font-weight:600">Poem Recitation (Arabic) – Girls</b><br>Senior category, Thiruvatra Madrasa', 'font-size:18.500px;line-height:1.6')}
{signs((226, 717), 646)}{mid(684, NO, 'font-size:12px')}"""


def word():
    return f"""<div style="left:0;top:0;width:1123px;height:478px;background:{YELLOW}"></div><div style="left:0;top:0;width:1123px;height:112px;background:#fff"></div>
<img class=logos src={ART}logos.png style="left:56px;top:27px;width:372px"><div class=org style="right:56px;top:26px;font-size:20px;color:{INK}">{ORG}</div><div class=title style="right:56px;top:51px;font-size:40px;color:{RED}">{TITLE}</div>
<div id=big class=title style="left:0;top:0;font-size:300px;color:{RED};transform-origin:0 0">ഒന്നാം</div>
<div style="left:58px;top:508px;font-size:16px;color:{SOFT}">Certificate of Merit, awarded to</div><div class=name style="left:55px;top:534px;font-size:62px;font-weight:700">Ayisha Nasrin</div>
<div id=pos style="left:58px;top:610px;font-size:18.500px;line-height:1.55"><b style="font-weight:600">First place (A Grade)</b><br>Poem Recitation (Arabic) – Girls<br>Senior category, Thiruvatra Madrasa</div>
{signs((641, 885), 692)}<div class=no style="left:58px;top:746px">{NO}</div>
<script>document.fonts.ready.then(()=>document.fonts.load('300px Dhikk','ഒന്നാം')).then(()=>{{const c=document.createElement('canvas').getContext('2d');c.font='300px Dhikk';const m=c.measureText('ഒന്നാം');
const s=document.createElementNS('http://www.w3.org/2000/svg','svg'),w=m.actualBoundingBoxLeft+m.actualBoundingBoxRight,h=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent;
s.setAttribute('viewBox',`${{-m.actualBoundingBoxLeft}} ${{-m.actualBoundingBoxAscent}} ${{w}} ${{h}}`);s.style.cssText='left:56px;top:138px;width:1011px;height:314px';s.setAttribute('preserveAspectRatio','xMinYMid meet');
s.innerHTML='<text font-family="Dhikk" font-size="300" fill="{RED}">ഒന്നാം</text>';big.replaceWith(s);document.title=w+'x'+h}})</script>"""


def path(pts):
    return "M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in pts)


def rosette(cx, cy, R, n, lines, inner, wob, sw, stroke, steps=900):
    out = ""
    for k in range(lines):
        ph = 2 * math.pi * k / lines
        pts = []
        for i in range(steps + 1):
            t = 2 * math.pi * i / steps
            r = R * (inner + (1 - inner) * (.5 + .5 * math.sin(n * t + ph)) * (1 - wob + wob * math.cos(2 * n * t + ph)))
            pts.append((cx + r * math.cos(t), cy + r * math.sin(t)))
        out += path(pts)
    return f'<path d="{out}" fill=none stroke="{stroke}" stroke-width={sw} />'


def note():
    grad = f'<linearGradient id=g gradientUnits=userSpaceOnUse x1=0 y1=0 x2=1123 y2=794><stop offset=0 stop-color="{BLUE}"/><stop offset=.28 stop-color="{GREEN}"/><stop offset=.52 stop-color="{RED}"/><stop offset=.76 stop-color="{PINK}"/><stop offset=1 stop-color="{PURPLE}"/></linearGradient>'
    x0, y0, x1, y1, band = 30, 30, 1093, 764, 52
    d = ""
    for a, b, c, horizontal in ((x0, x1, y0, True), (x0, x1, y1 - band, True), (y0, y1, x0, False), (y0, y1, x1 - band, False)):
        L = (b - a - 2 * band) / round((b - a - 2 * band) / 60)
        for k in range(14):
            ph = math.pi * 2 * k / 14; pts = []
            for i in range(0, 1201):
                u = a + band + (b - a - 2 * band) * i / 1200; q = 2 * math.pi * (u - a - band) / L
                v = c + band / 2 + (band / 2 - 4) * math.sin(q / 2 + ph) * (.62 + .38 * math.cos(q))
                pts.append((u, v) if horizontal else (v, u))
            d += path(pts)
    corners = "".join(rosette(x, y, 38, 8, 9, .3, .25, .7, "url(#g)", 500) for x in (x0 + 28, x1 - 28) for y in (y0 + 28, y1 - 28))
    # wave tint across the whole sheet
    tint = "".join(path([(x, 100 + j * 13 + 16 * math.sin(x / 74 + j * .22) + 9 * math.sin(x / 31 - j * .13)) for x in range(86, 1040, 6)]) for j in range(47))
    return f"""<div style="inset:0;background:#fffefa"></div><svg style="left:0;top:0" width=1123 height=794><defs>{grad}<clipPath id=c><rect x=86 y=86 width=951 height=622 /></clipPath></defs>
<path d="{tint}" clip-path="url(#c)" fill=none stroke="url(#g)" stroke-width=.7 opacity=.22 /><path d="{d}" fill=none stroke="url(#g)" stroke-width=.75 />{corners}
<rect x=24 y=24 width=1075 height=746 fill=none stroke="url(#g)" stroke-width=2.500 /><rect x=86 y=86 width=951 height=622 fill=none stroke="url(#g)" stroke-width=1.500 />
<circle cx=561.5 cy=610 r=80 fill="#fffefa"/>{rosette(561.5, 610, 90, 12, 14, .56, .3, .8, 'url(#g)')}{rosette(561.5, 610, 60, 9, 9, .74, .2, .7, 'url(#g)')}<circle cx=561.5 cy=610 r=43 fill="#fffefa" stroke="url(#g)" stroke-width=1.500 /><text x=561.5 y=634 text-anchor=middle font-family=Poppins font-weight=800 font-size=68 fill="{RED}">1</text></svg>
<img class=logos src={ART}logos.png style="left:384px;top:108px;width:356px">{mid(182, ORG, 'font:500 25px/1 Anek')}{mid(218, TITLE, f'font:62px/1.1 Dhikk;color:{BLUE}')}{mid(296, 'Certificate of Merit', 'font-size:21px;font-weight:600')}
{mid(346, 'This certificate is awarded to', f'font-size:16px;color:{SOFT}')}{mid(364, 'Ayisha Nasrin', f"font:400 80px/1.15 'Pinyon Script',Anek;color:{PURPLE}")}
{mid(462, '<b style="font-weight:600">First (A Grade)</b> in <b style="font-weight:600">Poem Recitation (Arabic) – Girls</b>, Senior category<br>Thiruvatra Madrasa', 'font-size:18px;line-height:1.55')}
{signs((166, 777), 644)}<div class=no style="left:166px;top:682px;width:180px;text-align:center;white-space:nowrap">{NO}</div>"""


def coast():
    wave = lambda y, amp, L, ph, c: f'<path fill="{c}" d="{path([(x, y + amp * math.sin(x / L + ph)) for x in range(-10, 1140, 8)])}L1140 800L-10 800Z"/>'
    leaf = 'M0 0C26-34 74-40 116 8C104 2 96 4 90 10C84 0 76-2 70 6C62-6 54-8 48 2C40-10 30-10 24 0C16-6 8-6 0 0Z'
    palm = lambda x, y, h, lean, k, c: f'<g fill="{c}"><path d="M{x - 9 * k} {y}C{x - 2 * k} {y - h * .5} {x + lean * .4} {y - h * .8} {x + lean - 3 * k} {y - h}L{x + lean + 3 * k} {y - h}C{x + lean * .5 + 8 * k} {y - h * .75} {x + 9 * k} {y - h * .45} {x + 10 * k} {y}Z"/><g transform="translate({x + lean} {y - h}) scale({k})">' + "".join(f'<path d="{leaf}" transform="rotate({r}) scale({s} {t})"/>' for r, s, t in ((-12, 1, 1), (22, .95, 1), (-52, .9, 1), (12, -1, 1), (-22, -.95, 1), (50, -.9, 1), (58, .75, 1), (-58, -.75, 1))) + '<circle cx=-6 cy=8 r=8 /><circle cx=8 cy=9 r=8 /></g></g>'
    rays = "".join(f'<circle cx=800 cy=500 r={r} fill="#fff" opacity={o} />' for r, o in ((420, .20), (335, .26), (262, .36)))
    boat = '<g transform="translate(560 676)"><path d="M-128-26C-96 8-60 20 0 20C64 20 108 6 140-40C118-22 84-8 0-8C-70-8-104-14-128-26Z" fill="#5a2430"/><path d="M-128-26C-104-14-70-8 0-8C84-8 118-22 140-40" fill=none stroke="#ffd04f" stroke-width=5 /><path d="M-6-8V-112" stroke="#5a2430" stroke-width=5 /><path d="M0-112C44-88 58-50 56-18H0Z" fill="#fff7e4"/><path d="M-12-100C-40-74-50-44-50-18H-12Z" fill="#ea4c46"/></g>'
    light = '<g transform="translate(1010 640)"><path d="M-30 0L-20-236H20L30 0Z" fill="#fff"/><path d="M-27.500-60L-25-118H25L27.500-60ZM-22.500-178L-20-236H20L22.500-178Z" fill="#ea4c46"/><rect x=-30 y=-246 width=60 height=11 rx=3 fill="#5a2430"/><rect x=-16 y=-282 width=32 height=36 fill="#ffd04f"/><path d="M-5-282V-246M6-282V-246" stroke="#5a2430" stroke-width=3 /><path d="M-22-282C-18-302-8-310 0-316C8-310 18-302 22-282Z" fill="#ea4c46"/><path d="M-9 0V-24A9 9 0 0 1 9-24V0Z" fill="#5a2430"/><rect x=-5 y=-160 width=10 height=16 rx=5 fill="#5a2430"/></g>'
    birds = "".join(f'<path d="M{x} {y}q9-9 16 0q7-9 16 0" fill=none stroke="#8a3b46" stroke-width=2.500 stroke-linecap=round />' for x, y in ((640, 250), (690, 222), (900, 196)))
    return f"""<div style="inset:0;background:linear-gradient(180deg,#ffe9bf,#ffd39a 45%,#ffb48a 80%)"></div><svg style="left:0;top:0" width=1123 height=794>{rays}<circle cx=800 cy=500 r=186 fill="#ffc62b"/>
<text x=778 y=594 text-anchor=middle font-family=Poppins font-weight=800 font-size=270 fill="#e5432f">1</text>{birds}
{wave(640, 6, 60, 0, '#2a9fb8')}<path d="M860 640C900 606 960 602 1010 606C1060 604 1100 612 1140 604V690H820C826 670 842 654 860 640Z" fill="#e9a35c"/><path d="M906 626C950 604 1010 606 1140 596V640C1050 634 970 640 906 626Z" fill="#2c7a4b"/>{light}{palm(1078, 640, 262, 34, .82, '#1d5c3a')}{palm(950, 632, 134, -14, .5, '#1d5c3a')}
{wave(676, 7, 48, 1.4, '#1d86a8')}{boat}{wave(700, 7, 56, .3, '#166d94')}{wave(738, 6, 44, 2.2, '#125579')}</svg>
<img class=logos src={ART}logos.png style="left:62px;top:52px;width:384px">{f'<div class=org style="left:63px;top:136px;font-size:26px;color:{INK}">{ORG}</div>'}<div class=title style="left:61px;top:176px;font-size:72px;color:#8f1f3f">{TITLE}</div><div style="left:62px;top:270px;font-size:22px;font-weight:600">Certificate of Merit</div>
<div style="left:62px;top:328px;font-size:16px;color:#6d4637">This certificate is awarded to</div><div class=name style="left:60px;top:356px;font-size:56px;font-weight:700;color:{BLUE}">Ayisha Nasrin</div>
{fact(62, 438, 'Position', 'First (A Grade)', INK, '#6d4637')}{fact(250, 438, 'Item', 'Poem Recitation (Arabic) – Girls', INK, '#6d4637')}{fact(62, 494, 'Category', 'Senior', INK, '#6d4637')}{fact(250, 494, 'Madrasa', 'Thiruvatra', INK, '#6d4637')}
{signs((62, 300), 594)}<div class=no style="left:62px;top:756px;color:#fff">{NO}</div>"""


def letter():
    holes = "".join(f'<circle cx={x} cy={y} r=6.500 />' for x in [i * 19 + 9.5 for i in range(13)] for y in (0, 304)) + "".join(f'<circle cx={x} cy={y} r=6.500 />' for y in [i * 19 + 9.5 for i in range(16)] for x in (0, 247))
    sun = "".join(f'<path d="M107 150L{107 + 260 * math.cos(math.radians(a - 5)):.1f} {150 + 260 * math.sin(math.radians(a - 5)):.1f}L{107 + 260 * math.cos(math.radians(a + 5)):.1f} {150 + 260 * math.sin(math.radians(a + 5)):.1f}Z" fill="#fff" opacity=.16 />' for a in range(0, 360, 20))
    rule = "".join(f'<path d="M404 {y}H1040" stroke="#c9bfae" stroke-width=1.200 />' for y in (508, 556, 604))
    strip = f'repeating-linear-gradient(135deg,{RED} 0 26px,#fff 26px 44px,{BLUE} 44px 70px,#fff 70px 88px)'
    return f"""<div style="inset:0;background:{strip}"></div><div style="inset:26px;background:#fffaf0;border-radius:6px"></div>
<svg style="left:0;top:0" width=1123 height=794><g transform="translate(812 66) rotate(2 123 152)"><defs><mask id=m><rect width=247 height=304 fill="#fff"/><g fill="#000">{holes}</g></mask><clipPath id=k><rect width=215 height=272 /></clipPath></defs>
<g style="filter:drop-shadow(0 3px 5px rgba(60,40,20,.35))"><rect width=247 height=304 fill="#fff" mask="url(#m)"/></g><g transform="translate(16 16)" clip-path="url(#k)"><rect width=215 height=272 fill="{GREEN}"/>{sun}<circle cx=107 cy=138 r=84 fill="{YELLOW}"/><text x=106 y=195 text-anchor=middle font-family=Poppins font-weight=800 font-size=160 fill="{RED}">1</text>
<text x=107 y=38 text-anchor=middle font-family=Poppins font-weight=700 font-size=20 fill="#fff">FIRST PLACE</text><text x=107 y=258 text-anchor=middle font-family=Dhikk font-size=34 fill="#fff">സർഗ്ഗമേള</text></g></g>
<g transform="translate(772 286) rotate(-14)" fill=none stroke="{PURPLE}" stroke-width=2.600 opacity=.88><circle r=74 /><circle r=47 /><path id=t1 d="M-56 0A56 56 0 0 1 56 0" stroke=none /><path id=t2 d="M-66 0A66 66 0 0 0 66 0" stroke=none />
<g fill="{PURPLE}" stroke=none font-family=Poppins font-weight=600 font-size=13 letter-spacing=1.500><text text-anchor=middle><textPath href="#t1" startOffset=50%>CHAVAKKAD</textPath></text><text text-anchor=middle><textPath href="#t2" startOffset=50%>SARGAMELA</textPath></text></g><g transform="translate(-31 -31) scale(.62)" stroke=none>{icon('mosque', PURPLE, PURPLE, '#fffaf0')}</g>
{"".join(f'<path d="{path([(-82 - i * 3, y + 5 * math.sin(i / 1.9)) for i in range(0, 46)])}"/>' for y in (-36, -18, 0, 18, 36))}</g>{rule}</svg>
<img class=logos src={ART}logos.png style="left:74px;top:70px;width:372px">{f'<div class=org style="left:75px;top:152px;font-size:25px;color:{INK}">{ORG}</div>'}<img src={ART}title.png style="left:73px;top:184px;width:404px;mix-blend-mode:multiply"><div style="left:74px;top:282px;font-size:20.500px;font-weight:600">CERTIFICATE OF MERIT</div>
<div style="left:404px;top:392px;font-size:16px;color:{SOFT}">This certificate is awarded to</div><div class=name style="left:401px;top:424px;font-size:60px;font-weight:700;color:{BLUE}">Ayisha Nasrin</div>
<div style="left:404px;top:523px;font-size:19px;white-space:nowrap"><b style="font-weight:600">First (A Grade)</b> in <b style="font-weight:600">Poem Recitation (Arabic) – Girls</b></div><div style="left:404px;top:571px;font-size:19px;white-space:nowrap">Senior category, Thiruvatra Madrasa</div>
{signs((404, 860), 694)}
<div style="left:74px;top:640px;border:2px solid {RED};border-radius:6px;width:238px;height:88px;background:#fff"><div style="position:absolute;left:0;top:0;bottom:0;width:62px;background:{RED};color:#fff;font:800 30px/84px Poppins;text-align:center">No</div><div style="position:absolute;left:76px;top:18px;font-size:12px;color:{SOFT};white-space:nowrap">Certificate number<div style="font-size:17px;font-weight:600;color:{INK};margin-top:2px">CKD/55/583027</div></div></div>"""


IDEAS = {"1-tile-frame": tiles, "2-big-word": word, "3-banknote": note, "4-coast-sunrise": coast, "5-airmail": letter}


def chrome(html, png, w, h, scale):
    f = png + ".html"
    open(f, "w").write(html)
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run([CHROME, "--headless=new", "--hide-scrollbars", f"--force-device-scale-factor={scale}", f"--window-size={w},{h}", "--virtual-time-budget=6000", "--allow-file-access-from-files",
                        f"--user-data-dir={tmp}", f"--screenshot={png}", "file://" + f], check=True, stderr=subprocess.DEVNULL)
    os.remove(f)


if __name__ == "__main__":
    want = [k for k in IDEAS if not sys.argv[1:] or k[0] in sys.argv[1:]]
    with ThreadPoolExecutor(3) as ex:
        list(ex.map(lambda k: chrome(BASE.replace("url(art/", "url(../art/") + LETTERS + IDEAS[k](), f"{HERE}/more/{k}.png", 1123, 794, 2), want))
    chrome('<body style="margin:0;background:#777;display:grid;grid-template-columns:1000px 1000px;gap:20px">' + "".join(f'<img src="{k}.png" width=1000>' for k in IDEAS), f"{HERE}/more/all-five.png", 2020, 2162, 1)
