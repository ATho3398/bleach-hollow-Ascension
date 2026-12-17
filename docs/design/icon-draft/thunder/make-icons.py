"""뇌 속성 아이콘 시안 (64×64, 1칸 = 1픽셀) — 게임에 안 들어감.

실행: python3 docs/design/icon-draft/thunder/make-icons.py
결과: png/<id>.png (64×64) · icons.json (목록). 비교 페이지 index.html, 캡처 sheet.png

- 70% = 이펙트만(투명 바탕) — 지금 블록 그림(public/art/block)과 같은 결
- 30% = 바탕까지 있는 도트 일러스트
"""
import json, math, os, random
import numpy as np
from PIL import Image, ImageDraw

S = 64
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'png')
os.makedirs(OUT, exist_ok=True)

# ---------- 팔레트 ----------
TH = dict(glowO=(255, 204, 60), glowI=(255, 214, 80), edge=(206, 120, 20),
          mid=(255, 194, 38), hi=(255, 238, 140), core=(255, 255, 244))
FI = dict(glowO=(255, 120, 40), glowI=(255, 150, 60), edge=(150, 32, 20),
          mid=(232, 76, 28), hi=(255, 162, 44), core=(255, 236, 150))

# ---------- 기본 도구 ----------
def canvas():
    return np.zeros((S, S, 4), dtype=np.float32)

def empty():
    return np.zeros((S, S), dtype=bool)

def paint(img, mask, rgb, a=255):
    """mask 칸에 색을 덮는다(알파 합성)."""
    a = a / 255.0
    da = img[..., 3:4] / 255.0
    src = np.array(rgb, dtype=np.float32)
    oa = a + da * (1 - a)
    oc = np.where(oa > 0, (src * a + img[..., :3] * da * (1 - a)) / np.maximum(oa, 1e-6), 0)
    m = mask[..., None]
    img[..., :3] = np.where(m, oc, img[..., :3])
    img[..., 3:4] = np.where(m, oa * 255, img[..., 3:4])

def dilate(m, n=1, square=False):
    m = m.copy()
    for _ in range(n):
        d = m.copy()
        d[1:] |= m[:-1]; d[:-1] |= m[1:]; d[:, 1:] |= m[:, :-1]; d[:, :-1] |= m[:, 1:]
        if square:
            d[1:, 1:] |= m[:-1, :-1]; d[:-1, :-1] |= m[1:, 1:]
            d[1:, :-1] |= m[:-1, 1:]; d[:-1, 1:] |= m[1:, :-1]
        m = d
    return m

def erode(m, n=1):
    return ~dilate(~m, n)

def shift(m, dx, dy):
    r = np.zeros_like(m)
    ys = slice(max(dy, 0), S + min(dy, 0)); yd = slice(max(-dy, 0), S + min(-dy, 0))
    xs = slice(max(dx, 0), S + min(dx, 0)); xd = slice(max(-dx, 0), S + min(-dx, 0))
    r[ys, xs] = m[yd, xd]
    return r

YY, XX = np.mgrid[:S, :S]

def disk(m, cx, cy, r):
    m |= (XX + 0.5 - cx) ** 2 + (YY + 0.5 - cy) ** 2 <= r * r
    ix, iy = int(cx), int(cy)
    if 0 <= ix < S and 0 <= iy < S:
        m[iy, ix] = True

def stroke(m, pts, rfun, step=0.25):
    """여러 점을 잇는 선 — t(0~1) 에 따라 굵기 rfun(t)."""
    seg = [math.dist(pts[i], pts[i + 1]) for i in range(len(pts) - 1)]
    total = sum(seg) or 1
    acc = 0
    for i, L in enumerate(seg):
        n = max(1, int(L / step))
        for k in range(n + 1):
            u = k / n
            x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u
            y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u
            disk(m, x, y, rfun((acc + L * u) / total))
        acc += L

def poly(pts):
    im = Image.new('1', (S, S), 0)
    ImageDraw.Draw(im).polygon([tuple(p) for p in pts], fill=1)
    return np.array(im, dtype=bool)

def ellipse_ring(cx, cy, rx, ry, w=1.0, a0=0, a1=360, rot=0):
    m = empty(); pts = []
    for k in range(0, 241):
        a = math.radians(a0 + (a1 - a0) * k / 240)
        x, y = rx * math.cos(a), ry * math.sin(a)
        c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot))
        pts.append((cx + x * c - y * s, cy + x * s + y * c))
    stroke(m, pts, lambda t: w)
    return m

