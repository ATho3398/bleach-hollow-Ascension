"""픽셀 스킨 시안 — 마스크 그림 만들기 (색 없음: 흰 모양 + 알파만. 색은 CSS 가 토큰으로 채운다).

만드는 것 (docs/design/pixel-skin-draft/px/):
  icon-<id>.png   8×8 도트 아이콘 → 64×64 (도트 1칸 = 8px = 화면 2px × 4배 밀도). CSS mask 로 currentColor 를 채운다.
  frame-ring.png  9-slice 테두리 마스크 (모서리 계단 + 모서리 눈금). -webkit-mask-box-image / mask-border 로 쓴다.
  frame-fill.png  9-slice 바탕 마스크 (같은 모서리 계단, 안쪽 꽉 참).

4배 밀도로 굽는 까닭: 화면 1배·2배·4배 기기에서는 정수배로 줄어 계단이 또렷하다(1배 = 4칸 평균이지만 칸이 한 색이라 그대로).
2.625배 같은 기기는 어쩔 수 없이 가장자리가 반 칸 번진다 — 보고서 '정수 아닌 배율' 항목.

실행: python3 docs/design/pixel-skin-draft/make-assets.py
"""
from pathlib import Path
from PIL import Image

OUT = Path(__file__).resolve().parent / "px"
OUT.mkdir(exist_ok=True)
SCALE = 8  # 도트 1칸 = PNG 8px (= 화면 2px × 4배 밀도)

ICONS = {
    "pause": [
        "........",
        ".##..##.",
        ".##..##.",
        ".##..##.",
        ".##..##.",
        ".##..##.",
        ".##..##.",
        "........",
    ],
    "help": [
        "..####..",
        ".##..##.",
        ".....##.",
        "....##..",
        "...##...",
        "........",
        "...##...",
        "........",
    ],
    "timer": [
        "..####..",
        ".#....#.",
        "#..#...#",
        "#..#...#",
        "#..###.#",
        "#......#",
        ".#....#.",
        "..####..",
    ],
    "risk": [
        "...##...",
        "..#..#..",
        "..#..#..",
        ".##..##.",
        ".######.",
        "###..###",
        "########",
        "........",
    ],
    "info": [
        "..####..",
        ".##..##.",
        "########",
        "###..###",
        "###..###",
        "###..###",
        ".##..##.",
        "..####..",
    ],
    "guard": [
        "########",
        "#......#",
        "#......#",
        "#......#",
        ".#....#.",
        ".#....#.",
        "..#..#..",
        "...##...",
    ],
    "deck": [
        "..######",
        "..#....#",
        "######.#",
        "#....#.#",
        "#....#.#",
        "#....###",
        "#....#..",
        "######..",
    ],
    "heal": [
        "...##...",
        "...##...",
        "...##...",
        "########",
        "########",
        "...##...",
        "...##...",
        "...##...",
    ],
    "heavy": [
        ".######.",
        ".######.",
        ".######.",
        "...##...",
        "...##...",
        "...##...",
        "...##...",
        "...##...",
    ],
}


def bitmap(rows, scale=SCALE):
    h, w = len(rows), len(rows[0])
    img = Image.new("RGBA", (w * scale, h * scale), (0, 0, 0, 0))
    px = img.load()
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch == "#":
                for dy in range(scale):
                    for dx in range(scale):
                        px[x * scale + dx, y * scale + dy] = (255, 255, 255, 255)
    return img


for name, rows in ICONS.items():
    assert all(len(r) == 8 for r in rows) and len(rows) == 8, name
    bitmap(rows).save(OUT / f"icon-{name}.png")

# 9-slice: 9×9 도트. 모서리 4칸 · 가운데 1칸(늘림). 모서리 = 2단 계단 + 안쪽 눈금 한 점(가면 이음매/칼집 장식 자리)
RING = [
    "..#####..",
    ".#.....#.",
    "#.#...#.#",
    "#.......#",
    "#.......#",
    "#.......#",
    "#.#...#.#",
    ".#.....#.",
    "..#####..",
]
FILL = [
    "..#####..",
    ".#######.",
    "#########",
    "#########",
    "#########",
    "#########",
    "#########",
    ".#######.",
    "..#####..",
]
bitmap(RING).save(OUT / "frame-ring.png")
bitmap(FILL).save(OUT / "frame-fill.png")
print("saved", sorted(p.name for p in OUT.iterdir()))
