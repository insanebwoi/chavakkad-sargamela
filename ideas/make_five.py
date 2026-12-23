"""Five certificate designs, each led by one picture: python ideas/make_five.py [1 …5] -> ideas/five/N-name.png"""
import math, os, random, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from make import BASE, CHROME, HERE, ORG, TITLE, NO
INK, SOFT = "#231f20", "#67605d"
ART = "../art/"
FIVE = "../blocks/"


def fact(x, y, a, b, c=INK, s=SOFT, align="left"):
    return f'<div style="left:{x}px;top:{y}px;white-space:nowrap;text-align:{align}"><div style="font-size:13px;color:{s};margin-bottom:1px">{a}</div><div style="font-size:18px;font-weight:600;color:{c}">{b}</div></div>'


def facts4(x, x2, y, c=INK, s=SOFT):
    return fact(x, y, "Position", "First (A Grade)", c, s) + fact(x2, y, "Item", "Poem Recitation (Arabic) – Girls", c, s) + fact(x, y + 66, "Category", "Senior", c, s) + fact(x2, y + 66, "Madrasa", "Thiruvatra", c, s)


def signs(x, x2, y, c=INK, w=180):
    return "".join(f'<div class=sign style="left:{a}px;top:{y}px;width:{w}px;color:{c}">{t}</div>' for a, t in ((x, "General Convenor"), (x2, "Chairman")))


def org(x, y, c=INK, size=26, extra=""):
    return f'<div class=org style="left:{x}px;top:{y}px;font-size:{size}px;color:{c};{extra}">{ORG}</div>'


def balloon():
    clouds = "".join(f'<g transform="translate({x} {y}) scale({k})" fill="#fff"><circle cx=60 cy=60 r=42 /><circle cx=112 cy=44 r=56 /><circle cx=172 cy=62 r=44 /><rect x=20 y=58 width=196 height=46 rx=23 /></g>' for x, y, k in ((640, 640, 1.2), (890, 690, 1.35), (1010, 90, .55), (620, 150, .42), (-70, 726, 1), (330, 748, .8)))
    return f"""<div style="inset:0;background:linear-gradient(180deg,#a9dcff,#d8f0ff 60%,#eef9ff)"></div><svg style="left:0;top:0" width=1123 height=794 opacity=.9>{clouds}</svg>
<img src="balloon-1.png" style="left:566px;top:14px;width:588px">
<img class=logos src={ART}logos.png style="left:72px;top:58px;width:384px">{org(73, 142)}
<div class=title style="left:70px;top:186px;font-size:78px;color:#1d4fa8">{TITLE}</div><div style="left:72px;top:276px;font-size:23px;font-weight:600">Certificate of Merit</div>
<div style="left:72px;top:346px;font-size:16px;color:#44586b">This certificate is awarded to</div><div class=name style="left:70px;top:376px;font-size:58px;font-weight:700;color:#d3225f">Ayisha Nasrin</div>
{facts4(72, 296, 470, INK, '#44586b')}{signs(72, 366, 690)}<div class=no style="left:72px;top:746px">{NO}</div>"""


def arch(cx, top, half, spring, bottom):   # a pointed mosque arch, wide enough for a page of words
    l, r = cx - half, cx + half
    return f"M{l} {bottom}V{spring}C{l} {spring - 92} {l + half * .30} {top + 74} {cx - half * .34} {top + 52}C{cx - half * .16} {top + 36} {cx - half * .05} {top + 22} {cx} {top}C{cx + half * .05} {top + 22} {cx + half * .16} {top + 36} {cx + half * .34} {top + 52}C{r - half * .30} {top + 74} {r} {spring - 92} {r} {spring}V{bottom}Z"


