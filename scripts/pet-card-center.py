# 펫 창 그림 가운데 상자 (C.877, GDD 9-4 — 사용자 2026-12-15 "펫 창에서 펫 위치 중간 안맞음"):
# 펫 그림마다 모든 장의 '실제 보이는' 픽셀(알파 > 60 — 게임 겹침·발바닥 판정과 같은 문턱) 합집합 상자 → src/data/pets/cardFit.json centers.
# 옛 boxes(알파 > 8)는 희미한 빛까지 잡아 지옥나비·까마귀 카드가 판 전체가 되어 몸이 치우쳤다. boxes 는 방·전투 자리용으로 그대로 둔다.
# 실행: python3 scripts/pet-card-center.py
import glob, json, os
from PIL import Image, ImageSequence
ROOT = os.path.join(os.path.dirname(__file__), '..')
dst = os.path.join(ROOT, 'src', 'data', 'pets', 'cardFit.json')
j = json.load(open(dst, encoding='utf-8'))
centers = {}
for f in sorted(glob.glob(os.path.join(ROOT, 'public', 'art', 'pet-*.webp')) + sorted(glob.glob(os.path.join(ROOT, 'public', 'art', 'pet-*.png')))):
    name = os.path.basename(f)
    im = Image.open(f); u = None
    for fr in ImageSequence.Iterator(im):
        b = fr.convert('RGBA').getchannel('A').point(lambda v: 255 if v > 60 else 0).getbbox()
        if b: u = b if u is None else (min(u[0], b[0]), min(u[1], b[1]), max(u[2], b[2]), max(u[3], b[3]))
    if u: centers[name] = {'x': u[0], 'y': u[1], 'w': u[2] - u[0], 'h': u[3] - u[1]}
j['centersNote'] = '펫 창·목록 칸 가운데 상자 (C.877): 모든 장 실제 보이는 픽셀(알파 > 60) 합집합 px — scripts/pet-card-center.py'
j['centers'] = centers
with open(dst, 'w', encoding='utf-8') as fp:
    json.dump(j, fp, ensure_ascii=False, indent=1)
print('centers', len(centers))
