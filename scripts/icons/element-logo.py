# 속성 원형 로고 32×32 (픽셀FX 담당, 사용자 2026-12-07 "지금 있는 5속+히든 3속 32비트로 원형 로고 작업해줄래? 안에 한자로 노멀은 없을 무로 해서,
# 화 수 토 뇌 혈 독 허 로 속성 만들어줘. 일단 노멀만 예시 3개 정도 만들어봐. 한자는 … 붓글씨체로 쓰고.")
# 한자 = 붓글씨 글꼴 Yuji Boku (Google Fonts, SIL OFL 1.1) 를 큰 크기로 그린 뒤 32px 칸에 맞춰 도트로 줄임(덮인 정도 → 2단 먹색).
# 실행: python3 scripts/icons/element-logo.py <글꼴 ttf> <출력 폴더>
import math, sys
from PIL import Image, ImageDraw, ImageFont

FONT, OUT = sys.argv[1], sys.argv[2]
N = 32
C = (N - 1) / 2  # 가운데 15.5
LX, LY = -0.6, -0.75  # 빛: 왼쪽 위

def hx(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) + (255,)

# 광택 빛줄기 (사용자 2026-12-08 "광택 속도 15%정도 줄이고, 한 3초에 한번씩 나오도록 해서 게임에 반영"): 옛 18장(0.6초) → 21장(0.7초), 한 바퀴 90장(3초)
SWEEP_FRAMES, CYCLE = 21, 90

BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
def bayer(x, y):
    return (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16

def glyph(ch, box, dx=0, dy=0, S=8):
    """한자를 box px 칸에 맞춰 32×32 덮임 지도로 (0~1)"""
    big = N * S
    F = ImageFont.truetype(FONT, int(box * S * 1.05))
    im = Image.new('L', (big, big), 0)
    d = ImageDraw.Draw(im)
    l, t, r, b = d.textbbox((0, 0), ch, font=F)
    w, h = r - l, b - t
    sc = box * S / max(w, h)
    F = ImageFont.truetype(FONT, int(box * S * 1.05 * sc))
    l, t, r, b = d.textbbox((0, 0), ch, font=F)
    d.text(((big - (r - l)) / 2 - l + dx * S, (big - (b - t)) / 2 - t + dy * S), ch, font=F, fill=255)
    cov = [[0.0] * N for _ in range(N)]
    px = im.load()
    for y in range(N):
        for x in range(N):
            s = 0
            for j in range(S):
                for i in range(S):
                    s += px[x * S + i, y * S + j]
            cov[y][x] = s / (S * S * 255)
    return cov

def put(img, x, y, c):
    if 0 <= x < N and 0 <= y < N and c:
        img.putpixel((x, y), c)

def disc(img, r, fn):
    for y in range(N):
        for x in range(N):
            dx, dy = x - C, y - C
            d = math.hypot(dx, dy)
            if d <= r + 0.5:
                c = fn(x, y, d, dx, dy)
                if c: put(img, x, y, c)

def ink(img, cov, dark, mid, hi=0.5, lo=0.28):
    for y in range(N):
        for x in range(N):
            v = cov[y][x]
            if v >= hi: put(img, x, y, dark)
            elif v >= lo: put(img, x, y, mid)

def outline_of(cov, hi=0.28):
    """먹 둘레 1px (바깥선)"""
    m = [[cov[y][x] >= hi for x in range(N)] for y in range(N)]
    out = set()
    for y in range(N):
        for x in range(N):
            if m[y][x]: continue
            for ddx, ddy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                xx, yy = x + ddx, y + ddy
                if 0 <= xx < N and 0 <= yy < N and m[yy][xx]:
                    out.add((x, y)); break
    return out

# ── 노멀(無) 견본 3종. 노멀 색 = 속성 색 토큰 노멀 #b3a793 계열
NORMAL = ['#2a2620', '#4a443a', '#6e665a', '#958c7c', '#b3a793', '#d4cab6', '#f2ecdf']

def a_seal(ch, ramp=None):
    """A 먹 도장: 한지빛 원판 + 속성색 이중 테, 검은 먹 붓글씨 (ramp = 속성색 7단, 없으면 노멀)"""
    P = [hx(c) for c in (ramp or NORMAL)]
    img = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    paper = [hx('#e9e0cc'), hx('#f6f0e2'), hx('#d8cdb4')]
    def f(x, y, d, dx, dy):
        face = (dx * LX + dy * LY) / (d or 1)
        if d > 14.8: return P[1]  # 바깥 선
        if d > 13.6: return P[5] if face > 0.2 else P[3] if face < -0.3 else P[4]  # 테
        if d > 13.0: return P[2]  # 안쪽 가는 선
        k = 0.5 + 0.35 * (dx * LX + dy * LY) / 12
        return paper[1] if k > bayer(x, y) + 0.25 else paper[0]
    disc(img, 15, f)
    cov = glyph(ch, 21.5, 0, 0.2)
    ink(img, cov, hx('#14110e'), hx('#5a5248'), 0.46, 0.34)
    return img

def b_stone(ch):
    """B 흑석: 짙은 돌 원판 + 노멀색 빛나는 테, 밝은 붓글씨 + 검은 외곽선"""
    P = [hx(c) for c in NORMAL]
    img = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    stone = [hx('#141218'), hx('#1e1b22'), hx('#2a2630')]
    def f(x, y, d, dx, dy):
        face = (dx * LX + dy * LY) / (d or 1)
        if d > 14.8: return hx('#0a090c')
        if d > 13.6: return P[6] if face > 0.45 else P[5] if face > 0 else P[3] if face > -0.5 else P[2]
        if d > 13.0: return hx('#0a090c')
        k = 0.45 + 0.45 * (dx * LX + dy * LY) / 12
        return stone[2] if k > bayer(x, y) + 0.4 else stone[1] if k > bayer(x, y) else stone[0]
    disc(img, 15, f)
    cov = glyph(ch, 21, 0, 0.2)
    for (x, y) in outline_of(cov, 0.52):
        if math.hypot(x - C, y - C) < 13: put(img, x, y, hx('#060508'))
    ink(img, cov, P[6], P[6], 0.52, 0.52)  # 밝은 글씨는 한 색(가운데 색이 섞이면 뭉개 보임)
    return img

def c_enso(ch):
    """C 엔소(붓 원): 투명 바탕에 붓으로 한 번에 그린 원(굵다 가늘어지고 오른쪽 위가 트임) + 먹 붓글씨, 원 안은 옅은 한지"""
    P = [hx(c) for c in NORMAL]
    img = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    def f(x, y, d, dx, dy):
        a = math.atan2(dy, dx)  # -π..π, 0 = 오른쪽
        # 붓 원: 시작(오른쪽 위 -50°)에서 시계 반대로 돌아 거의 한 바퀴, 끝이 가늘어짐
        u = ((-(a) - math.radians(50)) % (2 * math.pi)) / (2 * math.pi)  # 0 시작 → 1 끝
        w = 2.6 * (1 - u) ** 0.5 + 0.6 * math.sin(u * 9) * (1 - u) if u < 0.93 else 0
        r0 = 13.2 + 0.5 * math.sin(u * 6)
        if w > 0 and abs(d - r0) < w / 2 + 0.3:
            dry = (math.sin(a * 23) + 1) / 2 > 0.78 and u > 0.55  # 끝으로 갈수록 마른 붓결
            if dry: return None
            return P[0] if abs(d - r0) < w / 2 - 0.6 else P[2]
        if d < r0 - w / 2 - 0.2 and d < 12.5:
            return hx('#efe7d6') if 0.55 > bayer(x, y) * 0.9 else hx('#e2d7c0')
        return None
    disc(img, 15, f)
    cov = glyph(ch, 19.5, -0.3, 0.3)
    ink(img, cov, hx('#14110e'), hx('#5a5248'), 0.46, 0.34)
    return img

# ── 속성 8종 (사용자 2026-12-07 "좋다. 1번 스타일로 다른 속성 만들어볼래?") — 속성 색 = 블록 속성 색(블록 아이콘 배치 도구와 같은 값)
ELEMENTS = [
    # 채도 높은 로고 전용 색 (2026-12-08) — 흰 한자가 또렷하도록 조금 짙게 (옛 값 = 블록 속성 색 #b3a793 #dc8a5c #62adc0 #b48d62 #d9c063 #d4747f #9db45e #a371f7)
    ('normal', '無', '#6c6862'), ('fire', '火', '#e8400a'), ('water', '水', '#1270e0'), ('earth', '土', '#a85c14'),
    ('thunder', '雷', '#d89c00'), ('blood', '血', '#c80c2c'), ('poison', '毒', '#4c9e10'), ('kyo', '虚', '#7a1ee0'),
]

def ramp_of(base):
    """속성 색 하나 → 7단(어둠 → 빛): 짙은 쪽은 검정 쪽으로, 밝은 쪽은 흰 쪽으로 섞음"""
    b = tuple(int(base[i:i + 2], 16) for i in (1, 3, 5))
    dark = (24, 20, 22)
    mixes = [(dark, 0.88), (dark, 0.7), (dark, 0.45), (dark, 0.2), (None, 0), ((255, 255, 255), 0.3), ((255, 255, 255), 0.62)]
    out = []
    for tgt, k in mixes:
        c = b if tgt is None else tuple(round(b[i] * (1 - k) + tgt[i] * k) for i in range(3))
        out.append('#%02x%02x%02x' % c)
    return out

def d_attr(ch, ramp, inner="bold"):
    """D 속성색 원판 (사용자 2026-12-07 "유희왕처럼, 배경색이 달라져야지. 지금 구분하기가 힘들어"): 원판 전체를 속성 색으로 칠하고
    (왼쪽 위가 밝은 구슬처럼), 밝은 테 + 짙은 바깥선, 한자는 흰 붓글씨 + 짙은 외곽선."""
    P = [hx(c) for c in ramp]
    img = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    def f(x, y, d, dx, dy):
        face = (dx * LX + dy * LY) / (d or 1)
        if d > 14.8: return P[0]  # 바깥선
        if d > 13.5: return P[6] if face > 0.25 else P[5] if face > -0.35 else P[3]  # 밝은 테
        # 테 안쪽 선 (사용자 2026-12-07 "내부에테두리 아예 없애거나, 확실히 보이게 진하게 그려. 2개로 그리고"): none = 없음, bold = 끊김 없는 진한 2px
        if inner == 'bold' and d > 12.1: return P[0]
        # 원판: 왼쪽 위 밝고 오른쪽 아래 어둡게 (구슬), 점묘로 섞음
        # 넓은 면은 한 색, 왼쪽 위 밝은 자리·오른쪽 아래 그늘만 따로 (점묘는 경계 1~2줄만)
        k = (dx * LX + dy * LY) / 12 - 0.35 * (d / 12) ** 2
        if k > 0.62 + 0.12 * bayer(x, y): return P[6] if k > 0.9 else P[5]  # 왼쪽 위 반짝
        if k < -0.45 - 0.12 * bayer(x, y): return P[2]  # 오른쪽 아래 짙은 그늘
        return P[4]
    disc(img, 15, f)
    cov = glyph(ch, 21, 0, 0.2)
    ink(img, cov, hx('#ffffff'), hx('#ffffff'), 0.5, 0.5)  # 흰 한자, 외곽선 없음
    gloss(img)
    return img

def gloss_sweep(img, sw):
    for y in range(N):
        for x in range(N):
            dx, dy = x - C, y - C
            if math.hypot(dx, dy) > 13 or img.getpixel((x, y))[3] == 0: continue
            b = (dx - dy) / 24 - sw
            if abs(b) < 0.06: img.putpixel((x, y), lighten(img.getpixel((x, y)), 0.55))
            elif abs(b) < 0.11: img.putpixel((x, y), lighten(img.getpixel((x, y)), 0.25))

def lighten(c, k):
    return tuple(round(c[i] + (255 - c[i]) * k) for i in range(3)) + (c[3],)

def gloss(img, sweep=None):
    """광택 (사용자 2026-12-08 "여기에 광택만 넣어줄래?"): 유리 구슬처럼 왼쪽 위 초승달 빛 + 반짝 점 둘.
    sweep(−1~1)을 주면 대각 빛줄기가 지나가는 프레임 (움직이는 판)"""
    for y in range(N):
        for x in range(N):
            dx, dy = x - C, y - C
            d = math.hypot(dx, dy)
            if d > 12 or img.getpixel((x, y))[3] == 0: continue
            c = img.getpixel((x, y))
            # 초승달: 원판 안 r 11.5 원에서, 오른쪽 아래로 2.6 옮긴 원을 뺀 왼쪽 위 띠
            if d < 11.5 and math.hypot(dx - 2.6, dy - 2.6) > 11.2 and dx + dy < -4:
                img.putpixel((x, y), lighten(c, 0.42 if math.hypot(dx - 2.6, dy - 2.6) > 12.2 else 0.26))
            # 지나가는 빛줄기
            if sweep is not None:
                b = (dx - dy) / 24 - sweep
                if abs(b) < 0.06: img.putpixel((x, y), lighten(img.getpixel((x, y)), 0.55))
                elif abs(b) < 0.11: img.putpixel((x, y), lighten(img.getpixel((x, y)), 0.25))
    # 반짝 점: 왼쪽 위 테 안쪽
    for (x, y, k) in ((9, 8, 0.85), (10, 7, 0.6), (8, 9, 0.6), (11, 6, 0.35)):
        c = img.getpixel((x, y))
        if c[3]: img.putpixel((x, y), lighten(c, k))

def all_seals(out):
    # 사용자 2026-12-08 "2번으로 하고 채도 확 올려. 대비도 쎄게 하고. 한자 테두리는 없애도 되고." → 진한 안쪽 테 하나만, 진한 색·센 대비, 한자 외곽선 없음
    one_set(out, 'bold')

def one_set(out, inner):
    import os
    os.makedirs(out, exist_ok=True)
    tiles = []
    for eid, ch, base in ELEMENTS:
        im = d_attr(ch, ramp_of(base), inner)
        im.save(os.path.join(out, f'el-{eid}-{inner}-32.png'))
        tiles.append(im)
    Z, cols = 6, 4
    W = N * Z + 20
    sheet = Image.new('RGBA', (cols * W + 20, 2 * (W + N + 12) + 10), (44, 38, 48, 255))
    for i, im in enumerate(tiles):
        cx, cy = 20 + (i % cols) * W, 10 + (i // cols) * (W + N + 12)
        sheet.alpha_composite(im.resize((N * Z, N * Z), Image.NEAREST), (cx, cy))
        sheet.alpha_composite(im, (cx + (N * Z - N) // 2, cy + N * Z + 6))
    sheet.save(os.path.join(out, f'elements-8-{inner}.png'))
    # 움직이는 판: 대각 빛줄기가 한 번 지나가고 쉼 (30fps, 1.6초)
    frames = []
    for f in range(CYCLE):
        u = f / SWEEP_FRAMES
        sw = -1.2 + 2.4 * u if u <= 1 else None
        fr = Image.new('RGBA', sheet.size, (44, 38, 48, 255))
        for i, (eid, ch, base) in enumerate(ELEMENTS):
            im = d_attr(ch, ramp_of(base), inner)
            if sw is not None: gloss_sweep(im, sw)
            cx, cy = 20 + (i % cols) * W, 10 + (i // cols) * (W + N + 12)
            fr.alpha_composite(im.resize((N * Z, N * Z), Image.NEAREST), (cx, cy))
            fr.alpha_composite(im, (cx + (N * Z - N) // 2, cy + N * Z + 6))
        frames.append(fr.convert('RGB'))
    frames[0].save(os.path.join(out, f'elements-8-{inner}-shine.gif'), save_all=True, append_images=frames[1:], duration=33, loop=0)


def game_strips(out):
    """게임용: 속성마다 가로 띠 한 장 public/art/el-<id>.png = 32×32 프레임 CYCLE 장(30fps, 3초 한 바퀴 — 앞 SWEEP_FRAMES 장에 빛줄기, 나머지는 정지)"""
    import os
    os.makedirs(out, exist_ok=True)
    for eid, ch, base in ELEMENTS:
        strip = Image.new('RGBA', (N * CYCLE, N), (0, 0, 0, 0))
        for f in range(CYCLE):
            im = d_attr(ch, ramp_of(base), 'bold')
            u = f / SWEEP_FRAMES
            if u <= 1: gloss_sweep(im, -1.2 + 2.4 * u)
            strip.alpha_composite(im, (f * N, 0))
        strip.save(os.path.join(out, f'el-{eid}.png'), optimize=True)

if __name__ == '__main__' and len(sys.argv) > 3 and sys.argv[3] == 'game':
    game_strips(OUT)
    print('ok game')
    sys.exit(0)

if __name__ == '__main__' and len(sys.argv) > 3 and sys.argv[3] == 'all':
    all_seals(OUT)
    print('ok all')
    sys.exit(0)

if __name__ == '__main__':
    import os
    os.makedirs(OUT, exist_ok=True)
    tiles = []
    for name, fn in (('normal-a-seal', a_seal), ('normal-b-stone', b_stone), ('normal-c-enso', c_enso)):
        im = fn('無')
        im.save(os.path.join(OUT, f'{name}-32.png'))
        tiles.append(im)
    # 보기용: 8배 + 1배 나란히
    Z = 8
    sheet = Image.new('RGBA', (len(tiles) * (N * Z + 24) + 24, N * Z + 24 + N + 16), (44, 38, 48, 255))
    for i, im in enumerate(tiles):
        sheet.alpha_composite(im.resize((N * Z, N * Z), Image.NEAREST), (24 + i * (N * Z + 24), 12))
        sheet.alpha_composite(im, (24 + i * (N * Z + 24) + (N * Z - N) // 2, N * Z + 24))
    sheet.save(os.path.join(OUT, 'normal-3.png'))
    print('ok')
