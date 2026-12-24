#!/usr/bin/env python3
"""탑 층 임시 그림 50장 (GDD 6-16·15, provisional): public/art/tower-floor-01.webp ~ 50.webp
한 장 = 144x40 도트(투명 여백 포함), 아래에서 위로 이어 붙으면 한 탑이 된다. 10층마다 그 구간 적 종족 분위기.
실행: python3 scripts/art/tower-floors.py [층 번호 ...]   (번호를 주면 그 층만 다시 만든다 - 사용자가 바꾼 png 는 건드리지 않는다)
"""
import os, random, sys
from PIL import Image, ImageDraw

W, H = 144, 40
OUT = os.path.join(os.path.dirname(__file__), '../../public/art')
INSET = [12, 14, 16, 18, 20]  # 구간마다 벽이 조금씩 좁아진다


def mix(a, b, t):
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


class Floor:
    def __init__(self, n):
        self.n, self.z, self.k = n, (n - 1) // 10, (n - 1) % 10
        self.im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.im)
        self.r = random.Random(n * 7919 + 17)
        self.x0, self.x1 = INSET[self.z], W - 1 - INSET[self.z]
        self.cx = W // 2
        self.kind = 'boss' if n % 10 == 0 else 'elite' if n % 5 == 0 else 'normal'

    def box(self, x, y, w, h, c):
        if w > 0 and h > 0:
            self.d.rectangle([x, y, x + w - 1, y + h - 1], fill=c)

    def px(self, x, y, c):
        if 0 <= x < W and 0 <= y < H:
            self.im.putpixel((int(x), int(y)), (*c, 255))

    def wall(self, base, brick=(12, 6), rough=.10, top=0):
        """벽돌 벽 + 왼쪽 밝고 오른쪽 어두운 둥근 느낌"""
        bw, bh = brick
        for y in range(top, H):
            row = y // bh
            for x in range(self.x0, self.x1 + 1):
                bx = x + (row % 2) * (bw // 2)
                c = base
                if y % bh == 0 or bx % bw == 0:
                    c = mix(c, (0, 0, 0), .26)
                elif y % bh == 1:
                    c = mix(c, (255, 255, 255), .10)
                h = random.Random((bx // bw) * 131 + row * 977 + self.n * 31).random()
                c = mix(c, (0, 0, 0), h * rough)
                t = (x - self.x0) / (self.x1 - self.x0)
                if t < .05: c = mix(c, (255, 255, 255), .20)
                elif t > .72: c = mix(c, (0, 0, 0), .16 if t < .86 else .32)
                self.px(x, y, c)

    def ledge(self, c, out=4, h=5, y=None):
        """층 바닥 턱 - 층과 층을 나눈다"""
        y = H - h if y is None else y
        x, w = self.x0 - out, self.x1 - self.x0 + 1 + out * 2
        self.box(x, y, w, h, c)
        self.box(x, y, w, 1, mix(c, (255, 255, 255), .30))
        self.box(x, y + h - 1, w, 1, mix(c, (0, 0, 0), .45))
        self.box(x + int(w * .8), y + 1, w - int(w * .8), h - 2, mix(c, (0, 0, 0), .25))

    def arch(self, cx, y, w, h, frame, hole, glow=None):
        x = cx - w // 2
        for i in range(w):
            t = abs(i - (w - 1) / 2) / (w / 2)
            top = y + round((1 - (1 - t * t) ** .5) * w * .5)
            for yy in range(top, y + h):
                edge = i < 1 or i >= w - 1 or yy <= top + 0
                self.px(x + i, yy, frame if edge else hole)
        if glow:
            self.box(x + 2, y + h - 3, w - 4, 2, glow)

    def lancet(self, cx, y, w, h, frame, glass, light):
        """뾰족 창"""
        for i in range(w):
            top = y + abs(i - w // 2)
            for yy in range(top, y + h):
                edge = i in (0, w - 1) or yy == top or yy == y + h - 1
                self.px(cx - w // 2 + i, yy, frame if edge else light if (i + yy) % 5 == 0 else glass)

    def spread(self, n, margin=14):
        a, b = self.x0 + margin, self.x1 - margin
        return [self.cx] if n == 1 else [round(a + (b - a) * i / (n - 1)) for i in range(n)]

    def cracks(self, c, n):
        for _ in range(n):
            x, y = self.r.randint(self.x0 + 6, self.x1 - 8), self.r.randint(2, 22)
            for _ in range(self.r.randint(5, 10)):
                self.px(x, y, c); x += self.r.choice([-1, 0, 1]); y += 1

    def torch(self, x, y, c=(255, 190, 90)):
        self.box(x, y + 3, 2, 6, (70, 50, 36)); self.box(x - 1, y, 4, 3, c); self.box(x, y - 2, 2, 2, mix(c, (255, 255, 255), .5))

    def banner(self, x, y, w, h, c, mark, cross=False):
        self.box(x, y, w, h, c); self.box(x, y, w, 1, mix(c, (255, 255, 255), .4)); self.box(x + w - 1, y, 1, h, mix(c, (0, 0, 0), .35))
        for i in range(w):
            if i % 4 < 2: self.px(x + i, y + h, c)
        if cross: self.box(x + w // 2 - 1, y + 3, 2, h - 6, mark); self.box(x + 2, y + h // 2 - 1, w - 4, 2, mark)
        else: self.box(x + 3, y + 5, w - 6, w - 6, mark); self.box(x + 5, y + 7, w - 10, w - 10, c); self.box(x + 3, y + h - 6, w - 6, 1, mark)

    def mask(self, cx, y, s=1):
        """호로 가면"""
        c, k = (232, 226, 208), (40, 30, 34)
        w = 9 * s
        for i in range(-w, w + 1):
            for j in range(0, 14 * s):
                if (i / w) ** 2 + ((j - 6 * s) / (8 * s)) ** 2 <= 1: self.px(cx + i, y + j, c if i < w * .45 else mix(c, k, .22))
        for sgn in (-1, 1):
            self.box(cx + sgn * 4 * s - (2 * s if sgn > 0 else s), y + 4 * s, 3 * s, 2 * s, k)
            self.px(cx + sgn * 4 * s, y + 5 * s, (236, 170, 60))
        for i in range(-w + 3 * s, w - 2 * s, 2): self.box(cx + i, y + 10 * s, 1, 3 * s, k)

    def save(self):
        self.im.save(os.path.join(OUT, f'tower-floor-{self.n:02d}.webp'), lossless=True, quality=100, method=6)


# ── 1~10층: 호로 — 웨코문도 모래 돌탑, 뼈·가면 ──
def hollow(f):
    base = mix((168, 156, 134), (132, 122, 112), f.k / 9)
    dark, bone, hole = (58, 50, 48), (222, 214, 194), (30, 24, 30)
    f.wall(base, (14, 7), .16); f.cracks(mix(base, (0, 0, 0), .5), 2 + f.k % 4); f.ledge(mix(base, (0, 0, 0), .16), 3 + f.k % 2)
    def rib(x, s):
        for y in range(4, 34): f.box(x + s * round(4 * (1 - ((y - 19) / 15) ** 2)), y, 2, 1, bone if y % 6 else mix(bone, dark, .3))
    if f.n == 1:
        f.arch(f.cx, 6, 30, 30, bone, hole, (120, 84, 60)); f.torch(44, 14); f.torch(98, 14)
        for x in range(4, W - 4):  # 모래 언덕
            h = round(5 + 3 * abs(((x * 3) % 37) / 37 - .5) + (4 if x < 26 or x > 118 else 0))
            f.box(x, H - h, 1, h, mix((206, 184, 140), dark, .12 if x % 5 else .22))
    elif f.kind == 'boss':
        f.arch(f.cx, 1, 48, 35, bone, hole)
        for i in range(-20, 21, 5):
            for j in range(6): f.box(f.cx + i - (5 - j) // 2, 8 + abs(i) // 4 + j, max(1, 5 - j), 1, bone); f.box(f.cx + i - (5 - j) // 2, 34 - j, max(1, 5 - j), 1, bone)
        f.box(f.cx - 8, 18, 5, 3, (226, 90, 60)); f.box(f.cx + 4, 18, 5, 3, (226, 90, 60))
        for x in (24, 32): rib(x, -1); rib(W - 2 - x, 1)
    elif f.kind == 'elite':
        f.mask(f.cx, 6, 1); f.arch(38, 10, 12, 22, dark, hole); f.arch(106, 10, 12, 22, dark, hole); f.torch(56, 14); f.torch(86, 14)
    else:
        n, w, h = [(3, 9, 18), (2, 14, 20), (4, 7, 14), (1, 18, 24), (0, 0, 0), (5, 6, 16), (2, 10, 12), (3, 12, 20)][[2, 3, 4, 6, 7, 8, 9].index(f.n)]
        if n:
            for i, x in enumerate(f.spread(n, 20)): f.arch(x, 8 + (i * f.k) % 4, w, h, dark, hole, (150, 96, 60) if (i + f.k) % 3 == 0 else None)
        if f.n in (3, 7): rib(20, -1); rib(28, -1); rib(114, 1); rib(122, 1)
        if f.n in (4, 8):
            for x in range(f.x0 + 4, f.x1 - 4, 11): f.box(x, 27, 3, 7, bone); f.box(x - 1, 26, 5, 2, bone)
        if f.n == 7:
            for i in range(9): f.box(40 + i * 7, 10 + abs(i - 4), 4, 14 - abs(i - 4), bone); f.box(43 + i * 7, 11 + abs(i - 4), 1, 13 - abs(i - 4), mix(bone, dark, .4))
        if f.n == 9: f.mask(36, 12); f.mask(108, 12)
        if f.n == 6: f.banner(66, 4, 12, 22, (110, 48, 46), bone)


# ── 11~20층: 인간 — 밤 도시 건물 ──
def human(f):
    base = [(112, 118, 130), (126, 100, 88), (100, 112, 116), (128, 122, 112), (92, 98, 116)][f.k % 5]
    dark, lit, off, steel = (38, 42, 54), (255, 214, 120), (58, 72, 96), (164, 172, 182)
    f.wall(base, (8, 4) if f.k % 5 == 1 else (24, 10), .07); f.ledge(mix(base, (255, 255, 255), .12), 2, 4)
    def win(x, y, w, h, on):
        f.box(x - 1, y - 1, w + 2, h + 2, dark); f.box(x, y, w, h, lit if on else off); f.box(x + w // 2, y, 1, h, dark)
        f.box(x, y, w, 1, mix(lit if on else off, (255, 255, 255), .4)); f.box(x - 2, y + h + 1, w + 4, 1, steel)
    def ac(x, y): f.box(x, y, 9, 6, steel); f.box(x + 1, y + 1, 4, 4, dark); f.box(x + 2, y + 2, 2, 2, steel); f.box(x, y + 6, 9, 1, dark)
    def sign(x, y, w, h, c):
        f.box(x, y, w, h, dark); f.box(x + 1, y + 1, w - 2, h - 2, c)
        for yy in range(y + 3, y + h - 2, 4): f.box(x + 3, yy, w - 6, 2, (250, 244, 230))
    if f.kind == 'boss':
        f.box(38, 4, 68, 32, dark); f.box(41, 13, 62, 23, (86, 94, 110))
        for y in range(14, 36, 3): f.box(41, y, 62, 1, (120, 130, 148))
        f.box(62, 20, 20, 16, (20, 22, 30)); f.box(71, 20, 2, 16, steel); f.box(66, 28, 3, 2, lit); f.box(75, 28, 3, 2, lit)
        f.box(42, 5, 60, 7, (170, 42, 60))
        for x in range(46, 98, 7): f.box(x, 7, 4, 3, (255, 226, 170))
        for x in (24, 112): win(x, 8, 8, 9, True); win(x, 22, 8, 9, False)
    elif f.kind == 'elite':
        for x in (20, 34, 98, 112): win(x, 9, 9, 13, x in (34, 112))
        sign(52, 3, 40, 11, (52, 120, 170)); f.box(58, 17, 28, 19, dark); f.box(60, 19, 24, 17, lit); f.box(71, 19, 2, 17, dark); f.box(64, 24, 5, 12, (90, 60, 44))
    else:
        i = [11, 12, 13, 14, 16, 17, 18, 19].index(f.n)
        cols, w, h = [(5, 10, 14), (4, 12, 16), (6, 8, 12), (3, 20, 14), (7, 7, 18), (4, 14, 10), (5, 9, 16), (2, 30, 16)][i]
        for j, x in enumerate(f.spread(cols, 12 if w < 30 else 22)): win(x - w // 2, 8 + (i % 3), w, h, f.r.random() < .5)
        if i == 0: f.box(60, 20, 24, 16, dark); f.box(62, 22, 9, 14, (120, 80, 56)); f.box(73, 22, 9, 14, (120, 80, 56)); f.box(56, 17, 32, 3, (150, 60, 56))
        if i in (1, 4): ac(28, 27); ac(100, 27)
        if i in (2, 6): sign(f.x1 - 8, 2, 12, 30, (176, 70, 84) if i == 2 else (70, 140, 110))
        if i == 3:  # 빨래
            f.box(22, 26, 100, 1, steel)
            for j, c in enumerate([(220, 220, 224), (170, 80, 80), (90, 120, 170), (222, 200, 140), (120, 160, 120), (220, 220, 224)]): f.box(28 + j * 16, 27, 8, 6, c)
        if i == 5:  # 난간
            f.box(18, 26, 108, 1, steel); f.box(18, 34, 108, 1, steel)
            for x in range(18, 126, 4): f.box(x, 26, 1, 9, steel)
        if i in (0, 7): f.box(f.x0 + 3, 0, 2, H, mix(steel, dark, .4)); f.box(f.x0 + 2, 12, 4, 2, dark)
        if i == 7:
            for x in (58, 84): f.box(x, 0, 1, 34, dark)
            f.box(62, 6, 20, 6, (190, 150, 60)); f.box(65, 8, 14, 2, dark)


# ── 21~30층: 사신 — 정령정 흰 벽·검은 나무·기와 ──
def shinigami(f):
    white, wood, tile, red, gold = (218, 210, 194), (66, 50, 44), (74, 88, 104), (168, 56, 48), (214, 176, 90)
    f.wall(white, (40, 40), .03); f.box(f.x0, 0, f.x1 - f.x0 + 1, 2, wood)
    f.box(f.x0, 0, 3, H, wood); f.box(f.x1 - 2, 0, 3, H, mix(wood, (0, 0, 0), .3))
    def roof(y, out=9):
        for j in range(6):
            x = f.x0 - out + (5 - j); w = f.x1 - f.x0 + 1 + (out - (5 - j)) * 2
            f.box(x, y + j, w, 1, mix(tile, (255, 255, 255) if j < 1 else (0, 0, 0), .3 if j < 1 else j * .07))
            for q in range(x + (j % 2), x + w, 5): f.px(q, y + j, mix(tile, (0, 0, 0), .45))
        f.box(f.x0 - out - 1, y + 3, 3, 3, mix(tile, (255, 255, 255), .2)); f.box(f.x1 + out - 1, y + 3, 3, 3, tile)
    def shoji(x, y, w, h, on=True):
        f.box(x, y, w, h, wood); f.box(x + 1, y + 1, w - 2, h - 2, (250, 226, 164) if on else (196, 190, 180))
        for xx in range(x + 5, x + w - 1, 5): f.box(xx, y, 1, h, wood)
        for yy in range(y + 6, y + h - 1, 6): f.box(x, yy, w, 1, wood)
    def lantern(x, y, c=(232, 108, 70)): f.box(x + 2, y - 2, 1, 2, wood); f.box(x, y, 5, 7, c); f.box(x + 1, y + 1, 1, 5, (255, 214, 150)); f.box(x, y, 5, 1, wood); f.box(x, y + 6, 5, 1, wood)
    roof(H - 6, 7 + f.k % 3)
    if f.kind == 'boss':
        f.box(34, 3, 76, 5, red); f.box(30, 2, 84, 2, mix(red, (0, 0, 0), .4)); f.box(40, 11, 64, 3, red); f.box(40, 8, 6, 26, red); f.box(98, 8, 6, 26, red)
        f.box(50, 14, 44, 20, wood); f.box(71, 14, 2, 20, (30, 22, 22))
        for x in (54, 61, 78, 85):
            for y in (17, 22, 27): f.box(x, y, 3, 3, gold)
        f.box(66, 4, 12, 9, wood); f.box(68, 6, 8, 5, gold); lantern(26, 14); lantern(113, 14)
    elif f.kind == 'elite':
        shoji(24, 8, 22, 22); shoji(98, 8, 22, 22); f.box(56, 5, 32, 29, wood); f.box(59, 8, 26, 26, (36, 30, 34))
        f.box(56, 6, 32, 9, (56, 70, 120)); f.box(66, 6, 1, 9, wood); f.box(77, 6, 1, 9, wood); f.box(69, 8, 6, 5, white); lantern(50, 10); lantern(89, 10)
    else:
        i = [21, 22, 23, 24, 26, 27, 28, 29].index(f.n)
        n, w, h = [(3, 24, 20), (4, 16, 20), (2, 38, 18), (5, 14, 12), (1, 70, 20), (3, 18, 24), (2, 22, 22), (6, 10, 22)][i]
        for j, x in enumerate(f.spread(n, 20 if n > 2 else 30)): shoji(x - w // 2, 7 if h > 14 else 9, w, h, (j + i) % 3 != 1)
        if i in (0, 3, 5): [lantern(x, 24 if i == 3 else 9) for x in ((44, 95) if i != 3 else (30, 50, 90, 110))]
        if i == 2: f.banner(66, 5, 12, 22, (60, 60, 70), white)
        if i == 4: f.box(f.x0, 28, f.x1 - f.x0 + 1, 2, red); [f.box(x, 28, 2, 6, red) for x in range(f.x0 + 4, f.x1, 10)]
        if i == 6:  # 벚나무 가지
            for j in range(26): f.px(60 + j, 22 - j // 3, wood); f.px(60 + j, 23 - j // 3, wood)
            for _ in range(46): f.box(f.r.randint(58, 88), f.r.randint(8, 24), 2, 2, f.r.choice([(236, 176, 190), (246, 208, 214), (214, 140, 160)]))
        if i == 1: f.box(f.x0 + 3, 18, f.x1 - f.x0 - 5, 1, wood)
        if i == 7: f.box(f.x0 + 3, 4, f.x1 - f.x0 - 5, 2, gold)


# ── 31~40층: 퀸시 — 흰 대리석·푸른 유리 ──
def quincy(f):
    base = mix((196, 206, 220), (164, 180, 206), f.k / 9)
    dark, glass, light, blue, silver = (70, 84, 112), (62, 120, 190), (170, 220, 250), (44, 74, 140), (232, 238, 246)
    f.wall(base, (18, 9), .06); f.ledge(mix(base, (255, 255, 255), .25), 4, 5)
    for x in (f.x0, f.x1 - 5): f.box(x, 0, 6, H - 5, mix(base, (255, 255, 255), .3) if x == f.x0 else mix(base, (0, 0, 0), .18)); f.box(x, 0, 1, H - 5, dark)
    def cross(cx, y, s, c):  # 퀸시 십자
        f.box(cx - 1, y, 3, s * 2 + 4, c); f.box(cx - s, y + s - 1, s * 2 + 1, 3, c)
        for q in (-s, s): f.box(cx + q - 1, y + s - 2, 3, 5, c)
    if f.kind == 'boss':
        f.lancet(f.cx, 0, 52, 36, silver, (32, 42, 74), (32, 42, 74)); f.box(56, 22, 32, 14, blue); f.box(71, 22, 2, 14, silver)
        for r, c in ((9, silver), (7, glass), (4, light), (2, silver)):
            f.d.ellipse([f.cx - r, 12 - r, f.cx + r, 12 + r], fill=c)
        cross(f.cx, 6, 5, silver)
        for x in (32, 111): f.lancet(x, 6, 11, 26, dark, glass, light)
    elif f.kind == 'elite':
        f.d.ellipse([f.cx - 14, 2, f.cx + 14, 30], fill=blue); cross(f.cx, 6, 8, silver)
        for x in (36, 107): f.banner(x - 6, 4, 13, 24, blue, silver, True)
        f.torch(54, 16, light); f.torch(88, 16, light)
    else:
        i = [31, 32, 33, 34, 36, 37, 38, 39].index(f.n)
        n, w, h = [(3, 13, 26), (5, 9, 24), (2, 19, 28), (4, 11, 20), (7, 7, 22), (1, 25, 30), (3, 17, 22), (4, 9, 28)][i]
        for x in f.spread(n, 20 if n < 5 else 14): f.lancet(x, 4 + (28 - h) // 2, w, h, dark, glass, light)
        if i in (0, 6): [f.banner(x, 6, 9, 20, blue, silver, True) for x in ((48, 87) if i == 0 else (46, 89))]
        if i == 2: cross(f.cx, 8, 8, blue)
        if i == 3: [f.box(x, 26, 2, 8, silver) for x in range(f.x0 + 8, f.x1 - 8, 5)]; f.box(f.x0 + 6, 25, f.x1 - f.x0 - 12, 2, silver)
        if i == 5: [f.torch(x, 14, light) for x in (32, 48, 94, 110)]
        if i == 7:  # 고드름
            for x in range(f.x0 + 4, f.x1 - 4, 6): f.box(x, 0, 3, 3 + (x * 7) % 5, light); f.px(x + 1, 4 + (x * 7) % 5, silver)
        if i == 4: f.box(f.x0 + 6, 2, f.x1 - f.x0 - 11, 2, blue)


# ── 41~50층: 네 종족이 섞인 검은 탑 ──
def mixed(f):
    base = mix((74, 66, 92), (48, 40, 66), f.k / 9)
    glow = [(150, 110, 230), (190, 90, 200), (110, 130, 240)][f.k % 3]
    dark, bone, gold = (20, 16, 30), (226, 218, 204), (216, 178, 92)
    f.wall(base, (16, 8), .22, top=22 if f.n == 50 else 0)
    if f.n != 50:
        f.cracks(glow, 3 + f.k % 3)
    f.ledge(mix(base, (255, 255, 255), .12), 5, 5)
    for x in range(f.x0 - 3, f.x1 + 4, 9): f.box(x, H - 3, 2, 1, glow)
    if f.n == 50:  # 꼭대기
        for cx, w, top in ((30, 13, 12), (113, 13, 12), (50, 11, 7), (93, 11, 7)):
            for y in range(top, 24): f.box(cx - min(w // 2, (y - top) // 2 + 1), y, 2 * min(w // 2, (y - top) // 2 + 1) + 1, 1, mix(base, (255, 255, 255), .1) if y % 4 else base)
            f.box(cx, top - 3, 1, 4, gold); f.box(cx - 1, top + 9, 3, 4, glow)
        for y in range(3, 36):
            hw = min(17, (y - 3) + 2); f.box(f.cx - hw, y, hw * 2, 1, mix(base, (255, 255, 255), .16)); f.px(f.cx - hw, y, gold); f.px(f.cx + hw - 1, y, gold)
        f.box(f.cx - 1, 0, 2, 5, gold); f.box(f.cx - 3, 2, 6, 1, gold)
        f.lancet(f.cx, 10, 19, 25, gold, dark, glow); f.d.ellipse([f.cx - 4, 17, f.cx + 4, 25], fill=glow); f.d.ellipse([f.cx - 2, 19, f.cx + 2, 23], fill=(250, 240, 255))
        f.torch(44, 24, glow); f.torch(98, 24, glow)
        return
    if f.kind == 'elite':
        f.d.ellipse([f.cx - 14, 3, f.cx + 14, 31], fill=gold); f.d.ellipse([f.cx - 12, 5, f.cx + 12, 29], fill=dark); f.d.ellipse([f.cx - 7, 10, f.cx + 7, 24], fill=glow); f.d.ellipse([f.cx - 2, 11, f.cx + 2, 23], fill=dark)
        for x in (34, 109): f.lancet(x, 6, 13, 24, gold, dark, glow)
        return
    race = (f.n - 41) % 4  # races.json 의 41~50 순서: 사신 · 퀸시 · 인간 · 호로
    second = f.n > 45
    if race == 0:
        for x in ((34, 72, 109) if not second else (50, 94)):
            f.box(x - 9, 9, 19, 20, (90, 52, 48)); f.box(x - 7, 11, 15, 16, (240, 190, 130) if x != 72 else (150, 110, 100))
            for q in (-3, 2): f.box(x + q, 11, 1, 16, (90, 52, 48))
            f.box(x - 7, 18, 15, 1, (90, 52, 48))
        f.box(f.x0 - 3, 2, f.x1 - f.x0 + 7, 3, (150, 50, 50))
        if second: f.banner(66, 7, 12, 20, (150, 50, 50), bone)
    elif race == 1:
        for x in f.spread(5 if not second else 3, 14): f.lancet(x, 4, 11 if not second else 17, 28, (150, 170, 210), (40, 60, 120), (130, 190, 250))
        if second: f.torch(50, 14, (150, 210, 255)); f.torch(92, 14, (150, 210, 255))
    elif race == 2:
        for j, x in enumerate(f.spread(6 if not second else 4, 12)):
            f.box(x - 5, 8, 10, 12, dark); f.box(x - 4, 9, 8, 10, (255, 206, 110) if (j * 5 + f.n) % 3 else (62, 60, 92)); f.box(x, 9, 1, 10, dark)
        f.box(f.x0 + 4, 26, f.x1 - f.x0 - 8, 1, (150, 150, 170)); [f.box(x, 26, 1, 8, (150, 150, 170)) for x in range(f.x0 + 4, f.x1 - 3, 5)]
        if second: f.box(60, 3, 24, 5, (190, 60, 110))
    else:
        f.mask(f.cx, 8); f.arch(38, 8, 13, 24, bone, dark, glow); f.arch(105, 8, 13, 24, bone, dark, glow)
        if second: f.mask(38, 12); f.mask(105, 12)


if __name__ == '__main__':
    want = [int(a) for a in sys.argv[1:]] or range(1, 51)
    for n in want:
        if os.path.exists(os.path.join(OUT, f'tower-floor-{n:02d}.png')):
            print(f'{n}층: 사용자가 바꾼 png 가 있어 건너뜀'); continue
        f = Floor(n)
        [hollow, human, shinigami, quincy, mixed][f.z](f)
        f.save()
