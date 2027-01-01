# Capacitor 기본 시작 화면을 같은 크기의 이쿠조! 화면으로 바꿉니다.
import sys
from PIL import Image
icon = Image.open("icons/icon-512.png").convert("RGBA")
for path in sys.argv[1:]:
    w, h = Image.open(path).size
    out = Image.new("RGB", (w, h), "#111111"); n = min(w, h) // 3
    small = icon.resize((n, n), Image.LANCZOS); out.paste(small, ((w - n) // 2, (h - n) // 2), small); out.save(path)
