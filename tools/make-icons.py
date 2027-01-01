# 앱 아이콘(검은 바탕, 行, 주황 화살표)을 웹과 안드로이드 크기로 만듭니다.
import os
from PIL import Image, ImageDraw, ImageFont
FONT = "/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc"  # ttc 0번 = JP
BG, FG, ARROW = "#111111", "#ffffff", "#ff6b5e"
def mark(size=1024, scale=1.0):  # 투명 바탕의 그림
    s = 1024
    im = Image.new("RGBA", (s, s)); d = ImageDraw.Draw(im)
    d.text((450, 512), "行", font=ImageFont.truetype(FONT, 540, index=0), fill=FG, anchor="mm")
    pts = [(760, 420), (900, 512), (760, 604)]
    d.line(pts, fill=ARROW, width=68, joint="curve")
    for x, y in (pts[0], pts[-1]): d.ellipse((x - 34, y - 34, x + 34, y + 34), fill=ARROW)
    small = im.resize((int(s * scale),) * 2, Image.LANCZOS)
    out = Image.new("RGBA", (s, s)); off = (s - small.width) // 2; out.paste(small, (off, off), small)
    return out.resize((size, size), Image.LANCZOS)
def icon(size, shape="square", scale=0.94):
    base = Image.new("RGBA", (1024, 1024)); d = ImageDraw.Draw(base)
    if shape == "round": d.ellipse((0, 0, 1023, 1023), fill=BG)
    elif shape == "rounded": d.rounded_rectangle((0, 0, 1023, 1023), 224, fill=BG)
    else: d.rectangle((0, 0, 1023, 1023), fill=BG)
    base.alpha_composite(mark(1024, scale if shape != "round" else 0.82))
    return base.resize((size, size), Image.LANCZOS)
def save(im, path):
    os.makedirs(os.path.dirname(path), exist_ok=True); im.save(path)
for n in (180, 192, 512): save(icon(n), f"icons/icon-{n}.png")
for d, k in {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}.items():
    p = f"android-res/mipmap-{d}"
    save(icon(int(48 * k), "rounded"), f"{p}/ic_launcher.png")
    save(icon(int(48 * k), "round"), f"{p}/ic_launcher_round.png")
    save(mark(int(108 * k), 0.70), f"{p}/ic_launcher_foreground.png")  # 적응형 아이콘 안전 영역
os.makedirs("android-res/values", exist_ok=True)
open("android-res/values/ic_launcher_background.xml", "w").write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#111111</color>\n</resources>\n')
