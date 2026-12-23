"""The "Blocks" certificate idea: the result as toy blocks, one for each kind of item. python ideas/make_blocks.py -> ideas/blocks-*.png"""
import os, subprocess, tempfile
from concurrent.futures import ThreadPoolExecutor
from make import BASE, CHROME, HERE, ORG, NO
PANEL = {"1": ("#ffd964", "#f8c93f"), "2": ("#8fd6b4", "#78c9a2"), "3": ("#f9b3a4", "#f49e8c")}
PANEL.update(A=PANEL["1"], B=PANEL["2"], C=PANEL["3"])
WORD = {"1": "First", "2": "Second", "3": "Third", "A": "A Grade", "B": "B Grade", "C": "C Grade"}


def pattern(c):                       # the first certificate's tiles, tone on tone behind the blocks
    kinds = ["M0 0H110L0 110Z", "M110 0V110H0Z", "M0 0H110V110A110 110 0 0 1 0 0Z", "M0 110A110 110 0 0 1 110 0V110Z", "M0 0H110V110H0Z", "", "M55 0Q60 50 110 55Q60 60 55 110Q50 60 0 55Q50 50 55 0Z"]
    pick = [0, 5, 3, 6, 5, 1, 5, 2, 3, 6, 5, 0, 5, 2, 0, 5, 6, 3, 1, 5, 0, 5, 3, 5, 2, 6, 5, 1, 0, 5, 3, 2]
    return "".join(f'<path transform="translate({i % 4 * 110} {i // 4 * 110 - 0})" d="{kinds[k]}"/>' for i, k in enumerate(pick) if kinds[k])


CORNER = """<svg style="right:0;bottom:0" width=150 height=200 viewBox="0 0 150 200"><g transform="translate(0 50)">
<path fill="#f38375" d="M100 0A50 50 0 0 0 150 -50V0Z"/><path fill="#5fbe92" d="M100 50A50 50 0 0 1 150 0V50Z"/><path fill="#f5d95b" d="M100 50H150V100Z"/><path fill="#1d4792" d="M100 100A50 50 0 0 1 150 150H100Z"/>
<path fill="#f38375" d="M50 100H100V150A50 50 0 0 1 50 100Z"/><path fill="#5fbe92" d="M75 52Q78 72 98 75Q78 78 75 98Q72 78 52 75Q72 72 75 52Z"/><path fill="#f5d95b" d="M0 150A50 50 0 0 1 50 100V150Z"/></g></svg>"""


def page(r, name, item, cat, madrasa, grade=""):
    bg, tone = PANEL[r]
    pos = WORD[r] + (f" ({grade} Grade)" if grade else "")
    fact = lambda x, y, a, b: f'<div style="left:{x}px;top:{y}px;white-space:nowrap"><div style="font-size:13px;color:#67605d;margin-bottom:1px">{a}</div><div style="font-size:18px;font-weight:600">{b}</div></div>'
    return BASE + f"""
<svg style="left:0;top:0;background:{bg}" width=440 height=794><g fill="{tone}" opacity=".55">{pattern(tone)}</g></svg>
<img src="blocks/block-{r}.png" style="left:-69px;top:22px;width:584px">
<img src=art/logos.png style="left:500px;top:58px;width:384px">
<div class=org style="left:501px;top:142px;font-size:26px;color:#231f20">{ORG}</div>
<img src=art/title.png style="left:499px;top:172px;width:500px">
<div style="left:500px;top:276px;font-size:26.500px;line-height:1;font-weight:600;color:#1c1a1a">CERTIFICATE OF MERIT</div>
<div style="left:500px;top:350px;font-size:16px;color:#67605d">This certificate is awarded to</div>
<div class=name style="left:498px;top:380px;font-size:54px;font-weight:700;color:#1d4792">{name}</div>
{fact(500, 470, 'Position', pos)}{fact(730, 470, 'Item', item)}{fact(500, 538, 'Category', cat)}{fact(730, 538, 'Madrasa', madrasa)}
{CORNER}
<div class=sign style="left:500px;top:690px;width:180px">General Convenor</div><div class=sign style="left:790px;top:690px;width:180px">Chairman</div>
<div class=no style="left:500px;top:746px">{NO}</div>"""


def shoot(out, *a):
    f = f"{HERE}/.{out}.html"
    open(f, "w").write(page(*a))
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run([CHROME, "--headless=new", "--hide-scrollbars", "--force-device-scale-factor=2", "--window-size=1123,794", "--virtual-time-budget=5000", "--allow-file-access-from-files",
                        f"--user-data-dir={tmp}", f"--screenshot={HERE}/{out}.png", "file://" + f], check=True, stderr=subprocess.DEVNULL)
    os.remove(f)


if __name__ == "__main__":
    J = "Poem Recitation (Arabic) – Girls"
    jobs = [("blocks-1", "1", "Ayisha Nasrin", J, "Senior", "Thiruvatra", "A"), ("blocks-2", "2", "Muhammed Rizwan", "Story Telling", "Kids", "Chettuva"), ("blocks-3", "3", "Fathima Hiba", "Pencil Drawing", "Sub Junior", "Anjangadi", "B"),
            ("blocks-A", "A", "Ameen Rashid", "Quiz", "Junior", "Thirunallur")]
    with ThreadPoolExecutor(3) as ex:
        list(ex.map(lambda j: shoot(*j), jobs))
