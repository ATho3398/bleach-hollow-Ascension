# 코등이 v3 시트: python3 scripts/pixelfx/tsuba-v3-sheet.py <out.png> all|assign|edit [배율=3] [열=12]   (tsuba-v3.mjs 뒤에)
#  all = 남은 번호 전부(번호 + 금/은), assign = 진화체 줄마다 사신(금) | 호로(은), edit = 고친 칸(동그라미·세모) 고치기 전 → 뒤
import sys, json, os
from PIL import Image, ImageDraw, ImageFont
root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
out, mode = sys.argv[1], sys.argv[2]
S = int(sys.argv[3]) if len(sys.argv) > 3 else 3; cols = int(sys.argv[4]) if len(sys.argv) > 4 else 12
fx = f"{root}/vendor/pixelfx/records"
cat = {it["no"]: it for it in json.load(open(f"{root}/docs/design/tsuba/catalog.json"))["items"]}
v3 = json.load(open(f"{root}/docs/design/tsuba/v3.json"))
def new(no): return Image.open(f"{fx}/tsuba-v3/{no}/custom/{'tsuba-front' if 'effect' in cat[no] else 'tsuba'}/{'tsuba-front' if 'effect' in cat[no] else 'tsuba'}.png").convert("RGBA").crop((0, 0, 64, 64))
def old(no):
    it = cat[no]
    return Image.open(f"{fx}/{'tsuba-v1' if it.get('set') == 'v1' else 'tsuba'}/{it['faction']}/{it['form'].replace(':','_').replace('+','_')}/custom/tsuba/tsuba.png").convert("RGBA").crop((0, 0, 64, 64))
font = ImageFont.load_default(size=26); small = ImageFont.load_default(size=20)
BG, FG = (20, 18, 24, 255), (236, 230, 214, 255)
C, G, LH = 64 * S, 14, 40
def grid(cells, cols, label_w=0):
    rows = (len(cells) + cols - 1) // cols
    img = Image.new("RGBA", (G + label_w + cols * (C + G), G + rows * (LH + C + G)), BG); dr = ImageDraw.Draw(img)
    return img, dr
if mode == "all":
    nos = [n for n in sorted(cat) if not v3["items"][str(n)].get("drop")]
    img, dr = grid(nos, cols)
    for k, n in enumerate(nos):
        r, c = divmod(k, cols); x, y = G + c * (C + G), G + r * (LH + C + G)
        e = v3["items"][str(n)]
        dr.text((x + 2, y + 6), str(n), fill=FG, font=font)
        tag = {"shinigami": "S", "hollow": "H", "spare": "-"}[e["use"]]
        dr.text((x + C - 24, y + 8), tag, fill=(240, 192, 58, 255) if tag == "S" else (168, 176, 190, 255) if tag == "H" else (110, 104, 120, 255), font=font)
        img.alpha_composite(new(n).resize((C, C), Image.NEAREST), (x, y + LH))
elif mode == "edit":
    nos = [n for n in sorted(cat) if v3["items"][str(n)].get("rot") or "fill" in v3["items"][str(n)]]
    pc = cols // 2; img, dr = grid([0] * (len(nos) * 2), pc * 2)
    for k, n in enumerate(nos):
        r, c = divmod(k, pc); x, y = G + c * 2 * (C + G), G + r * (LH + C + G)
        dr.text((x + 2, y + 6), f"{n} {"R" if v3["items"][str(n)].get("rot") else "F"}", fill=FG, font=font)
        img.alpha_composite(old(n).resize((C, C), Image.NEAREST), (x, y + LH))
        img.alpha_composite(new(n).resize((C, C), Image.NEAREST), (x + C + G, y + LH))
else:  # assign
    forms = list(v3["shinigami"].keys()); LW = 0; pc = 4  # 줄마다 (사신, 호로) 쌍 4개
    rows = (len(forms) + pc - 1) // pc
    img = Image.new("RGBA", (G + pc * (2 * (C + G) + G), G + rows * (LH + C + G)), BG); dr = ImageDraw.Draw(img)
    for k, f in enumerate(forms):
        r, c = divmod(k, pc); x, y = G + c * (2 * (C + G) + G), G + r * (LH + C + G)
        s, h = v3["shinigami"][f], v3["hollow"][f]
        dr.text((x + 2, y + 8), f"{f}  {s} | {h}", fill=FG, font=small)
        img.alpha_composite(new(s).resize((C, C), Image.NEAREST), (x, y + LH))
        img.alpha_composite(new(h).resize((C, C), Image.NEAREST), (x + C + G, y + LH))
img.save(out); print(out, img.size)
