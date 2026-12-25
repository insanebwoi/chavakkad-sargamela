"""What the drawing scripts share: where Chrome and the fonts are, and the start of every page."""
import os
HERE = os.path.dirname(os.path.abspath(__file__))
CHROME = os.environ.get("CHROME", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
F = "file://" + HERE + "/../public/assets/fonts/"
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
