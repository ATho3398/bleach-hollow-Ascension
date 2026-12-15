# 펫 창·목록 칸용 정지 그림 (C.888, GDD 9-4 — 사용자 2026-12-15 "그 펫창, 선택에서도 움직일 필요는 없는데. 걍 정지이미지로 ㄱㄱ"):
# 카드에 쓰는 움직이는 펫 그림(원래 한 장인 그림은 건너뜀 · <그림 키>-card 가 있으면 그것, 없으면 기본 그림)의 첫 장(대기 동작 첫 장)을 같은 판 크기로 떼어
# public/art/<파일>-still.webp 로 쓴다. 판 크기가 같아 카드 맞춤 상자(cardFit.json, 원본 파일 이름 기준)를 그대로 쓴다 = 같은 자리·크기.
# 방·모험·전투에서 따라다니는 펫(petBuddy)은 원본(움직임) 그대로.
# 실행: python3 scripts/pet-card-frame.py   (--check: 원본보다 오래됐거나 빠진 정지 그림이 있으면 실패)
from PIL import Image
import os, sys

ROOT = os.path.join(os.path.dirname(__file__), '..', 'public', 'art')
SKIP = ('-walk', '-stand', '-still')

def sources():
    names = sorted(f[:-5] for f in os.listdir(ROOT) if f.startswith('pet-') and f.endswith('.webp'))
    out = []
    for n in names:
        if n.endswith(SKIP): continue
        if not n.endswith('-card') and f'{n}-card' in names: continue  # 카드는 제자리 그림 쪽
        out.append(n)
    return out

def first_frame(path):
    im = Image.open(path)
    im.seek(0)
    return im.convert('RGBA')

def main():
    check = '--check' in sys.argv
    bad = []
    for n in sources():
        src = os.path.join(ROOT, f'{n}.webp'); dst = os.path.join(ROOT, f'{n}-still.webp')
        if getattr(Image.open(src), 'n_frames', 1) <= 1:  # 원래 정지 그림(콘 등)은 그대로 씀
            if os.path.exists(dst):
                if check: bad.append(f'{n}: 정지 원본인데 -still 있음')
                else: os.remove(dst)
            continue
        fr = first_frame(src)
        if check:
            if not os.path.exists(dst): bad.append(f'{n}: 없음'); continue
            old = Image.open(dst).convert('RGBA')
            if old.size != fr.size or old.tobytes() != fr.tobytes(): bad.append(f'{n}: 다름')
            continue
        fr.save(dst, 'WEBP', lossless=True, quality=100, method=6)
        print(f'{n}-still.webp {fr.size[0]}x{fr.size[1]}')
    if bad:
        print('정지 그림 다시 굽기 필요:', *bad, sep='\n  '); sys.exit(1)

main()
