# 펫 카드용 '제자리' 그림 (C.772, GDD 9-4): 날아다니는 펫 그림(움직이는 webp)에서 프레임마다 위치 이동만 빼고(몸 무게중심을 한 점에 맞춤)
# 날갯짓·숨쉬기는 그대로 둔다. 방·모험의 돌아다니는 연출은 원본 그대로 쓰고, 가방 펫 탭·장착 칸·펫 창(petCardArt)만 이 파일을 쓴다.
# 실행: python3 scripts/pet-card-still.py  →  public/art/pet-<이름>-card.webp
from PIL import Image
import os, sys

ROOT = os.path.join(os.path.dirname(__file__), '..', 'public', 'art')
NAMES = sys.argv[1:] or ['hell-butterfly', 'bone-crow', 'shadow-bat']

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
    cs = [centroid(f) for f in frames]
    W, H = frames[0].size
    pad = max(W, H)
    big = []
    for f, (cx, cy) in zip(frames, cs):
        c = Image.new('RGBA', (W + pad * 2, H + pad * 2), (0, 0, 0, 0))
        c.paste(f, (pad + round(W / 2 - cx), pad + round(H / 2 - cy)))
        big.append(c)
    box = None
    for c in big:
        b = c.getbbox()
        if b: box = b if box is None else (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
    out = [c.crop(box) for c in big]
    dst = os.path.join(ROOT, f'pet-{name}-card.webp')
    out[0].save(dst, save_all=True, append_images=out[1:], duration=durs, loop=0, lossless=True)
    print(name, (W, H), '->', out[0].size, len(out), 'frames')
