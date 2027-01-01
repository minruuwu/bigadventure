# 深淵史萊姆背後的日蝕：本體（半徑 11 格）不變，十字焰往內縮短成 1/2.6（使用者 2027-01-01：這樣比較可愛，戰場和圖鑑都用這版）
import os,math
from PIL import Image
A=os.path.dirname(os.path.abspath(__file__))+'/../../../assets/monsters/'
im=Image.open(A+'ch8_veclipse_fr.png').convert('RGBA');o=Image.new('RGBA',im.size);p=im.load();q=o.load();K=2.6
for f in range(48):
    X=f%8*70;Y=f//8*72
    for j in range(72):
        for i in range(70):
            dx=i-36;dy=j-41.5;r=math.hypot(dx,dy);k=1 if r<=11 else (11+(r-11)*K)/r
            u,v=(i,j) if r<=11 else (math.floor(36+dx*k+.5),math.floor(41.5+dy*k+.5))
            if 0<=u<70 and 0<=v<72:q[X+i,Y+j]=p[X+u,Y+v]
o.save(A+'ch8_veclipse_fr_v2.png',optimize=True)