def arc_pts(cx, cy, R, a0, a1, n=60, jitter=0.0, rng=None):
    pts = []
    for k in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * k / n)
        r = R + (jitter * (1 if k % 2 else -1) * rng.uniform(0.4, 1) if jitter and 0 < k < n else 0)
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts

def bolt_pts(x0, y0, x1, y1, n, amp, rng):
    dx, dy = x1 - x0, y1 - y0
    L = math.hypot(dx, dy) or 1
    px, py = -dy / L, dx / L
    pts = [(x0, y0)]
    sgn = rng.choice([-1, 1])
    for i in range(1, n):
        t = i / n + rng.uniform(-0.25, 0.25) / n
        o = amp * sgn * rng.uniform(0.45, 1.0); sgn = -sgn
        pts.append((x0 + dx * t + px * o, y0 + dy * t + py * o))
    pts.append((x1, y1))
    return pts

def glow_fx(img, body, pal, glow=True, inner=(1, 2), big=False):
    """몸통 마스크 → 빛 번짐 + 테두리 + 몸 + 밝은 속 + 흰 심."""
    if glow:
        paint(img, dilate(body, 4 if big else 3), pal['glowO'], 30)
        paint(img, dilate(body, 2), pal['glowI'], 64)
    paint(img, dilate(body, 1), pal['edge'])
    paint(img, body, pal['mid'])
    hi = erode(body, inner[0])
    paint(img, hi, pal['hi'])
    core = erode(body, inner[1])
    paint(img, core, pal['core'])
    return img

def thin_bolt(img, pts, pal, r=0.55, glow=True):
    """가는 번개(1~2칸): 테두리 없이 몸·심만."""
    b = empty(); stroke(b, pts, lambda t: r)
    if glow:
        paint(img, dilate(b, 2), pal['glowI'], 70)
    paint(img, dilate(b, 1), pal['mid'])
    paint(img, b, pal['core'])

def spark(img, x, y, size, pal):
    x, y = int(x), int(y)
    m = empty(); c = empty()
    if 0 <= x < S and 0 <= y < S:
        c[y, x] = True
    for k in range(1, size + 1):
        for dx, dy in ((k, 0), (-k, 0), (0, k), (0, -k)):
            if 0 <= x + dx < S and 0 <= y + dy < S:
                m[y + dy, x + dx] = True
    paint(img, m, pal['mid'] if size > 1 else pal['hi'])
    paint(img, c, pal['core'])

def tapered_crescent(cx, cy, R, a0, a1, w, rng=None, jitter=0.0):
    m = empty()
    pts = arc_pts(cx, cy, R, a0, a1, n=24 if jitter else 60, jitter=jitter, rng=rng)
    stroke(m, pts, lambda t: 0.35 + w * math.sin(math.pi * t) ** 0.9)
    return m

def fang(x0, y0, x1, y1, w, bend=0.0):
    """밑동 굵고 끝이 뾰족한 송곳니(살짝 휜)."""
    m = empty(); pts = []
    dx, dy = x1 - x0, y1 - y0; L = math.hypot(dx, dy)
    px, py = -dy / L, dx / L
    for k in range(31):
        t = k / 30
        o = bend * math.sin(math.pi * t)
        pts.append((x0 + dx * t + px * o, y0 + dy * t + py * o))
    stroke(m, pts, lambda t: 0.3 + w * (1 - t) ** 1.1)
    return m

def slash(x0, y0, x1, y1, w, bend=0.0, head=0.5):
    """가운데가 굵고 양 끝이 가는 베기 줄기(살짝 휜). head = 가장 굵은 자리(0~1)."""
    m = empty(); pts = []
    dx, dy = x1 - x0, y1 - y0; L = math.hypot(dx, dy)
    px, py = -dy / L, dx / L
    for k in range(41):
        t = k / 40; o = bend * math.sin(math.pi * t)
        pts.append((x0 + dx * t + px * o, y0 + dy * t + py * o))
    def r(t):
        u = t / head if t < head else (1 - t) / (1 - head)
        return 0.3 + w * max(u, 0) ** 0.8
    stroke(m, pts, r)
    return m

