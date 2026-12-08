# 코등이 한 판 보기: python3 scripts/pixelfx/tsuba-sheet.py <out.png> <종족> <배율> [열 수]  (tsuba-render.mjs 뒤에)
# 첫 프레임을 배율로 격자에 + 맨 아래 1배 줄. 글자 없음(순서 = _tsuba-specs.js 순서).
import sys, json, subprocess, os
from PIL import Image
out, fac, S = sys.argv[1], sys.argv[2], int(sys.argv[3])
cols = int(sys.argv[4]) if len(sys.argv) > 4 else 7
root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ids = json.loads(subprocess.check_output(["node", "-e", "import('./scripts/pixelfx/custom/custom/_tsuba-specs.js').then(m=>console.log(JSON.stringify(Object.keys(m.TSUBA_SPECS))))"], cwd=root))
fr = []
for i in ids:
    p = f"{root}/vendor/pixelfx/records/tsuba/{fac}/{i.replace(':','_').replace('+','_')}/custom/tsuba/tsuba.png"
    fr.append(Image.open(p).convert("RGBA").crop((0, 0, 64, 64)))
G, C = 12, 64 * S
rows = (len(fr) + cols - 1) // cols
W = G + cols * (C + G)
strip_cols = min(len(fr), (W - G) // 72)
srows = (len(fr) + strip_cols - 1) // strip_cols
H = G + rows * (C + G) + srows * 72 + G
img = Image.new("RGBA", (W, H), (20, 18, 24, 255))
for k, f in enumerate(fr):
    r, c = divmod(k, cols)
    img.alpha_composite(f.resize((C, C), Image.NEAREST), (G + c * (C + G), G + r * (C + G)))
    sr, sc = divmod(k, strip_cols)
    img.alpha_composite(f, (G + sc * 72, G + rows * (C + G) + sr * 72))
img.save(out)
print(out, img.size)
