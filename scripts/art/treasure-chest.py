# 보물 상자 도트 2장 (GDD 6-17 v6.347, C.633): 32×32 칸을 손으로 찍고 10배로 키운다(방 소품 도트와 같은 결 — prop-chest.png 320×320).
# 실행: python3 -I scripts/art/treasure-chest.py public/art  → prop-treasure-chest.png(닫힘) · prop-treasure-chest-open.png(열림: 뚜껑 젖힘 + 빛)
import sys
from PIL import Image
OUT=sys.argv[1]
N=32
O=(34,22,18,255)      # 테두리
Wd=(110,56,26,255)    # 나무 어두움
W=(146,78,36,255)     # 나무
Wl=(184,108,52,255)   # 나무 밝음
G=(232,177,58,255)    # 쇠(금)
Gd=(170,118,30,255)   # 쇠 어두움
Gl=(250,222,140,255)  # 쇠 빛
In=(58,30,20,255)     # 안쪽 그늘
Y=(255,236,150,255)   # 빛
Yc=(255,250,214,255)  # 빛 가운데
def canvas(): return Image.new('RGBA',(N,N),(0,0,0,0))
def rect(im,x0,y0,x1,y1,c):
    for y in range(y0,y1+1):
        for x in range(x0,x1+1):
            if 0<=x<N and 0<=y<N: im.putpixel((x,y),c)
def body(im, top):
    # 몸통: x 4..27, y top..28
    rect(im,4,top,27,28,O)
    rect(im,5,top+1,26,27,W)
    for x in range(5,27,4): rect(im,x,top+1,x,27,Wd)   # 나무 판 결
    rect(im,5,top+1,26,top+1,Wl)
    rect(im,5,27,26,27,Wd)
    # 쇠 띠 (좌·우)
    for x0 in (7,22):
        rect(im,x0,top,x0+2,28,O); rect(im,x0+1,top+1,x0+1,27,G); rect(im,x0,top+1,x0,27,Gd); rect(im,x0+2,top+1,x0+2,27,Gd)
    # 자물쇠 판
    rect(im,13,top-1,18,top+5,O); rect(im,14,top,17,top+4,G); rect(im,14,top,17,top,Gl); rect(im,15,top+2,16,top+3,O)
    # 바닥 그림자 줄
    rect(im,3,29,28,29,(0,0,0,60))
def lid_closed(im, y0, y1):
    # 둥근 뚜껑 y0..y1
    rect(im,8,y0-1,23,y0-1,O); rect(im,5,y0,26,y0,O); rect(im,4,y0+1,27,y1,O)
    rect(im,8,y0,23,y0,Wl); rect(im,6,y0+1,25,y0+1,Wl)
    rect(im,5,y0+2,26,y1-1,W)
    rect(im,5,y0+2,26,y0+2,Wl)
    for x in range(5,27,4): rect(im,x,y0+3,x,y1-1,Wd)
    for x0 in (7,22):
        rect(im,x0,y0,x0+2,y1,O); rect(im,x0+1,y0+1,x0+1,y1-1,G); rect(im,x0,y0+1,x0,y1-1,Gd); rect(im,x0+2,y0+1,x0+2,y1-1,Gd)
    rect(im,4,y1,27,y1,O)
# 닫힘
c=canvas(); lid_closed(c,9,16); body(c,16)
# 열림: 뚜껑이 뒤로 젖혀짐(안쪽 면) + 안에서 빛
o=canvas()
# 빛 줄기 (뒤)
# 젖혀진 뚜껑 (y 3..9, 안쪽 어두운 면)
rect(o,8,2,23,2,O); rect(o,5,3,26,3,O); rect(o,4,4,27,12,O); rect(o,6,4,25,11,In); rect(o,5,11,26,11,Wd)
for x0 in (7,22): rect(o,x0,3,x0+2,12,O); rect(o,x0+1,4,x0+1,11,Gd)
# 빛: 열린 틈에서 위로 (뚜껑 앞을 지나는 빛 기둥)
for x,h in ((10,7),(13,10),(15,12),(18,10),(21,7)): rect(o,x,13-h,x,12,Y)
rect(o,15,0,16,12,Yc)
# 안쪽 입구 + 보물(금 알갱이) + 빛
rect(o,4,13,27,16,O); rect(o,5,14,26,15,Y); rect(o,8,13,23,13,Gl)
for x,y in ((7,14),(10,13),(13,14),(18,13),(21,14),(24,14)): rect(o,x,y,x+1,y,G)
body(o,16)
# 자물쇠 열림: 자물쇠 판 아래로
for im,name in ((c,'prop-treasure-chest.png'),(o,'prop-treasure-chest-open.png')):
    big=im.resize((N*10,N*10),Image.NEAREST)
    big.save(f"{OUT}/{name}")
print('ok')
