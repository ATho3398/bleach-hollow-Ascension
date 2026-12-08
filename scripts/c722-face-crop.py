# C.722 적 미니 얼굴 faceCrop 재기: python3 scripts/c722-face-crop.py <적id→그림주소 json> <결과 json> 0.6 <그림별 보정 json>
# 보정(그림 파일별 dx = 칸 한 변 비율 가로 이동): serpent -0.22 · beast -0.3 · onearm -0.1 · spiky -0.08 (머리가 왼쪽에 있는 그림) · brute·gillian-cyclops dy -0.06 (가면 위 여백)
# 얼굴 칸 = 그림의 위쪽: 한 변 = 몸 상자 큰 변 × F, 윗변 = 몸 위 끝 − 여백, 가로 가운데 = 몸 위쪽 30% 띠의 점 무게중심
import json, sys
from PIL import Image
srcs = json.load(open(sys.argv[1])); F = float(sys.argv[3]) if len(sys.argv) > 3 else 0.6
over = json.load(open(sys.argv[4])) if len(sys.argv) > 4 else {}
out = {}
for eid, src in srcs.items():
    im = Image.open('public' + src).convert('RGBA'); W, H = im.size; px = im.load()
    x0, y0, x1, y1 = im.getbbox()
    o = over.get(src.split('/')[-1], {})
    f = o.get('f', F)
    side = max(x1 - x0, y1 - y0) * f
    band = y0 + (y1 - y0) * o.get('band', 0.3)
    xs = [x for y in range(y0, int(band)) for x in range(x0, x1) if px[x, y][3] > 128]
    cx = sum(xs) / len(xs) + o.get('dx', 0) * side
    cy = y0 - side * 0.06 + side / 2 + o.get('dy', 0) * side
    out[eid] = {'x': round(cx / W, 3), 'y': round(cy / H, 3), 'zoom': round(W / side, 2)}
json.dump(out, open(sys.argv[2], 'w'), indent=1)