def tooth(bx, by, w, h, lean=0.0, down=True):
    """이빨 하나: 밑동 폭 w, 길이 h, 끝이 lean 만큼 옆으로 휨. down=True 면 아래를 향함."""
    sg = 1 if down else -1
    pts = [(bx - w / 2, by), (bx + w / 2, by)]
    for k in range(1, 9):
        t = k / 8
        half = (w / 2) * (1 - t) ** 0.85
        cx = bx + lean * t * t
        pts.append((cx + half, by + sg * h * t))
    pts.append((bx + lean, by + sg * h))
    for k in range(8, 0, -1):
        t = k / 8
        half = (w / 2) * (1 - t) ** 0.85
        cx = bx + lean * t * t
        pts.append((cx - half, by + sg * h * t))
    return poly(pts)

def horn(p0, pc, p1, w, power=0.8):
    """휜 송곳니: p0(밑동) → pc(휨) → p1(끝) 2차 곡선, 밑동 폭 w 에서 끝 0 으로."""
    cen = []
    for k in range(25):
        t = k / 24
        x = (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * pc[0] + t * t * p1[0]
        y = (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * pc[1] + t * t * p1[1]
        cen.append((t, x, y))
    L, R = [], []
    for i, (t, x, y) in enumerate(cen):
        a = cen[max(i - 1, 0)]; b = cen[min(i + 1, len(cen) - 1)]
        dx, dy = b[1] - a[1], b[2] - a[2]; n = math.hypot(dx, dy) or 1
        nx, ny = -dy / n, dx / n
        h = (w / 2) * (1 - t) ** power
        L.append((x + nx * h, y + ny * h)); R.append((x - nx * h, y - ny * h))
    return poly(L + R[::-1])

# ---------- 일러스트 바탕 ----------
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0

def sky(img, stops):
    """위→아래 색 띠, 띠 사이는 4×4 바이어 디더."""
    n = len(stops) - 1
    for y in range(S):
        f = y / (S - 1) * n
        i = min(int(f), n - 1); u = f - i
        for x in range(S):
            c = stops[i + 1] if u > BAYER[y % 4, x % 4] else stops[i]
            img[y, x, :3] = c; img[y, x, 3] = 255

def frame(img):
    """도트 1칸 테두리 2px + 귀퉁이 계단."""
    m = empty(); m[:2, :] = m[-2:, :] = m[:, :2] = m[:, -2:] = True
    paint(img, m, (18, 16, 30))
    inner = empty(); inner[2, 2:-2] = inner[2:-2, 2] = True
    paint(img, inner, (255, 255, 255), 26)
    for (y, x) in ((0, 0), (0, 1), (1, 0), (0, S - 1), (0, S - 2), (1, S - 1),
                   (S - 1, 0), (S - 2, 0), (S - 1, 1), (S - 1, S - 1), (S - 2, S - 1), (S - 1, S - 2)):
        img[y, x] = 0

def cloud(img, blobs, dark=(44, 40, 70), mid=(78, 72, 112), light=(132, 124, 168), line=(24, 20, 40)):
    m = empty()
    for (x, y, r) in blobs:
        disk(m, x, y, r)
    paint(img, dilate(m, 1), line)
    paint(img, m, mid)
    paint(img, m & ~shift(m, 0, 2), light)
    paint(img, m & ~shift(m, 0, -3), dark)
    return m

def stars(img, rng, n, ymax=40):
    for _ in range(n):
        x, y = rng.randrange(3, S - 3), rng.randrange(3, ymax)
        img[y, x, :3] = (200, 196, 230); img[y, x, 3] = 255

# ---------- 아이콘들 ----------
ICONS = []

def icon(id, group, name, kind, note):
    def deco(fn):
        ICONS.append(dict(id=id, group=group, name=name, kind=kind, note=note, fn=fn))
        return fn
    return deco

# ===== 뇌 속성 후보 5 =====
@icon('el-a', '속성', '뇌 ① 번개', 'effect', '굵은 번개 한 줄기 — 가장 바로 읽힘')
def _(img, rng):
    body = poly([(41, 3), (13, 35), (29, 35), (20, 61), (51, 25), (35, 25), (46, 3)])
    glow_fx(img, body, TH, inner=(2, 4), big=True)
    for (x, y, s) in ((53, 9, 2), (9, 50, 1), (56, 40, 1), (12, 14, 1)):
        spark(img, x, y, s, TH)

@icon('el-b', '속성', '뇌 ② 번개 구슬', 'effect', '빛 구슬 + 튀는 전류')
def _(img, rng):
    orb = empty(); disk(orb, 32, 32, 12)
    paint(img, dilate(orb, 6), TH['glowO'], 30)
    paint(img, dilate(orb, 3), TH['glowI'], 70)
    paint(img, dilate(orb, 1), TH['edge'])
    paint(img, orb, TH['mid'])
    i1 = empty(); disk(i1, 30, 30, 8.5); paint(img, i1 & orb, TH['hi'])
    i2 = empty(); disk(i2, 28.5, 28.5, 4.5); paint(img, i2, TH['core'])
    for a in (20, 95, 160, 230, 300):
        r0 = 12
        x0 = 32 + r0 * math.cos(math.radians(a)); y0 = 32 + r0 * math.sin(math.radians(a))
        x1 = 32 + 28 * math.cos(math.radians(a + rng.uniform(-12, 12))); y1 = 32 + 28 * math.sin(math.radians(a + rng.uniform(-12, 12)))
        thin_bolt(img, bolt_pts(x0, y0, x1, y1, 4, 2.6, rng), TH, r=0.5)

@icon('el-c', '속성', '뇌 ③ 먹구름 벼락', 'illust', '밤하늘 먹구름에서 떨어지는 벼락')
def _(img, rng):
    sky(img, [(14, 12, 30), (26, 22, 52), (44, 36, 78), (60, 48, 96)])
    stars(img, rng, 10, 20)
    pts = bolt_pts(30, 22, 36, 60, 6, 5, rng)
    b = empty(); stroke(b, pts, lambda t: 1.4 - 0.6 * t)
    paint(img, dilate(b, 4), TH['glowO'], 40)
    br = bolt_pts(pts[2][0], pts[2][1], 14, 46, 4, 3, rng)
    thin_bolt(img, br, TH, r=0.5)
    glow_fx(img, b, TH, glow=True, inner=(1, 9))
    paint(img, b & erode(dilate(b, 1), 2), TH['core'])
    cloud(img, [(12, 12, 9), (24, 9, 11), (38, 11, 10), (52, 13, 9), (30, 18, 9), (46, 19, 7), (16, 20, 6)])
    g = poly([(0, 64), (0, 58), (20, 56), (40, 59), (64, 56), (64, 64)])
    paint(img, g, (20, 18, 34))
    paint(img, g & ~shift(g, 0, 1), (64, 54, 70))
    hit = empty(); disk(hit, 36, 60, 7)
    paint(img, hit & ~g, TH['glowI'], 70)
    paint(img, hit & g & ~shift(g, 0, 1), TH['hi'])
    frame(img)

@icon('el-d', '속성', '뇌 ④ 세 갈래 문장', 'effect', '고리 안 세 갈래 번개 — 문장(紋章) 느낌')
def _(img, rng):
    ring = empty(); disk(ring, 32, 32, 27); r2 = empty(); disk(r2, 32, 32, 22.5)
    ring &= ~r2
    glow_fx(img, ring, TH, glow=True, inner=(1, 9))
    paint(img, ring & ~shift(ring, 1, 1) & shift(ring, 0, 0), TH['hi'])
    tri = []
    for a in (-90, 30, 150):
        x1 = 32 + 19 * math.cos(math.radians(a)); y1 = 32 + 19 * math.sin(math.radians(a))
        tri.append((x1, y1))
    body = empty()
    for (x1, y1) in tri:
        stroke(body, bolt_pts(32, 32, x1, y1, 3, 2.2, rng), lambda t: 2.4 * (1 - t) + 0.7)
    glow_fx(img, body, TH, glow=False, inner=(1, 3))
    c = empty(); disk(c, 32, 32, 3.2); paint(img, dilate(c, 1), TH['edge']); paint(img, c, TH['core'])

@icon('el-e', '속성', '뇌 ⑤ 낙뢰', 'illust', '언덕에 내리꽂히는 갈래 번개')
def _(img, rng):
    sky(img, [(10, 10, 26), (20, 20, 46), (36, 34, 70), (70, 56, 96), (120, 86, 110)])
    stars(img, rng, 14, 30)
    main = bolt_pts(40, 0, 28, 50, 7, 5, rng)
    b = empty(); stroke(b, main, lambda t: 1.3)
    paint(img, dilate(b, 6), TH['glowO'], 26)
    for i in (2, 4):
        thin_bolt(img, bolt_pts(main[i][0], main[i][1], main[i][0] + rng.choice([-16, 14]), main[i][1] + 14, 4, 2.5, rng), TH, r=0.5)
    glow_fx(img, b, TH, inner=(1, 9))
    hill = poly([(0, 64), (0, 52), (10, 49), (22, 50), (30, 48), (42, 51), (54, 47), (64, 50), (64, 64)])
    paint(img, hill, (22, 18, 34))
    paint(img, hill & ~shift(hill, 0, 1), (120, 92, 70))
    flash = empty(); disk(flash, 28, 50, 8)
    paint(img, flash & ~hill, TH['glowI'], 80)
    paint(img, flash & hill & ~shift(hill, 0, 1), TH['core'])
    paint(img, flash & hill & shift(hill, 0, 1) & ~shift(hill, 0, 2), TH['mid'])
    frame(img)

# ===== 스킬 =====
@icon('s-jo', '스킬', '뇌 조', 'effect', '호로 · 번개 발톱 세 줄')
def _(img, rng):
    body = empty()
    for k in range(3):
        o = (k - 1) * 11
        body |= slash(12 + o, 54 + o * 0.25, 40 + o, 8 + o * 0.25, 2.8, bend=-3.0, head=0.45)
    glow_fx(img, body, TH, inner=(1, 2))
    for k in range(3):
        o = (k - 1) * 11
        thin_bolt(img, bolt_pts(26 + o + 3, 31 + o * 0.25, 33 + o + 8, 36 + o * 0.25, 2, 1.2, rng), TH, r=0.4)
    for (x, y, s_) in ((52, 10, 2), (8, 40, 1), (54, 50, 1), (20, 6, 1)):
        spark(img, x, y, s_, TH)

@icon('s-cham', '스킬', '뇌 참', 'effect', '사신 · 전류가 튀는 사선 베기')
def _(img, rng):
    body = tapered_crescent(56, 58, 46, 180, 268, 3.0)
    glow_fx(img, body, TH, inner=(1, 2))
    pts = arc_pts(56, 58, 46, 180, 268, n=60)
    for k in (14, 28, 42):
        x, y = pts[k]
        thin_bolt(img, bolt_pts(x, y, x + rng.uniform(4, 9), y + rng.uniform(4, 9), 3, 1.6, rng), TH, r=0.45)
    for (x, y, s) in ((46, 8, 2), (8, 44, 1), (34, 20, 1)):
        spark(img, x, y, s, TH)

@icon('s-tan', '스킬', '뇌 탄', 'effect', '호로 · 꼬리 끄는 번개 탄')
def _(img, rng):
    tail = empty()
    stroke(tail, bolt_pts(8, 56, 38, 26, 6, 2.2, rng), lambda t: 0.5 + 3.2 * t)
    glow_fx(img, tail, TH, inner=(1, 2))
    orb = empty(); disk(orb, 42, 22, 9)
    paint(img, dilate(orb, 4), TH['glowO'], 40)
    paint(img, dilate(orb, 2), TH['glowI'], 90)
    paint(img, dilate(orb, 1), TH['edge']); paint(img, orb, TH['mid'])
    o2 = empty(); disk(o2, 41, 21, 6); paint(img, o2, TH['hi'])
    o3 = empty(); disk(o3, 40, 20, 3); paint(img, o3, TH['core'])
    for a in (-40, 10, 60):
        x1 = 42 + 17 * math.cos(math.radians(a)); y1 = 22 + 17 * math.sin(math.radians(a))
        thin_bolt(img, bolt_pts(42 + 9 * math.cos(math.radians(a)), 22 + 9 * math.sin(math.radians(a)), x1, y1, 3, 1.5, rng), TH, r=0.45)

@icon('s-gwi', '스킬', '뇌 귀', 'effect', '사신 · 귀도 진(陣) 위로 솟는 번개')
def _(img, rng):
    r1 = ellipse_ring(32, 46, 26, 10, w=0.7)
    r2 = ellipse_ring(32, 46, 19, 7, w=0.5)
    paint(img, dilate(r1 | r2, 2), TH['glowI'], 60)
    paint(img, dilate(r1, 1), TH['edge']); paint(img, r1, TH['hi'])
    paint(img, r2, TH['mid'])
    ticks = empty()
    for a in range(0, 360, 45):
        x = 32 + 22.5 * math.cos(math.radians(a)); y = 46 + 8.5 * math.sin(math.radians(a))
        disk(ticks, x, y, 0.9)
    paint(img, ticks, TH['core'])
    body = empty()
    stroke(body, bolt_pts(32, 44, 31, 4, 5, 4, rng), lambda t: 2.4 - 1.7 * t)
    glow_fx(img, body, TH, inner=(1, 2))
    for (x, y) in ((14, 30), (50, 26), (22, 16), (46, 38)):
        spark(img, x, y, 1, TH)

@icon('s-gyo', '스킬', '뇌 교', 'effect', '호로 · 번개 송곳니로 물기')
def _(img, rng):
    body = empty()
    body |= horn((11, 8), (11, 15), (14, 20), 7)
    body |= horn((23, 6), (22, 20), (27, 29), 9)
    body |= horn((41, 6), (42, 20), (37, 29), 9)
    body |= horn((53, 8), (53, 15), (50, 20), 7)
    body |= horn((18, 58), (18, 50), (21, 45), 7)
    body |= horn((32, 60), (31, 50), (32, 42), 8)
    body |= horn((46, 58), (46, 50), (43, 45), 7)
    glow_fx(img, body, TH, inner=(1, 3))
    thin_bolt(img, bolt_pts(4, 36, 60, 36, 9, 2.0, rng), TH, r=0.45)
    spark(img, 32, 35, 2, TH)

@icon('s-gwon', '스킬', '뇌 권', 'effect', '사신 · 주먹 꽂히는 번개 충격')
def _(img, rng):
    pts = []
    for k in range(16):
        a = math.radians(k * 22.5 + 8)
        r = 22 if k % 2 == 0 else 9
        r *= rng.uniform(0.85, 1.1)
        pts.append((32 + r * math.cos(a), 32 + r * math.sin(a)))
    body = poly(pts)
    glow_fx(img, body, TH, inner=(2, 4), big=True)
    ring = ellipse_ring(32, 32, 28, 28, w=0.5, a0=200, a1=330)
    ring |= ellipse_ring(32, 32, 28, 28, w=0.5, a0=20, a1=150)
    paint(img, ring, TH['hi'], 200)
    for a in (35, 125, 215, 305):
        x0 = 32 + 18 * math.cos(math.radians(a)); y0 = 32 + 18 * math.sin(math.radians(a))
        x1 = 32 + 30 * math.cos(math.radians(a)); y1 = 32 + 30 * math.sin(math.radians(a))
        thin_bolt(img, bolt_pts(x0, y0, x1, y1, 3, 1.8, rng), TH, r=0.45)

@icon('s-jeongwang-bal', '스킬', '전광 발톱', 'effect', '호로 · X 로 엇갈린 발톱 + 잔상')
def _(img, rng):
    ghost = empty()
    for o in (-7, 7):
        ghost |= slash(8 + o, 58, 52 + o, 6, 1.6, bend=-3)
    paint(img, dilate(ghost, 1), TH['glowI'], 70)
    body = empty()
    for o in (-6, 6):
        body |= slash(10 + o, 54, 48 + o, 8, 2.6, bend=-3)
        body |= slash(54 + o, 54, 16 + o, 8, 2.6, bend=3)
    glow_fx(img, body, TH, inner=(1, 2))
    spark(img, 32, 31, 3, TH)
    for (x, y) in ((8, 10), (56, 30), (32, 60)):
        spark(img, x, y, 1, TH)

@icon('s-jeongwang-il', '스킬', '전광 일섬', 'illust', '사신 · 밤 들판을 가로지르는 한 줄 섬광')
def _(img, rng):
    sky(img, [(12, 12, 28), (22, 22, 46), (36, 34, 66), (52, 46, 84)])
    stars(img, rng, 12, 34)
    moon = empty(); disk(moon, 48, 14, 6); m2 = empty(); disk(m2, 51, 12, 5.5)
    paint(img, moon & ~m2, (236, 230, 200))
    grass = poly([(0, 64), (0, 48), (64, 44), (64, 64)])
    paint(img, grass, (20, 26, 30))
    for x in range(0, 64, 3):
        h = rng.randint(1, 3); y = int(48 - x * 4 / 64)
        img[y - h:y, x, :3] = (32, 42, 46); img[y - h:y, x, 3] = 255
    body = empty()
    stroke(body, [(-2, 40), (66, 28)], lambda t: 0.3 + 2.2 * math.sin(math.pi * t) ** 0.6)
    paint(img, dilate(body, 5), TH['glowO'], 30)
    glow_fx(img, body, TH, inner=(1, 2))
    for (x, y) in ((14, 34), (40, 30), (52, 36)):
        thin_bolt(img, bolt_pts(x, y + 1, x + 5, y + 7, 2, 1.2, rng), TH, r=0.4)
    frame(img)

@icon('s-pokpung', '스킬', '폭풍 자기장', 'illust', '호로 · 먹구름 속 소용돌이치는 자기장')
def _(img, rng):
    sky(img, [(22, 14, 40), (40, 24, 62), (58, 34, 80), (40, 24, 62), (22, 14, 40)])
    cloud(img, [(6, 8, 8), (20, 5, 8), (40, 6, 9), (58, 8, 8)], dark=(34, 24, 54), mid=(60, 44, 90), light=(98, 78, 136))
    cloud(img, [(6, 60, 8), (24, 62, 9), (44, 61, 8), (60, 60, 7)], dark=(34, 24, 54), mid=(60, 44, 90), light=(98, 78, 136))
    for k, (rx, ry, rot, a0, a1) in enumerate(((24, 9, -20, 10, 300), (20, 7, 30, 120, 420), (16, 12, 80, 200, 470))):
        r = ellipse_ring(32, 33, rx, ry, w=0.55, a0=a0, a1=a1, rot=rot)
        paint(img, dilate(r, 1), TH['glowI'], 70)
        paint(img, r, TH['hi'] if k else TH['core'])
    orb = empty(); disk(orb, 32, 33, 5)
    paint(img, dilate(orb, 3), TH['glowO'], 60)
    paint(img, dilate(orb, 1), TH['edge']); paint(img, orb, TH['mid'])
    o2 = empty(); disk(o2, 31, 32, 2.5); paint(img, o2, TH['core'])
    for (x, y, s) in ((10, 26, 1), (54, 40, 1), (48, 20, 2), (16, 44, 1)):
        spark(img, x, y, s, TH)
    frame(img)

@icon('s-unroe', '스킬', '운뢰 일섬', 'illust', '사신 · 구름에서 떨어진 벼락을 그대로 베어 냄')
def _(img, rng):
    sky(img, [(16, 16, 34), (30, 28, 58), (46, 42, 80), (64, 56, 98)])
    stars(img, rng, 6, 18)
    pts = bolt_pts(24, 14, 34, 62, 6, 4.5, rng)
    b = empty(); stroke(b, pts, lambda t: 1.1)
    paint(img, dilate(b, 4), TH['glowO'], 34)
    glow_fx(img, b, TH, inner=(1, 9))
    cloud(img, [(8, 10, 9), (22, 8, 10), (36, 10, 9), (50, 8, 10), (60, 13, 7), (28, 16, 7)])
    s = empty()
    stroke(s, [(4, 52), (62, 26)], lambda t: 0.3 + 1.8 * math.sin(math.pi * t) ** 0.6)
    paint(img, dilate(s, 3), (220, 236, 255), 50)
    paint(img, dilate(s, 1), (150, 190, 236))
    paint(img, s, (250, 252, 255))
    frame(img)

@icon('s-jilju', '스킬', '질주 송곳니', 'effect', '호로 · 앞으로 내달리는 송곳니 + 속도선')
def _(img, rng):
    for k, y in enumerate((16, 24, 32, 40, 48, 56)):
        L = rng.randint(10, 20); x0 = rng.randint(1, 6)
        m = empty(); m[y, x0:x0 + L] = True
        paint(img, m, TH['hi'] if k % 2 else TH['mid'], 190)
    body = horn((22, 22), (52, 12), (60, 50), 22, power=0.75)
    glow_fx(img, body, TH, inner=(2, 4))
    pts = []
    for k in range(9):
        t = 0.15 + 0.7 * k / 8
        x = (1 - t) ** 2 * 22 + 2 * (1 - t) * t * 52 + t * t * 60
        y = (1 - t) ** 2 * 22 + 2 * (1 - t) * t * 12 + t * t * 50
        pts.append((x - 6 * (1 - t), y + 6 + (1.5 if k % 2 else -1.5)))
    thin_bolt(img, pts, TH, r=0.45)
    spark(img, 58, 54, 2, TH)

@icon('s-bijeon', '스킬', '비전 섬광', 'effect', '사신 · 하늘을 나는 번개(飛電) 한 줄기')
def _(img, rng):
    for (x0, y0, x1, y1) in ((4, 44, 36, 20), (10, 56, 40, 34), (2, 34, 26, 16)):
        m = empty(); stroke(m, [(x0, y0), (x1, y1)], lambda t: 0.4)
        paint(img, m, TH['hi'], 150)
    tail = empty()
    stroke(tail, bolt_pts(8, 58, 46, 18, 7, 2.0, rng), lambda t: 0.4 + 2.2 * t)
    glow_fx(img, tail, TH, inner=(1, 2))
    head = poly([(58, 6), (40, 16), (46, 20), (50, 26)])
    glow_fx(img, head, TH, inner=(1, 2))
    spark(img, 56, 8, 3, TH)

@icon('s-hwamyeong', '스킬', '화명 송곳니', 'effect', '호로 · 불+뇌 — 불 송곳니를 감는 번개')
def _(img, rng):
    body = tooth(20, 4, 14, 36, lean=6, down=True) | tooth(44, 4, 14, 36, lean=-6, down=True)
    glow_fx(img, body, FI, inner=(2, 4))
    for (x, y) in ((18, 50), (32, 54), (46, 50)):
        fl = slash(x, y + 8, x + rng.uniform(-2, 2), y - 8, 2.4, head=0.25)
        glow_fx(img, fl, FI, glow=False, inner=(1, 2))
    thin_bolt(img, bolt_pts(4, 16, 30, 34, 4, 2.2, rng), TH, r=0.5)
    thin_bolt(img, bolt_pts(60, 16, 34, 34, 4, 2.2, rng), TH, r=0.5)
    spark(img, 32, 34, 2, TH)

@icon('s-hwaryun', '스킬', '화륜 베기', 'illust', '사신 · 불+뇌 — 불 바퀴를 가르는 번개 베기')
def _(img, rng):
    sky(img, [(18, 10, 20), (38, 16, 26), (64, 24, 30), (38, 16, 26), (18, 10, 20)])
    ring = empty(); disk(ring, 32, 32, 22); r2 = empty(); disk(r2, 32, 32, 16); ring &= ~r2
    for k in range(12):
        a = math.radians(k * 30 + 10)
        f = fang(32 + 21 * math.cos(a), 32 + 21 * math.sin(a),
                 32 + 28 * math.cos(a - 0.35), 32 + 28 * math.sin(a - 0.35), 2.4)
        ring |= f
    glow_fx(img, ring, FI, inner=(1, 3))
    s = empty()
    stroke(s, bolt_pts(6, 56, 58, 8, 7, 2.4, rng), lambda t: 0.4 + 1.8 * math.sin(math.pi * t) ** 0.7)
    glow_fx(img, s, TH, inner=(1, 9))
    for (x, y) in ((10, 12), (54, 54), (50, 20)):
        spark(img, x, y, 1, FI)
    frame(img)

# ---------- 굽기 ----------
def main():
    meta = []
    for i, ic in enumerate(ICONS):
        img = canvas()
        ic['fn'](img, random.Random(1000 + i * 7))
        arr = np.clip(img, 0, 255).astype(np.uint8)
        # 아주 옅은 빛(알파 < 12)은 떼어 낸다 — 도트 칸만 남김
        arr[arr[..., 3] < 12] = 0
        im = Image.fromarray(arr, 'RGBA')
        im.save(os.path.join(OUT, ic['id'] + '.png'))
        meta.append({k: ic[k] for k in ('id', 'group', 'name', 'kind', 'note')})
    with open(os.path.join(os.path.dirname(OUT), 'icons.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    n_ill = sum(1 for m in meta if m['kind'] == 'illust')
    print(f'{len(meta)}개 · 일러스트 {n_ill} ({n_ill / len(meta):.0%}) · 이펙트 {len(meta) - n_ill}')

if __name__ == '__main__':
    main()
