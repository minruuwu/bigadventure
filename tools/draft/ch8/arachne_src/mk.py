# 艾瑞絲涅真身：第一張當主體，左翼＋左手用第二張，腳尖用第三張
import sys;sys.path.insert(0,'/tmp/ar')
from g import load
from PIL import Image
OX,OY,W,H=20,4,128,128
def get(k,dx,dy):
    im=load(k);return {(x+dx,y+dy):im.getpixel((x,y)) for x in range(104) for y in range(104) if im.getpixel((x,y))[3]}
A=get('a',0,0);B=get('b',-17,0);C=get('c',-2,17)
def green(p):return p[1]>p[0]+8 and p[1]>p[2]+8
for D in(A,B,C):
    for q,p in list(D.items()):
        if green(p):
            if p[1]>90:del D[q]
            else:D[q]=(3,1,10,255)
M=dict(A)
for (x,y) in list(M):
    if (x<8 and y<74) or (x<14 and y<59) or (x<25 and y<43):del M[x,y]
for (x,y),p in B.items():
    if (x<8 and y<74) or (x<14 and y<60) or (x<21 and y<56) and not(x>=14 and y>=43 and (x,y) in A) or (x<25 and y<43):M[x,y]=p
# 最左邊那隻腳：第二張往右 2 格
for (x,y) in list(M):
    if y>=74 and (x<9 and not(x>=7 and y>=92)):del M[x,y]
for (x,y),p in B.items():
    if y>=74 and x<=6 and not(x==6 and y>=92):M.setdefault((x+2,y),p)
# 腳尖：每隻腳各自對齊
def tip(x0,x1,dx,y0=102):
    for (x,y),p in C.items():
        if y>=y0 and x0<=x<=x1:M[x+dx,y]=p
for (x,y) in list(M):
    if y>=102 and x>3:del M[x,y]
tip(5,15,0);tip(20,28,2);tip(50,60,2);tip(68,78,1);tip(83,93,0)
for (x,y),p in C.items():# 最左腳的腳尖借第二隻腳的
    if 107<=y and 7<=x<=12:M[x-14-(y-107)//3,y-3]=p
o=Image.new('RGBA',(W,H))
for (x,y),p in M.items():
    if 0<=x+OX<W and 0<=y+OY<H:o.putpixel((x+OX,y+OY),p)
print(o.getbbox());o.save('/tmp/ar/arachne.png')
z=9;v=Image.new('RGBA',(W*z,H*z),(110,140,100,255));v.alpha_composite(o.resize((W*z,H*z),0));v.save('/tmp/ar/v.png')
