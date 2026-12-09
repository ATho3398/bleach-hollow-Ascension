# 회복 물건 4종 도트 그림 (C.762, provisional): 먹이 그림(public/art/food-*.png)과 같은 34×32 · 검은 1px 테두리 · 왼쪽 빛 / 오른쪽 그늘.
# 소형·중형·대형 회복약 = 같은 계열 붉은 물약병, 병 크기로 구분 · 치료제 = 흰 약단지 + 초록 십자(따로 알아보게).
# 실행: python3 scripts/art/heal-items.py  → public/art/item-<id>.png
import math, os
from PIL import Image

W, H = 34, 32
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'art')
K = (0, 0, 0, 255)
GLASS = [(196, 222, 232, 255), (150, 186, 204, 255), (104, 138, 160, 255)]  # 빛·가운데·그늘
RED = [(255, 120, 110, 255), (214, 48, 52, 255), (150, 22, 36, 255), (96, 12, 26, 255)]
CORK = [(236, 196, 140, 255), (196, 146, 92, 255), (140, 96, 56, 255)]
WHITE = [(255, 255, 250, 255), (226, 226, 220, 255), (176, 176, 170, 255)]
GREEN = [(120, 224, 120, 255), (46, 168, 72, 255)]
LID = [(214, 92, 76, 255), (168, 56, 48, 255), (112, 32, 32, 255)]


def shade(pal, x, x0, x1):
    t = (x - x0) / max(1, x1 - x0)
    return pal[0] if t < 0.25 else pal[1] if t < 0.7 else pal[2]


def outline(img):
    px = img.load()
    solid = {(x, y) for x in range(W) for y in range(H) if px[x, y][3] > 0}
    for x, y in list(solid):
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < W and 0 <= ny < H and (nx, ny) not in solid:
                px[nx, ny] = K
    return img


def potion(body_r, neck_w, neck_h, cork_h, cy, level, tall=0):
    """둥근 몸(반지름 body_r, 가운데 cy) + 목 + 코르크. tall>0 이면 세로로 늘인 몸(시험관꼴). level = 물 높이(몸 위쪽에서 0~1)"""
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    px = img.load()
    cx = W / 2 - 0.5
    top = cy - body_r - tall
    for y in range(H):
        for x in range(W):
            dx = x - cx
            dy = y - cy if y > cy else (y - (cy - tall) if y < cy - tall else 0)
            inside = (dx * dx + dy * dy) <= body_r * body_r
            if not inside:
                continue
            x0, x1 = cx - body_r, cx + body_r
            liquid = y >= top + (1 - level) * (2 * body_r + tall)
            pal = RED if liquid else GLASS
            c = shade(pal, x, x0, x1)
            if liquid and y > cy + body_r * 0.55 and pal is RED:
                c = RED[2] if c != RED[0] else RED[1]
            px[x, y] = c
    # 물 표면 밝은 줄
    sy = int(top + (1 - level) * (2 * body_r + tall))
    for x in range(W):
        if 0 <= sy < H and px[x, sy][3] and px[x, sy] in RED:
            px[x, sy] = RED[0]
    # 목
    nx0 = int(round(cx - neck_w / 2 + 0.5))
    ny1 = int(top) + 1
    for y in range(ny1 - neck_h, ny1):
        for x in range(nx0, nx0 + neck_w):
            px[x, y] = shade(GLASS, x, nx0, nx0 + neck_w - 1)
    # 목 테(조금 넓게)
    ry = ny1 - neck_h
    for x in range(nx0 - 1, nx0 + neck_w + 1):
        px[x, ry] = GLASS[1] if x > nx0 else GLASS[0]
    # 코르크
    for y in range(ry - cork_h, ry):
        for x in range(nx0, nx0 + neck_w):
            px[x, y] = shade(CORK, x, nx0, nx0 + neck_w - 1)
    # 유리 반짝 (왼쪽 위)
    hx, hy = int(cx - body_r * 0.5), int(cy - body_r * 0.35 - tall * 0.5)
    for i in range(max(2, int(body_r * 0.5) + tall // 2)):
        if px[hx, hy + i][3]:
            px[hx, hy + i] = (255, 255, 255, 255)
    if px[hx + 1, hy - 1][3]:
        px[hx + 1, hy - 1] = (255, 255, 255, 255)
    return outline(img)


def cure():
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    px = img.load()
    x0, x1, y0, y1 = 8, 25, 11, 29
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            corner = (x in (x0, x1)) and (y in (y0, y1))
            if not corner:
                px[x, y] = shade(WHITE, x, x0, x1)
    # 바닥 그늘
    for x in range(x0 + 1, x1):
        px[x, y1] = WHITE[2]
    # 뚜껑
    for y in range(5, 11):
        for x in range(x0 - 1, x1 + 2):
            if (x in (x0 - 1, x1 + 1)) and y in (5, 10):
                continue
            px[x, y] = shade(LID, x, x0 - 1, x1 + 1)
    for x in range(x0, x1 + 1):
        px[x, 5] = LID[0] if x < x1 - 2 else LID[1]
    # 초록 십자
    cx, cy = 16, 20
    for d in range(-4, 5):
        for t in (0, 1):
            px[cx + t, cy + d] = GREEN[1]
            px[cx + d, cy + t] = GREEN[1]
    for d in range(-4, 0):
        px[cx, cy + d] = GREEN[0]
        px[cx + d, cy] = GREEN[0]
    # 반짝
    px[x0 + 1, y0 + 1] = (255, 255, 255, 255)
    px[x0 + 1, y0 + 2] = (255, 255, 255, 255)
    return outline(img)


ITEMS = {
    'heal-patch': potion(body_r=4, neck_w=4, neck_h=2, cork_h=3, cy=23, level=0.7, tall=8),  # 소형 = 가는 시험관꼴
    'battle-potion': potion(body_r=7, neck_w=4, neck_h=4, cork_h=3, cy=21, level=0.62),  # 중형 = 둥근 병
    'heal-salve': potion(body_r=10, neck_w=6, neck_h=3, cork_h=4, cy=20, level=0.66),  # 대형 = 큰 둥근 병
    'w-hp-potion': cure(),  # 치료제
}

if __name__ == '__main__':
    for k, im in ITEMS.items():
        im.save(os.path.join(OUT, f'item-{k}.png'))
        print('item-%s.png' % k, im.size)
