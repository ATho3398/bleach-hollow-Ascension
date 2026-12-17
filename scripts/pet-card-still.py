# 펫 카드용 '제자리' 그림 (C.772, GDD 9-4): 날아다니는 펫 그림(움직이는 webp)에서 프레임마다 위치 이동만 빼고(몸 무게중심을 한 점에 맞춤)
# 날갯짓·숨쉬기는 그대로 둔다. 방·모험의 돌아다니는 연출은 원본 그대로 쓰고, 가방 펫 탭·장착 칸·펫 창(petCardArt)만 이 파일을 쓴다.
# 실행: python3 scripts/pet-card-still.py  →  public/art/pet-<이름>-card.webp
from PIL import Image
import os, sys

ROOT = os.path.join(os.path.dirname(__file__), '..', 'public', 'art')
NAMES = sys.argv[1:] or ['hell-butterfly', 'bone-crow', 'shadow-bat']

def body_box(fr):
    a = fr.getchannel('A'); w, h = a.size; px = a.load()
    seen = set(); best = None; bn = 0
    for y in range(h):
        for x in range(w):
            if px[x, y] > 8 and (x, y) not in seen:
                st = [(x, y)]; seen.add((x, y)); n = 0; x0 = x1 = x; y0 = y1 = y
                while st:
                    cx, cy = st.pop(); n += 1
                    x0, x1, y0, y1 = min(x0, cx), max(x1, cx), min(y0, cy), max(y1, cy)
                    for dx in (-1, 0, 1):
                        for dy in (-1, 0, 1):
                            nx, ny = cx + dx, cy + dy
                            if 0 <= nx < w and 0 <= ny < h and (nx, ny) not in seen and px[nx, ny] > 8:
                                seen.add((nx, ny)); st.append((nx, ny))
                if n > bn: bn = n; best = (x0, y0, x1 + 1, y1 + 1)
    return best

def centroid(fr):
    a = fr.getchannel('A')
    w, h = a.size
    px = a.load()
    sx = sy = n = 0
    for y in range(h):
        for x in range(w):
            v = px[x, y]
            if v > 0:
                sx += x * v; sy += y * v; n += v
    return (sx / n, sy / n) if n else (w / 2, h / 2)

for name in NAMES:
    src = os.path.join(ROOT, f'pet-{name}.webp')
    im = Image.open(src)
    frames, durs = [], []
    for i in range(getattr(im, 'n_frames', 1)):
        im.seek(i)
        frames.append(im.convert('RGBA').copy())
        durs.append(im.info.get('duration', 100))
    cs = []
    for f in frames:
        bb = body_box(f)
        if bb:
            m = Image.new('RGBA', f.size, (0, 0, 0, 0)); m.paste(f.crop(bb), bb[:2]); cs.append(centroid(m))
        else: cs.append(centroid(f))
    W, H = frames[0].size
    pad = max(W, H)
    big = []
    for f, (cx, cy) in zip(frames, cs):
        c = Image.new('RGBA', (W + pad * 2, H + pad * 2), (0, 0, 0, 0))
        c.paste(f, (pad + round(W / 2 - cx), pad + round(H / 2 - cy)))
        big.append(c)
    box = None
    for c in big:
        b = body_box(c)  # 몸(가장 큰 덩어리)만 — 날리는 가루는 판 밖이면 잘린다(C.793: 가루까지 넣으면 판이 커져 몸이 작게 보임)
        if b: box = b if box is None else (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
    # 판 가운데 = 몸 무게중심 (C.793 — 카드 칸 가운데에 몸이 오게): 가운데에서 양쪽으로 같은 폭
    cx, cy = pad + W / 2, pad + H / 2
    hw = max(cx - box[0], box[2] - cx); hh = max(cy - box[1], box[3] - cy)
    box = (round(cx - hw), round(cy - hh), round(cx + hw), round(cy + hh))
    out = [c.crop(box) for c in big]
    dst = os.path.join(ROOT, f'pet-{name}-card.webp')
    out[0].save(dst, save_all=True, append_images=out[1:], duration=durs, loop=0, lossless=True)
    print(name, (W, H), '->', out[0].size, len(out), 'frames')

# 카드 맞춤 상자 (C.793, GDD 9-4): 펫 그림마다 모든 장의 보이는 부분(알파 > 8) 합집합 — 화면은 이 상자를 칸 가운데에 놓는다
# (브라우저는 움직이는 그림의 지금 장만 읽어서 장마다 가운데가 달랐다 — 지옥나비 오른쪽 치우침)
import glob, json
fit = {}
for f in sorted(glob.glob(os.path.join(ROOT, 'pet-*.webp'))):
    im = Image.open(f)
    u = None
    for i in range(getattr(im, 'n_frames', 1)):
        im.seek(i)
        a = im.convert('RGBA').getchannel('A').point(lambda v: 255 if v > 8 else 0)
        b = a.getbbox()
        if b: u = b if u is None else (min(u[0], b[0]), min(u[1], b[1]), max(u[2], b[2]), max(u[3], b[3]))
    if f.endswith('-card.webp'): u = (0, 0) + im.size  # 제자리 그림 = 판 가운데가 몸 무게중심 → 판 전체(날개 가루가 한쪽으로 날려도 몸이 칸 가운데)
    if u: fit[os.path.basename(f)] = {'x': u[0], 'y': u[1], 'w': u[2] - u[0], 'h': u[3] - u[1]}
dst = os.path.join(os.path.dirname(__file__), '..', 'src', 'data', 'pets', 'cardFit.json')
with open(dst, 'w') as fp:
    json.dump({'note': '펫 그림 카드 맞춤 상자 (C.793): 모든 장 보이는 부분 합집합 px — scripts/pet-card-still.py 가 만든다', 'boxes': fit}, fp, ensure_ascii=False, indent=1)
print('cardFit', len(fit))
