# 蛛后：第一張的頭與上半身（右移 DX）＋第二張的蜘蛛身體
from PIL import Image
import sys
DX,DY,CUT=4,0,46
A=Image.open('queen_v2_src.png').convert('RGBA').copy();B=Image.open('queen_v3_src.png').convert('RGBA').copy()
a=A.load();o=B.load();a[13,31]=a[12,32]
lum=lambda c:sum(c[:3])/3
DK=[(0,0,0,255),(22,20,28,255),(28,27,36,255)]
# 王冠改成舊圖的銀灰色（色階取自舊圖頭頂），描邊和紅寶石不動
SV=[(86,81,105),(117,116,140),(152,152,177),(193,194,209),(219,221,233)]
for y in range(2,15):
    for x in range(27,44):
        c=a[x,y];l=lum(c)
        if not c[3] or l<13 or (x,y)==(32,11) or (y>=12 and (l>95 or not 30<=x<=34)):continue
        a[x,y]=SV[0 if l<24 else 1 if l<36 else 2 if l<62 else 4]+(255,)
a[32,3]=SV[4]+(255,);a[32,11]=(190,40,58,255)
# 第二張：清掉上半身、手臂、肩刺
for y in range(0,CUT+1):
    for x in range(96):
        if x<=49 and not(x<=24 and y>=45):o[x,y]=(0,0,0,0)
        elif 50<=x<=54 and y<=29:o[x,y]=(0,0,0,0)
# 露出來的背甲前緣：補成暗甲殼，邊緣描黑
for y in range(30,CUT+1):
    l=52-(y-30)//2 if y<38 else 46
    for x in range(l,60):
        c=o[x,y]
        if not c[3] or (c[0]>c[1]+14 and x<=58) or (x<=54 and lum(c)>70):o[x,y]=DK[0] if x==l or y==30 else DK[1+((x//2+y//2)%3==0)]
# 第一張：上半身
M=set()
for y in range(0,CUT+1):
    for x in range(0,50):
        if a[x,y][3]:M.add((x,y))
H={(x,y) for y in range(30,39) for x in range(50,63) if a[x,y][3] and lum(a[x,y])>=72 and not(a[x,y][0]>a[x,y][1]+22)}
M|=H|{(x+i,y+j) for x,y in H for i,j in((1,0),(-1,0),(0,1),(0,-1)) if a[x+i,y+j][3] and lum(a[x+i,y+j])<60}
for x,y in M:o[x+DX,y+DY]=a[x,y]
for y in range(26,44):                       # 右手旁的零星紫點換成甲殼色
    for x in range(54,68):
        c=o[x,y]
        if c[3] and c[0]>c[1]+18 and lum(c)<85:o[x,y]=DK[2]
B=B.crop(B.getbbox())
for y in range(12):                          # 王冠中間封閉的 T 字洞補成銀灰
    for x in range(26,43):
        if B.getpixel((x,y))[3]:continue
        st=[(x,y)];se=set();op=False
        while st:
            c=st.pop()
            if c in se:continue
            if not(0<=c[0]<B.width and 0<=c[1]<B.height):op=True;break
            if B.getpixel(c)[3]:continue
            se.add(c);st+=[(c[0]+1,c[1]),(c[0]-1,c[1]),(c[0],c[1]+1),(c[0],c[1]-1)]
        if not op:
            for c in se:print('hole',c)
            for c in se:B.putpixel(c,(SV[3] if c[1]==min(q[1] for q in se) else SV[2])+(255,))
B.save('queen_mix.png');print(B.size,Image.open('queen_v3_src.png').getbbox())