def paper():
    cols = ["#13235b", "#1f3f86", "#2b6ca8", "#3f9fb5", "#8fd0c0", "#f6dfa3"]
    layers = "".join(f'<path filter="url(#s)" fill="{c}" fill-rule="evenodd" d="M-60-60H1183V854H-60Z{arch(561, -118 + i * 24, 552 - i * 27, 196 + i * 20, 900 - i * 0)}"/>' for i, c in reversed(list(enumerate(cols))))
    lamp = lambda x, y, k, lit: f"""<g transform="translate({x} {y}) scale({k})" filter="url(#s)"><path d="M0-400V-78" stroke="#c98a1c" stroke-width="3"/><circle cy=-84 r=9 fill="none" stroke="#c98a1c" stroke-width=5 /><path d="M0-76C8-58 34-54 40-34H-40C-34-54-8-58 0-76Z" fill="#e9a92c"/><rect x=-46 y=-36 width=92 height=12 rx=5 fill="#c98a1c"/>
<path d="M-42-24H42L58 40L38 96H-38L-58 40Z" fill="{'#fff3c2' if lit else '#ffdf86'}"/><path d="M-42-24H42L58 40L38 96H-38L-58 40Z" fill="none" stroke="#e9a92c" stroke-width=8 stroke-linejoin=round />{'' if lit else '<path d="M0-24V96M-58 40H58" stroke="#e9a92c" stroke-width=5 />'}<rect x=-42 y=94 width=84 height=12 rx=5 fill="#c98a1c"/><path d="M-26 106H26L0 132Z" fill="#e9a92c"/>{'<text y=66 text-anchor=middle font-family=Poppins font-weight=800 font-size=84 fill="#b3411e">1</text>' if lit else ''}</g>"""
    random.seed(5)
    stars = "".join(f'<path transform="translate({x} {y}) scale({k})" fill="#ffe08a" d="M0-10Q1.500-1.500 10 0Q1.500 1.500 0 10Q-1.500 1.500-10 0Q-1.500-1.500 0-10Z"/>' for x, y, k in ((36, 40, .8), (150, 26, .6), (30, 250, .55), (1090, 36, .8), (975, 24, .6), (1098, 236, .5), (62, 120, .45), (1052, 118, .5)))
    dome = lambda x, y, k, c: f'<path filter="url(#s)" fill="{c}" transform="translate({x} {y}) scale({k})" d="M-150 200V60H-142V-40Q-142-52-134-62Q-126-52-126-40V60H-72V30C-72-8-34-16 0-62C34-16 72-8 72 30V60H126V-40Q126-52 134-62Q142-52 142-40V60H150V200Z"/>'
    return f"""<svg style="left:0;top:0" width=1123 height=794><defs><filter id=s x=-20% y=-20% width=140% height=140%><feDropShadow dx=0 dy=5 stdDeviation=7 flood-color="#0a1238" flood-opacity=.42 /></filter><radialGradient id=g><stop offset=0 stop-color="#fff1b0" stop-opacity=.95 /><stop offset=1 stop-color="#fff1b0" stop-opacity=0 /></radialGradient></defs>
<rect width=1123 height=794 fill="#fffdf6"/>{layers}{stars}{dome(66, 712, .42, '#13235b')}{dome(1057, 712, .42, '#13235b')}
{lamp(118, 176, .62, False)}<circle cx=1000 cy=226 r=120 fill="url(#g)"/>{lamp(1000, 204, .98, True)}</svg>
<img class=logos src={ART}logos.png style="left:391px;top:82px;width:341px">{org(0, 158, INK, 25, 'width:1123px;text-align:center')}
<div class=title style="left:0;width:1123px;text-align:center;top:200px;font-size:70px;color:#1f3f86">{TITLE}</div><div style="left:0;width:1123px;text-align:center;top:281px;font-size:21px;font-weight:600">Certificate of Merit</div>
<div style="left:0;width:1123px;text-align:center;top:338px;font-size:16px;color:{SOFT}">This certificate is awarded to</div><div class=name style="left:0;width:1123px;text-align:center;top:366px;font-size:58px;font-weight:700;color:#b3411e">Ayisha Nasrin</div>
<div style="left:0;width:1123px;text-align:center;top:448px;font-size:19px;line-height:1.65"><b style="font-weight:600">First (A Grade)</b> in <b style="font-weight:600">Poem Recitation (Arabic) – Girls</b><br>Senior category, Thiruvatra Madrasa</div>
{signs(262, 682, 668)}<div class=no style="left:0;width:1123px;text-align:center;top:738px">{NO}</div>"""


def podium():
    return f"""<div style="inset:0;background:#fff"></div><svg style="left:0;top:0" width=1123 height=794><circle cx=168 cy=420 r=420 fill="#6b3fc4"/><circle cx=168 cy=420 r=345 fill="#7b50d3"/><circle cx=168 cy=420 r=268 fill="#8d66e0"/><circle cx=1098 cy=-6 r=92 fill="#ffc62b"/><circle cx=1098 cy=-6 r=52 fill="#fff"/><circle cx=1080 cy=790 r=46 fill="#1e9e5a"/></svg>
<img src="podium-1.png" style="left:-46px;top:88px;width:640px">
<img class=logos src={ART}logos.png style="left:628px;top:58px;width:372px">{org(629, 138, INK, 25)}<img src={ART}title.png style="left:627px;top:168px;width:432px">
<div style="left:628px;top:263px;font-size:22.500px;line-height:1;font-weight:600">CERTIFICATE OF MERIT</div>
<div style="left:628px;top:336px;font-size:16px;color:{SOFT}">This certificate is awarded to</div><div class=name style="left:626px;top:366px;font-size:52px;font-weight:700;color:#5b2fb4">Ayisha Nasrin</div>
{fact(628, 454, 'Item', 'Poem Recitation (Arabic) – Girls')}{fact(628, 520, 'Position', 'First (A Grade)')}{fact(798, 520, 'Category', 'Senior')}{fact(912, 520, 'Madrasa', 'Thiruvatra')}
{signs(676, 876, 690, INK, 170).replace('left:676px', 'left:628px')}<div class=no style="left:628px;top:746px">{NO}</div>"""


