# 펫 '서 있는' 정지 그림 (C.819, GDD 9-4): 걷기 그림(pet-<이름>-walk.webp)에서 네 다리가 땅에 붙은 한 장(FRAME)을 뽑아
# public/art/pet-<이름>-stand.webp 로 쓰고, 맞춤 상자(보이는 부분)를 src/data/pets/cardFit.json 에 넣는다. 전투 중 펫이 이 그림으로 선다.
# 실행: python3 scripts/pet-stand-still.py   (프레임 바꾸기: FRAMES 값만)
from PIL import Image
import json, os

ROOT = os.path.join(os.path.dirname(__file__), '..')
ART = os.path.join(ROOT, 'public', 'art')
FIT = os.path.join(ROOT, 'src', 'data', 'pets', 'cardFit.json')
# 0번 장 = 앞·뒷다리가 곧게 서서 발바닥 두 묶음이 땅에 닿은 장(걷기 24장 중 0·3·6… 과 같은 자세)
FRAMES = {'yoruichi-cat': 0, 'kukkapuro': 0}

fit = json.load(open(FIT, encoding='utf-8'))
for name, idx in FRAMES.items():
    im = Image.open(os.path.join(ART, f'pet-{name}-walk.webp'))
    im.seek(idx)
    fr = im.convert('RGBA').copy()
    out = f'pet-{name}-stand.webp'
    fr.save(os.path.join(ART, out), lossless=True)
    x0, y0, x1, y1 = fr.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
    fit['boxes'][out] = {'x': x0, 'y': y0, 'w': x1 - x0, 'h': y1 - y0}
    print(out, fr.size, fit['boxes'][out])
json.dump(fit, open(FIT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
open(FIT, 'a').write('\n')
