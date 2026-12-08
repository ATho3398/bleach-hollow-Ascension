# 코등이 번호 시트: python3 scripts/pixelfx/tsuba-sheet.py <out.png> [배율=4] [열=8]   (tsuba-render.mjs --gold 와 --gold --v1 뒤에)
# docs/design/tsuba/catalog.json 번호 순서로, 칸마다 번호 + 배율 그림 + 1배 그림. 번호는 시트 라벨일 뿐 그림(64×64)에는 글자 없음.
import sys, json, os, subprocess
from PIL import Image, ImageDraw, ImageFont
root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
out = sys.argv[1]; S = int(sys.argv[2]) if len(sys.argv) > 2 else 4; cols = int(sys.argv[3]) if len(sys.argv) > 3 else 8
items = json.load(open(f"{root}/docs/design/tsuba/catalog.json"))["items"]
fx = f"{root}/vendor/pixelfx"
def frame(it):
    if "effect" in it:
        name = it["effect"].split("/")[1]
        p = f"{fx}/records/custom/{name}/{name}.png"
        if not os.path.exists(p): subprocess.run(["node", "tools/render.mjs", it["effect"], "--sheet"], cwd=fx, check=True, capture_output=True)
    else:
        p = f"{fx}/records/{'tsuba-v1' if it.get('set') == 'v1' else 'tsuba'}/{it['faction']}/{it['form'].replace(':','_').replace('+','_')}/custom/tsuba/tsuba.png"
    return Image.open(p).convert("RGBA").crop((0, 0, 64, 64))
C, G, LH = 64 * S, 14, 70
font = ImageFont.load_default(size=26)
rows = (len(items) + cols - 1) // cols
W, H = G + cols * (C + G), G + rows * (LH + C + G)
img = Image.new("RGBA", (W, H), (20, 18, 24, 255)); dr = ImageDraw.Draw(img)
for k, it in enumerate(items):
    r, c = divmod(k, cols); x, y = G + c * (C + G), G + r * (LH + C + G)
    f = frame(it)
    dr.text((x + 2, y + 18), str(it["no"]), fill=(236, 230, 214, 255), font=font)
    img.alpha_composite(f, (x + C - 64, y + 2))  # 1배 그림 = 번호 줄 오른쪽
    img.alpha_composite(f.resize((C, C), Image.NEAREST), (x, y + LH))
img.save(out); print(out, img.size, len(items))
