# 依使用者紅線：每邊加兩根節肢翼、六隻腳延長
from PIL import Image
import math
src=Image.open('/tmp/ar/arachne.png').convert('RGBA');PX,PY=10,15;W,H=src.width+14,src.height+PY+9
O=(3,1,10,255);A={(x,y):src.getpixel((x,y)) for x in range(src.width) for y in range(src.height) if src.getpixel((x,y))[3]}
# 腳：每隻 (x 範圍, 從哪一列開始拉長, 新腳尖 x, 新腳尖 y)
LEG=[(8,23,104,13,120),(25,35,104,29,121),(42,50,106,47,122),(72,81,108,76,132),(90,99,106,97,129),(103,112,106,109,125)]
new=dict(A)
for x0,x1,ys,tx,ty in LEG:
    seg={q:p for q,p in A.items() if x0<=q[0]<=x1 and q[1]>=ys}
    yb=max(q[1] for q in seg);xb=sum(q[0] for q in seg if q[1]==yb)/sum(1 for q in seg if q[1]==yb)
    for q in seg:new.pop(q,None)
    mine=set()
    for y in range(ys,ty+1):
        u=(y-ys)/(ty-ys);sy=round(ys+u*(yb-ys));dx=round((tx-xb)*u*u)
        for x in range(x0,x1+1):
            if (x,sy) in seg:new[x+dx,y]=seg[x,sy];mine.add((x+dx,y))
    for y in(ty-1,ty):# 腳尖收尖
        X=sorted(x for x in range(x0-8,x1+9) if (x,y) in mine)
        if X:
            c=X[len(X)//2]
            for x in X:
                if x!=c:new.pop((x,y))
            new[c,y]=O
    print('腳',x0,yb,'→',ty)
# 翼
LT,MD,DK=(188,182,204,255),(139,132,156,255),(91,86,108,255)
def limb(pts,r0,r1,knee):
    P=[];
    for a,b in zip(pts,pts[1:]):
        n=max(1,int(math.dist(a,b)*4))
        for i in range(n):P.append((a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n))
    P.append(pts[-1]);N=len(P)-1;kn=min(range(N+1),key=lambda i:math.dist(P[i],knee));o={}
    X=[p[0] for p in P];Y=[p[1] for p in P]
    for y in range(int(min(Y))-4,int(max(Y))+5):
        for x in range(int(min(X))-4,int(max(X))+5):
            i=min(range(N+1),key=lambda i:(P[i][0]-x)**2+(P[i][1]-y)**2);d=math.dist(P[i],(x,y));u=i/N
            r=r0+(r1-r0)*u+.55*math.exp(-((i-kn)/14)**2)
            if d<=r:
                a=P[max(0,i-6)];b=P[min(N,i+6)];tx,ty=b[0]-a[0],b[1]-a[1];L=math.hypot(tx,ty) or 1
                nx,ny=-ty/L,tx/L
                if ny>0:nx,ny=-nx,-ny          # 朝上的那一面受光
                s=(x-P[i][0])*nx+(y-P[i][1])*ny
                o[x,y]=LT if s>r*.25 else MD if s>-r*.45 else DK
                if abs(i-kn)<5 and s>0:o[x,y]=(206,202,220,255)
    for (x,y) in list(o):
        for i,j in((1,0),(-1,0),(0,1),(0,-1)):o.setdefault((x+i,y+j),O)
    return o
L=[limb([(31,15),(30.7,9),(29,4.5),(26,3),(18,-2),(10,-7),(4,-10),(1,-10.5)],1.55,.35,(28,4)),
   limb([(30,16),(22,11.3),(15,7),(9,6.3),(1,7),(-4,9),(-7,12)],1.55,.35,(15,7)),
   limb([(83,16),(86.5,12),(91,6),(94,4.6),(104,-.5),(112,-5),(118,-7.5),(122,-8)],1.55,.35,(92,5)),
   limb([(83,14),(90,11),(97,8.2),(100,8.3),(106,10),(113,12.5),(119,15.5),(122,18.5)],1.55,.35,(98,8))]
out=Image.new('RGBA',(W,H))
def put(D):
    for (x,y),p in D.items():
        x+=PX;y+=PY
        if 0<=x<W and 0<=y<H:out.putpixel((x,y),p)
        else:print('超出',x,y)
for k in(1,3,0,2):put(L[k])
put(new)
# 補黑邊
S=out.copy()
for x in range(W):
    for y in range(H):
        p=S.getpixel((x,y))
        if p[3] and sum(p[:3])>45:
            for i,j in((1,0),(-1,0),(0,1),(0,-1)):
                if 0<=x+i<W and 0<=y+j<H and not S.getpixel((x+i,y+j))[3]:out.putpixel((x+i,y+j),O)
print(out.size,out.getbbox());out.save('/tmp/ar/arachne2.png')
z=6;v=Image.new('RGBA',(W*z*2,H*z),(200,150,95,255));v.paste((34,28,44,255),(W*z,0,W*z*2,H*z));B=out.resize((W*z,H*z),0);v.alpha_composite(B,(0,0));v.alpha_composite(B,(W*z,0));v.save('/tmp/ar/艾瑞絲涅真身_合成.png')
