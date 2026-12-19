# 무기 부품 자리표시 그림 (C.924, provisional): 코등이·손잡이 옆모습 단순 도형 — 사용자 정식 그림이 오면 지우거나 덮어쓴다.
# 규격(docs/weapon-parts.md): 코등이 = 그림 가운데가 칼 그림 (59.5, 16)에 · 손잡이 = 오른쪽 끝이 x 57, 세로 가운데가 16 에 붙는다.
# 실행: python3 scripts/weapon-parts/placeholders.py  → public/art/weapon-guard-ph-*.png · weapon-handle-ph-*.png
from PIL import Image, ImageDraw

OUT = 'public/art/'

def guard(name, w, h, fill, line, round_):
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if round_:
        d.ellipse([0, 0, w - 1, h - 1], fill=fill, outline=line)
    else:
        d.rectangle([0, 0, w - 1, h - 1], fill=fill, outline=line)
    im.save(OUT + f'weapon-guard-{name}.png')

def handle(name, w, base, mark, cap):
    h = 10
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rectangle([0, 1, w - 1, h - 2], fill=base, outline=(20, 20, 24, 255))
    for x in range(5, w - 3, 6):  # 끈 마름모
        d.polygon([(x, 2), (x + 2, h // 2 - 1), (x, h - 3), (x - 2, h // 2 - 1)], fill=mark)
    d.rectangle([0, 0, 2, h - 1], fill=cap, outline=(20, 20, 24, 255))  # 손잡이 끝 쇠
    im.save(OUT + f'weapon-handle-{name}.png')

guard('ph-round', 6, 26, (220, 180, 60, 255), (60, 40, 16, 255), True)
guard('ph-square', 6, 22, (190, 195, 205, 255), (50, 55, 65, 255), False)
guard('ph-wide', 8, 30, (170, 80, 50, 255), (60, 24, 14, 255), True)
handle('ph-black', 50, (34, 34, 44, 255), (130, 120, 96, 255), (200, 170, 70, 255))
handle('ph-red', 50, (150, 40, 40, 255), (40, 20, 20, 255), (200, 170, 70, 255))
handle('ph-white', 46, (222, 222, 210, 255), (130, 130, 140, 255), (160, 165, 175, 255))
