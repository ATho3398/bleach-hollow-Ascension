#!/usr/bin/env python3
"""갈무리11 서브셋에 고유 블록 뜻 한자를 넣는다 (C.1001, GDD 14-1).

원본 = npm 패키지 galmuri 2.40.3 의 dist/Galmuri11.ttf (SIL OFL 1.1 — fonts/Galmuri-OFL.md, 줄이기·고치기 허용).
지금 서브셋(src/ui/bha/fonts/galmuri11-subset.woff2)의 글자 + formBlocks.json 의 ruby 한자로 다시 줄인다.
원본에 없는 한 글자 '焰'은 같은 글꼴의 획으로 맞춘다: 왼쪽 火 = '焔', 오른쪽 = '餡'.
굵은 갈무리·프리텐다드·함렛 원본에는 한자가 없어, 한자는 갈무리11 보통 굵기로만 쓴다(.bha-gloss).

필요: pip install fonttools brotli · npm pack galmuri@2.40.3
사용: python3 scripts/pixel-skin/subset-galmuri.py <Galmuri11.ttf>
"""
import json
import os
import sys
from fontTools import subset
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FONTS = os.path.join(ROOT, 'src/ui/bha/fonts')
OUT = os.path.join(FONTS, 'galmuri11-subset.woff2')
PX = 100  # 도트 1칸 (1200 = 12칸)
YEOM = """
..#....#...
..#....####
#.##...#..#
#.#...#...#
#.#......##
#.#....#...
..#...#..##
..#...#...#
.#.#..##.##
.#.#..#...#
#.....#####
"""

glosses = json.load(open(os.path.join(ROOT, 'src/data/evolution/formBlocks.json'), encoding='utf8'))['glosses']
hanja = {c for by in glosses.values() for g in by.values() for c in g['ruby']}
font = TTFont(sys.argv[1])
cmap = font.getBestCmap()
if '焰' in hanja and ord('焰') not in cmap:
    pen = TTGlyphPen(None)
    for r, row in enumerate(YEOM.split()):
        y = (10 - r) * PX
        x = 0
        while x < len(row):
            if row[x] == '#':
                end = x
                while end < len(row) and row[end] == '#':
                    end += 1
                pen.moveTo((x * PX, y)); pen.lineTo((x * PX, y + PX)); pen.lineTo((end * PX, y + PX)); pen.lineTo((end * PX, y)); pen.closePath()
                x = end
            else:
                x += 1
    name = 'uni7130'
    font.setGlyphOrder(font.getGlyphOrder() + [name])
    font['glyf'][name] = pen.glyph()
    font['hmtx'][name] = (12 * PX, 0)
    for t in font['cmap'].tables:
        if t.isUnicode():
            t.cmap[ord('焰')] = name
missing = sorted(c for c in hanja if ord(c) not in font.getBestCmap())
if missing:
    sys.exit('갈무리11 원본에 없는 한자: ' + ''.join(missing))
opt = subset.Options()
opt.layout_features = ['*']
opt.flavor = 'woff2'
s = subset.Subsetter(opt)
s.populate(unicodes=set(TTFont(OUT).getBestCmap()) | {ord(c) for c in hanja})
s.subset(font)
subset.save_font(font, OUT, opt)
open(os.path.join(FONTS, 'galmuri11-hanja.chars.txt'), 'w', encoding='utf8').write(''.join(sorted(chr(c) for c in TTFont(OUT).getBestCmap() if 0x4E00 <= c <= 0x9FFF)))
print(f'{OUT}: {os.path.getsize(OUT) / 1024:.1f}KB, 한자 {len(hanja)}자')
