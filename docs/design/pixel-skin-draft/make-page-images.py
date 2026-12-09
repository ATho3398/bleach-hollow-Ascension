"""캡처(shots/*.png, git 제외) → 시안 페이지용 그림(img/*.webp, 무손실). 실행: python3 docs/design/pixel-skin-draft/make-page-images.py"""
from pathlib import Path
from PIL import Image

D = Path(__file__).resolve().parent
S, O = D / "shots", D / "img"
O.mkdir(exist_ok=True)

for n in ["hollow-now", "hollow-pixel", "shinigami-now", "shinigami-pixel", "hollow-pixel-cosgold"]:
    Image.open(S / f"{n}.png").convert("RGB").save(O / f"{n}.webp", lossless=True, method=6)

# 상태표 4줄 → 한 장
rows = [Image.open(S / f"{f}-states-{m}.png").convert("RGB") for f in ("hollow", "shinigami") for m in ("now", "pixel")]
W = max(r.width for r in rows)
sheet = Image.new("RGB", (W, sum(r.height for r in rows) + 8 * 3), (13, 10, 9))
y = 0
for r in rows:
    sheet.paste(r, (0, y)); y += r.height + 8
sheet.save(O / "states.webp", lossless=True, method=6)

# 폰 배율: 같은 자리(위 줄 오른쪽)를 기기 화소 그대로 잘라 2배로 (위 = 정수 배율, 아래 = 0.924배)
def crop(im, s, oy, box):
    x0, y0, x1, y1 = box
    return im.crop((int(x0 * s * 3), int((oy + y0 * s) * 3), int(x1 * s * 3), int((oy + y1 * s) * 3)))
a = crop(Image.open(S / "phone-int.png").convert("RGB"), 1, 0, (410, 20, 740, 62))
s = 780 / 844
b = crop(Image.open(S / "phone-frac.png").convert("RGB"), s, (360 - 390 * s) / 2, (410, 20, 740, 62))
for im, n in ((a, "phone-int-crop"), (b, "phone-frac-crop")):
    im.resize((im.width * 2, im.height * 2), Image.NEAREST).save(O / f"{n}.webp", lossless=True, method=6)

# 세로 폰(390×844 @3) → 1배로 줄여 한 장
p = Image.open(S / "phone-portrait.png").convert("RGB")
p.resize((p.width // 3, p.height // 3), Image.NEAREST).save(O / "phone-portrait.webp", lossless=True, method=6)
for f in sorted(O.iterdir()):
    print(f.name, f.stat().st_size // 1024, "KB", Image.open(f).size)

# 배율 맞춤 + 여백 무늬 (capture-snap.cjs): 전/후 — 기기 화소를 1/밀도로 줄여 화면 1배 크기로
for c, dpr in (("frac-s23", 3), ("frac-tab", 1.5)):
    for m in ("before", "after"):
        f = S / f"snap-{c}-{m}.png"
        if f.exists():
            im = Image.open(f).convert("RGB")
            if dpr == 3:
                im = im.resize((im.width * 2 // 3, im.height * 2 // 3), Image.LANCZOS)  # 2배 밀도로 (페이지용)
            im.save(O / f"snap-{c}-{m}.webp", quality=90, method=6)
            print(f.name, "→", im.size)