def dome():
    return f"""<div style="inset:0;background:#fdf8ec"></div><svg style="left:0;top:0" width=1123 height=794 fill=none stroke="#c9962e"><rect x=22 y=22 width=1079 height=750 stroke-width=2.500 /><rect x=30 y=30 width=1063 height=734 stroke-width=.8 /></svg><img src="dome-1.png" style="left:580px;top:-8px;width:811px">
<img class=logos src={ART}logos.png style="left:76px;top:70px;width:372px">{org(77, 152, INK, 25)}
<div class=title style="left:75px;top:192px;font-size:66px;color:#0f6b4f">{TITLE}</div><div style="left:76px;top:270px;font-size:21px;font-weight:600">Certificate of Merit</div>
<div style="left:76px;top:326px;font-size:16px;color:{SOFT}">This certificate is awarded to</div><div class=name style="left:72px;top:360px;font:400 84px/1.1 'Pinyon Script',Anek;color:#0b4f3c">Ayisha Nasrin</div>
{facts4(76, 270, 474)}{signs(76, 336, 688, INK, 170)}<div class=no style="left:76px;top:736px">{NO}</div>"""


def mic():
    random.seed(11)
    cols = ["#ff4d6d", "#ff8a2a", "#ffc62b", "#3ddc84", "#2fc4ff", "#7c6cff", "#e04bd8"]
    bars = ""
    for i in range(75):
        x = 6 + i * 15
        h = 12 + 72 * abs(math.sin(i * .23) * math.cos(i * .071 + .6)) * (.55 + .45 * random.random()) + 6 * random.random()
        t = i / 74 * (len(cols) - 1); a = int(t); f = t - a; b = min(a + 1, len(cols) - 1)
        mix = "#" + "".join(f"{round(int(cols[a][k:k + 2], 16) * (1 - f) + int(cols[b][k:k + 2], 16) * f):02x}" for k in (1, 3, 5))
        bars += f'<rect x={x} y={794 - h:.1f} width=9 height={h + 12:.1f} rx=4.500 fill="{mix}"/>'
    beam = '<path d="M1010-40L520 900H1240Z" fill="url(#b)"/><path d="M700-40L640 900H1300Z" fill="url(#b)" opacity=.7 />'
    return f"""<div style="inset:0;background:radial-gradient(70% 95% at 80% 42%,#3b2a8f,#1a1658 55%,#0e0d38)"></div><svg style="left:0;top:0" width=1123 height=794><defs><linearGradient id=b x1=0 y1=0 x2=0 y2=1><stop offset=0 stop-color="#fff" stop-opacity=.22 /><stop offset=1 stop-color="#fff" stop-opacity=0 /></linearGradient></defs>{beam}{bars}</svg>
<img src="mic-1.png" style="left:580px;top:-72px;width:640px">
<div style="left:64px;top:0;background:#fff;border-radius:0 0 20px 20px;padding:26px 24px 16px"><img src={ART}logos.png style="width:340px;display:block"></div>
{org(66, 132, '#dfe3ff', 26)}<div class=title style="left:64px;top:176px;font-size:78px;color:#ffc62b">{TITLE}</div><div style="left:66px;top:265px;font-size:23px;font-weight:600;color:#fff">Certificate of Merit</div>
<div style="left:66px;top:330px;font-size:16px;color:#c3c8f2">This certificate is awarded to</div><div class=name style="left:64px;top:360px;font-size:60px;font-weight:700;color:#fff">Ayisha Nasrin</div>
{facts4(66, 290, 448, '#fff', '#ffcf5a')}{signs(66, 366, 622, '#fff')}<div class=no style="left:66px;top:670px;color:#c3c8f2">{NO}</div>"""


IDEAS = {"1-balloon": balloon, "2-paper-mosque": paper, "3-podium": podium, "4-dome-star": dome, "5-stage-mic": mic}


def shoot(k):
    f = f"{HERE}/five/.{k}.html"
    open(f, "w").write(BASE.replace("url(art/", "url(../art/") + IDEAS[k]())
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run([CHROME, "--headless=new", "--hide-scrollbars", "--force-device-scale-factor=2", "--window-size=1123,794", "--virtual-time-budget=6000", "--allow-file-access-from-files",
                        f"--user-data-dir={tmp}", f"--screenshot={HERE}/five/{k}.png", "file://" + f], check=True, stderr=subprocess.DEVNULL)
    os.remove(f)


if __name__ == "__main__":
    want = [k for k in IDEAS if not sys.argv[1:] or k[0] in sys.argv[1:]]
    with ThreadPoolExecutor(3) as ex:
        list(ex.map(shoot, want))
