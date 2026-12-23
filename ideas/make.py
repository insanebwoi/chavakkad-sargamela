"""Five certificate ideas. Usage: python ideas/make.py [ideas...] -> ideas/N-name.png   (needs Chrome and pillow)"""
import os, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__))
CHROME = os.environ.get("CHROME", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
F = "file://" + HERE + "/../public/assets/fonts/"
TONE = {"1": ("gold", "#b07a16", "#8a5c0b", "#f6e7c1"), "2": ("green", "#32620e", "#2a570b", "#dfecd2"), "3": ("blue", "#2468d8", "#14479c", "#d6e6fd")}
TONE.update({"A": TONE["1"], "B": TONE["2"], "C": TONE["3"]})
WORD = {"1": "First", "2": "Second", "3": "Third", "A": "A Grade", "B": "B Grade", "C": "C Grade"}
BASE = f"""<!doctype html><meta charset=utf-8><link href="https://fonts.googleapis.com/css2?family=Pinyon+Script&display=block" rel=stylesheet><style>
@font-face{{font-family:Anek;src:url("{F}anek-sc-ml.woff2");font-weight:100 800;unicode-range:U+0307,U+0D00-0D7F,U+200C-200D}}
@font-face{{font-family:Anek;src:url("{F}anek-sc-latin.woff2");font-weight:100 800;unicode-range:U+0000-00FF,U+2000-200B,U+2010-206F}}
@font-face{{font-family:Dhikk;src:url(art/FKL_Dhikk_ExtraBold.ttf)}}
*{{box-sizing:border-box;margin:0}} body{{width:1123px;height:794px;position:relative;overflow:hidden;background:#fff;color:#2b2727;font:500 17px/1.3 Poppins,Anek}}
body>*,.abs{{position:absolute}} .title{{font-family:Dhikk;line-height:1;white-space:nowrap}} .org{{font:500 25px/1 Anek;color:#545454;white-space:nowrap}}
.name{{white-space:nowrap;line-height:1}} .logos{{mix-blend-mode:multiply}}
.facts{{display:flex;gap:44px}} .facts div{{white-space:nowrap}} .facts small{{display:block;font-size:13px;color:#6b6562;margin-bottom:3px}} .facts b{{font-weight:600;font-size:18px}}
.sign{{border-top:1px solid currentColor;width:190px;padding-top:7px;text-align:center;font-size:14px}} .no{{font-size:12px}}
</style>"""


def facts(style, r, extra=""):
    return f'<div class=facts style="{style}"><div><small>Position</small><b>{WORD[r]}</b></div><div><small>Item</small><b>Poem Recitation (Arabic) – Girls</b></div><div><small>Category</small><b>Senior</b></div><div><small>Madrasa</small><b>Thiruvatra</b></div>{extra}</div>'


ORG = "KNM ചാവക്കാട് കോംപ്ലക്സ്"
TITLE = "മദ്റസ സർഗമേള"
NO = "Certificate No: CKD/55/583027"


def poster(r, name):                 # 1 · the Palakkad poster, as a certificate
    t, acc, deep, _ = TONE[r]
    return f"""
<img src=art/silk.png style="left:-60px;top:-330px;width:1300px;opacity:.8"><img src=art/silk.png style="left:-90px;top:420px;width:1320px;transform:scaleY(-1);opacity:.9">
<img src=art/ribbon_{t}.png style="left:-318px;top:-156px;width:800px"><img src=art/ribbon_{t}.png style="left:641px;top:225px;width:800px;transform:rotate(180deg)">
<img class=logos src=art/logos.png style="left:190px;top:62px;width:372px">
<div class=org style="left:190px;top:140px;font-size:28px">{ORG}</div><div class=title style="left:188px;top:188px;font-size:84px;color:{acc}">{TITLE}</div>
<div style="left:190px;top:286px;font-size:25px;font-weight:600">Certificate of Merit</div>
<img src=art/pen.png style="left:856px;top:-62px;width:182px">
<svg style="left:0;top:0" width=1123 height=794 fill=none stroke="#7a4a10" stroke-linecap=round><path stroke-width=2.4 d="M902 344C868 356 838 330 800 334C770 337 800 352 776 356C744 361 716 346 690 354"/><path stroke-width=1.6 d="M902 344C950 330 960 250 1010 236C1050 226 1062 262 1034 274"/></svg>
<img src=art/m{r}.png style="left:798px;top:384px;height:186px"><img src=art/cheer_{t}.png style="left:742px;top:552px;width:262px;clip-path:inset(0 0 22% 0)"><img src=art/cheer_grey.png style="left:742px;top:552px;width:262px;clip-path:inset(0 0 22% 0)">
<div style="left:190px;top:366px;color:#6b6562">This certificate is awarded to</div>
<div class=name style="left:188px;top:402px;font-size:53px;font-weight:700;color:{deep}">{name}</div>
{facts('left:190px;top:496px;gap:34px', r).replace('<div><small>Madrasa', '<div style="display:none"><small>Madrasa')}
<div class=facts style="left:190px;top:562px"><div><small>Madrasa</small><b>Thiruvatra</b></div></div>
<div class=sign style="left:190px;top:694px">General Convenor</div><div class=sign style="left:500px;top:694px">Chairman</div><div class=no style="left:190px;top:742px">{NO}</div>"""


def frame(r, name):                  # 2 · the GEN M certificate, in Sargamela colours
    navy, blue, sun = "#1b1f5e", "#2a4fb0", "#ffd84d"
    bars = "".join(f'<rect x="{i * 82}" width="55" height="140" rx="0"/>' for i in range(6))
    return f"""<div style="inset:0;background:{blue}"></div>
<svg style="left:0;top:0" width=480 height=150 fill="{sun}"><path d="M0 0H72V142H60A60 60 0 0 1 0 82Z"/><g transform="translate(92 0)">{bars}</g></svg>
<svg style="left:643px;top:654px" width=480 height=140 fill="{sun}"><path d="M480 140H398V0H420A60 60 0 0 1 480 60Z"/><g transform="translate(-20 0)">{bars}</g></svg>
<div style="left:74px;top:50px;width:975px;height:722px;border-radius:34px;background:{navy}"></div>
<div style="left:74px;top:50px;width:975px;height:682px;border-radius:34px;background:#fff"></div>
<svg style="left:28px;top:18px" width=130 height=130 viewBox="-65 -65 130 130"><path d="M0-56Q12-12 56 0Q12 12 0 56Q-12 12-56 0Q-12-12 0-56Z" fill="#22a45a" stroke="{navy}" stroke-width=3 stroke-linejoin=round transform="rotate(12)"/></svg>
<img class=logos src=art/logos.png style="left:174px;top:86px;width:372px">
<div style="right:122px;top:78px;text-align:right"><div class=org style="font-size:23px;margin-bottom:12px">{ORG}</div><div class=title style="font-size:50px;color:{blue}">{TITLE}</div></div>
<div style="left:50%;top:186px;translate:-50%;background:{navy};color:{sun};border-radius:40px;padding:12px 38px;font-size:21px;font-weight:600;letter-spacing:.2em;white-space:nowrap;text-indent:.2em">CERTIFICATE OF MERIT</div>
<div style="left:0;width:100%;top:256px;text-align:center;color:{blue};font-weight:600">Awarded to</div>
<div style="left:250px;width:623px;top:374px;height:18px;border-radius:9px;background:{sun}"></div>
<div class=name style="left:0;width:100%;top:298px;text-align:center;font:400 92px/1 'Pinyon Script',Anek;color:{navy}">{name}</div>
<div style="left:0;width:100%;top:428px;text-align:center;font-size:20px;line-height:1.7">for winning <b style="color:#d6264a;font-weight:700">{WORD[r]} Place</b> in <b style="font-weight:600">Poem Recitation (Arabic) – Girls</b><br>Senior category, Thiruvatra Madrasa</div>
<div class=sign style="left:140px;top:668px;color:{navy}">General Convenor</div><div class=sign style="left:640px;top:668px;color:{navy}">Chairman</div>
<div style="left:122px;top:738px;color:#fff;font-size:14px;line-height:26px">Certificate Number <span style="background:#fff;color:{navy};font-weight:600;border-radius:6px;padding:4px 22px;margin-left:8px">CKD/55/583027</span></div>
<svg style="left:868px;top:540px" width=250 height=250 viewBox="-125 -125 250 250"><path d="{burst(118, 104, 18)}" fill="#e0294e" stroke="{navy}" stroke-width=3 stroke-linejoin=round /><circle r=88 fill="#fff"/></svg>
<img src=art/m{r}.png style="left:993px;top:665px;height:118px;translate:-50% -50%">"""


def burst(a, b, n):
    import math
    return "M" + "L".join(f"{(a if i % 2 else b) * math.cos(math.pi * i / n):.1f} {(a if i % 2 else b) * math.sin(math.pi * i / n):.1f}" for i in range(2 * n)) + "Z"


def pen(r, name):                    # 3 · the pen has just written the winner's name
    t, acc, deep, pale = TONE[r]
    return f"""
<img src=art/silk.png style="left:-120px;top:500px;width:1420px;transform:scaleY(-1);opacity:.75">
<img class=logos src=art/logos.png style="left:80px;top:64px;width:372px">
<div class=org style="left:80px;top:144px;font-size:27px">{ORG}</div><div class=title style="left:78px;top:188px;font-size:62px;color:{acc}">{TITLE}</div><div style="left:80px;top:262px;font-size:20px;font-weight:600">Certificate of Merit</div>
<svg style="left:0;top:0" width=1123 height=794 fill=none stroke="{acc}" stroke-linecap=round><path stroke-width=4 d="M80 470C200 452 330 482 470 470S700 452 790 476C838 488 826 522 800 510C778 496 828 482 904 473"/></svg>
<div class=name style="left:78px;top:366px;font-size:76px;font-weight:700;color:{deep}">{name}</div><div style="left:80px;top:330px;color:#6b6562">Awarded to</div>
<img src=art/pen.png style="left:838px;top:-104px;width:260px;transform-origin:67px 579px;transform:rotate(9deg)">
{facts('left:80px;top:544px;gap:44px', r)}
<img src=art/m{r}.png style="left:890px;top:540px;height:168px">
<div class=sign style="left:80px;top:700px">General Convenor</div><div class=sign style="left:480px;top:700px">Chairman</div><div class=no style="left:80px;top:748px">{NO}</div>"""


def royal(r, name):                  # 4 · a stage at night: dark ground, gold ribbons, the medal in the middle
    t = TONE[r][0]
    gold = "background:linear-gradient(180deg,#fff3c4,#e9bd58 55%,#b9811f);-webkit-background-clip:text;color:transparent"
    return f"""<div style="inset:0;background:radial-gradient(90% 90% at 50% 34%,#1e3f7d,#0c1c44 62%,#071230)"></div>
<img src=art/silk.png style="left:-90px;top:-250px;width:1320px;opacity:.16"><img src=art/silk.png style="left:-90px;top:390px;width:1320px;opacity:.14;transform:scaleY(-1)">
<img src=art/ribbon_{t}.png style="left:-318px;top:-156px;width:800px"><img src=art/ribbon_{t}.png style="left:641px;top:-156px;width:800px;transform:scaleX(-1)">
<div style="left:50%;translate:-50%;top:0;background:#fff;border-radius:0 0 22px 22px;padding:22px 30px 16px"><img src=art/logos.png style="width:330px;display:block"></div>
<img src=art/m{r}.png style="left:50%;translate:-50%;top:112px;height:176px;filter:drop-shadow(0 10px 18px #0009)">
<div style="left:0;width:100%;top:306px;text-align:center;color:#dfe7fb"><div class=org style="color:#dfe7fb;font-size:25px;margin-bottom:0">{ORG}</div><div class=title style="font-size:62px;padding:16px 0 8px;{gold}">{TITLE}</div><div style="font-size:19px;margin-top:2px;font-weight:500">Certificate of Merit</div></div>
<div class=name style="left:0;width:100%;top:476px;text-align:center;font-size:62px;font-weight:700;color:#fff;line-height:1.15">{name}</div>
{facts('left:50%;translate:-50%;top:574px;color:#fff;gap:48px', r).replace('<small>', '<small style="color:#e9c36a">')}
<div class=sign style="left:110px;top:708px;color:#fff">General Convenor</div><div class=sign style="right:110px;top:708px;color:#fff">Chairman</div><div class=no style="left:0;width:100%;text-align:center;top:752px;color:#c9d4f0">{NO}</div>"""


def photo(r, name):                  # 5 · the winner's photo in the Palakkad frame, medal on its corner
    t, acc, deep, pale = TONE[r]
    face = '<path fill="#e6e2da" d="M0 0H572V663H0Z"/><path fill="#9b958c" d="M286 138a104 104 0 1 0 0 208a104 104 0 1 0 0-208Z M56 663C56 524 152 432 286 432S516 524 516 663Z"/>'
    return f"""
<img src=art/silk.png style="left:-60px;top:-330px;width:1300px;opacity:.8"><img src=art/silk.png style="left:-90px;top:420px;width:1320px;transform:scaleY(-1);opacity:.8"><img src=art/ribbon_{t}.png style="left:-330px;top:-160px;width:1070px">
<div style="left:76px;top:150px;width:360px;height:417px;border:9px solid #fff;border-radius:30px;overflow:hidden;box-shadow:0 14px 30px #0004;background:#e6e2da"><svg width=342 height=399 viewBox="0 0 572 663" preserveAspectRatio="xMidYMid slice" style="display:block">{face}</svg></div>
<img src=art/m{r}.png style="left:324px;top:446px;height:172px;filter:drop-shadow(0 8px 12px #0005)">
<img class=logos src=art/logos.png style="left:520px;top:62px;width:372px">
<div class=org style="left:520px;top:142px;font-size:27px">{ORG}</div><div class=title style="left:518px;top:188px;font-size:74px;color:{acc}">{TITLE}</div><div style="left:520px;top:276px;font-size:22px;font-weight:600">Certificate of Merit</div>
<div style="left:520px;top:344px;color:#6b6562">Awarded to</div><div class=name style="left:518px;top:374px;font-size:62px;font-weight:700;color:{deep}">{name}</div>
<div class=facts style="left:520px;top:474px"><div><small>Position</small><b>{WORD[r]}</b></div><div><small>Category</small><b>Senior</b></div><div><small>Madrasa</small><b>Thiruvatra</b></div></div>
<div class=facts style="left:520px;top:542px"><div><small>Item</small><b>Poem Recitation (Arabic) – Girls</b></div></div>
<div class=sign style="left:520px;top:700px">General Convenor</div><div class=sign style="left:850px;top:700px">Chairman</div><div class=no style="left:520px;top:750px">{NO}</div>"""


IDEAS = {"1-palakkad-poster": poster, "2-genm-frame": frame, "3-writing-pen": pen, "4-royal-stage": royal, "5-winner-photo": photo}


def shoot(key, r="1", name="Ayisha Nasrin", out=None):
    out = out or f"{HERE}/{key}.png"
    page = f"{HERE}/.{os.path.basename(out)}.html"
    open(page, "w").write(BASE + IDEAS[key](r, name))
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run([CHROME, "--headless=new", "--hide-scrollbars", "--force-device-scale-factor=2", "--window-size=1123,794", "--virtual-time-budget=6000",
                        "--allow-file-access-from-files", f"--user-data-dir={tmp}", f"--screenshot={out}", "file://" + page], check=True, stderr=subprocess.DEVNULL)
    os.remove(page)


if __name__ == "__main__":
    want = sys.argv[1:] or list(IDEAS)
    with ThreadPoolExecutor(5) as ex:
        list(ex.map(lambda k: shoot(next(i for i in IDEAS if i.startswith(k))), want))
