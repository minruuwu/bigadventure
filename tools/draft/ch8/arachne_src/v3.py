# 新骨翼＝原本最外側那根的弧線，繞同一個關節往上轉；腳下半段重畫成直順的尖腳
from PIL import Image
import math
src=Image.open('/tmp/ar/arachne.png').convert('RGBA');PX,PY=20,13;W,H=src.width+38,src.height+PY+8
O=(3,1,10,255);A={(x,y):src.getpixel((x,y)) for x in range(src.width) for y in range(src.height) if src.getpixel((x,y))[3]}
BONE=((206,202,220,255),(188,182,204,255),(139,132,156,255),(91,86,108,255));LEGC=((74,76,90,255),(60,62,74,255),(38,38,48,255),(30,23,34,255))
def smooth(p,n=14):# Catmull-Rom
    q=[p[0]]+p+[p[-1]];o=[]
    for i in range(1,len(q)-2):
        a,b,c,d=q[i-1:i+3]
        for k in range(n):
            t=k/n;o.append(tuple(.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t**3) for j in(0,1)))
    return o+[p[-1]]
def limb(pts,r0,r1,pal,knee=None,left=False):
    P=smooth(pts);N=len(P)-1;kn=min(range(N+1),key=lambda i:math.dist(P[i],knee)) if knee else -99;o={};X=[p[0] for p in P];Y=[p[1] for p in P]
    for y in range(int(min(Y))-4,int(max(Y))+5):
        for x in range(int(min(X))-4,int(max(X))+5):
            i=min(range(N+1),key=lambda i:(P[i][0]-x)**2+(P[i][1]-y)**2);d=math.dist(P[i],(x,y));u=i/N
            if d<=r0+(r1-r0)*u**1.3+.5*math.exp(-((i-kn)/5)**2):
                a=P[max(0,i-4)];b=P[min(N,i+4)];tx,ty=b[0]-a[0],b[1]-a[1];L=math.hypot(tx,ty) or 1;nx,ny=-ty/L,tx/L
                if (nx>0 if left else ny>0):nx,ny=-nx,-ny
                s=(x-P[i][0])*nx+(y-P[i][1])*ny
                o[x,y]=pal[0] if abs(i-kn)<3 and s>0 else pal[1] if s>.3 else pal[2] if s>-.75 else pal[3]
    for q in list(o):
        for i,j in((1,0),(-1,0),(0,1),(0,-1)):o.setdefault((q[0]+i,q[1]+j),O)
    return o
T=lambda p:[(x+20,y+4) for x,y in p]
def fan(rib,pv,deg,sc):
    c,s=math.cos(math.radians(deg)),math.sin(math.radians(deg));return [(pv[0]+((x-pv[0])*c-(y-pv[1])*s)*sc,pv[1]+((x-pv[0])*s+(y-pv[1])*c)*sc) for x,y in rib]
LR=T([(15,10.5),(8,14.5),(0,20.5),(-5,25.5),(-8,32),(-10,40),(-11.5,50),(-9.5,61)]);RR=T([(59.5,11),(69,13.5),(80,19),(89,24),(93,31),(96,41),(98,50),(98,60)])
exec(open('/tmp/ar/bone.py').read())
wing=[];deco=[]
L2=T([(14,13),(10,20),(4,30),(1,38),(-1,48),(0,61)]);L3=T([(15,13),(14,22),(12,32),(11,42),(12,50),(14,57)])
R2=T([(61,13),(70,22),(80,33),(84.5,42),(88,50),(88,60)]);R3=T([(61,14),(66,24),(73,36),(75.5,44),(74.5,50)])
SL=T([(17.5,13),(19,22),(21,32),(23,39)]);SR=T([(59,14),(57.5,23),(55,32),(53,39)])
# 左翼離鏡頭遠：整片往肩膀方向橫向壓縮
HK=T([(15,10),(18.5,7.3),(23,6)]);OL=[LR,L2,L3,SL,HK];KX=.76
sq=lambda p:[(44+(x-44)*KX,y) for x,y in p]
LR0=LR;LR,L2,L3,SL,HK=map(sq,OL)
OUT=[(.2,0),(.41,1),(.6,0),(.77,.75)];INN=[(.45,.7),(.74,0)]
LW=[]
for r,nd,b,w in((L3,INN,.8,1.15),(L2,INN,.85,1.25),(LR,OUT,.92,1.35)):
    D=limb(r,w,.85,BONE,r[3]);cut(D,r);D.update(dress(r,nd,True,b));LW.append(D)
D=limb(SL,1.3,1.5,BONE);D.update(dress(SL,[(.45,0)],False,.95));LW.append(D);LW.append(limb(HK,1.4,.5,BONE))
for r,nd,b in((R3,INN,.85),(R2,INN,.9),(RR[:-2]+[(118,51),(117,57)],OUT,1)):deco.append(dress(r,nd,True,b))
deco+=[dress(SR,[(.45,0)],False)]
for rib,sg in((LR0,1),(RR,-1)):
    for deg,sc in((34,.97),(66,.92)):
        r=fan(rib,rib[0],sg*(deg+(5 if deg<50 else 11) if sg>0 else deg),sc)
        if sg>0:r=sq(r)
        D=limb(r,1.35 if sg>0 else 1.5,.9,BONE,r[3]);cut(D,r);D.update(dress(r,OUT,True,.92 if sg>0 else 1));wing.append(D)
# 腳：清掉原本下半段再重畫
new=dict(A)
def wipe(x0,x1,ys):
    for q in list(new):
        if x0<=q[0]<=x1 and q[1]>=ys:del new[q]
# 腳：原本的腳和倒鉤全部保留，只從 ys 往下重做延長段，寬度和方向都接原本的
SEG=[(8,23,104,120),(25,35,106,123),(42,50,105,123),(72,81,109,132),(90,99,107,128),(103,112,106,125)]
def span(x0,x1,y):
    X=[x for x in range(x0,x1+1) if (x,y) in A];return ((X[0]+X[-1])/2,(X[-1]-X[0]+1)/2) if X else None
legs=[]
for n,(x0,x1,ys,ty) in enumerate(SEG):
    c1,w1=span(x0,x1,ys);c0,_=span(x0,x1,ys-7);sl=(c1-c0)/7;sl=max(-.45,min(.45,sl));L=ty-ys
    wipe(x0,x1,ys)
    l={}
    for y in range(ys,ty+1):
        u=(y-ys)/L;c=c1+sl*(y-ys)*(1-.35*u);w=w1*(1-u)**.8+.5*u           # 直直順著原本的方向收尖
        a,b=round(c-w+.5),round(c+w-.5)
        if b<a:b=a
        for x in range(a,b+1):
            v=(x-a)/max(1,b-a);l[x,y]=O if x in(a,b) else LEGC[1] if v<.45 else LEGC[2] if v<.75 else LEGC[3]
    legs.append(l);print('腳',n,round(c1,1),round(w1,1),round(sl,2))
for r in(R2,R3):cut(new,r,.79)
far={q:p for q,p in new.items() if q[0]>=45 or q[1]>64 or (q[1]>=46 and q[0]>=36)}
lw={q:p for q,p in new.items() if q not in far}
for r in OL:cut(lw,r,0,3.6)
new={**far,**lw}
cut(new,RR,.62,2.9)
exec(open('/tmp/ar/abd.py').read())
out=Image.new('RGBA',(W,H))
def put(D):
    for (x,y),p in D.items():
        x+=PX;y+=PY
        if 0<=x<W and 0<=y<H:out.putpixel((x,y),p)
        else:print('超出',x,y)
for w in(wing[1],wing[3],wing[0],wing[2],*LW):put(w)
put(new)
put(limb(RR[3:-2]+[(118,51)],1.4,1.1,BONE))
for d in deco:put({q:p for q,p in d.items() if not(q[1]>63 and q[0]<30)})
for l in legs:put(l)
S=out.copy()
for x in range(W):
    for y in range(H):
        p=S.getpixel((x,y))
        if p[3] and sum(p[:3])>45:
            for i,j in((1,0),(-1,0),(0,1),(0,-1)):
                if 0<=x+i<W and 0<=y+j<H and not S.getpixel((x+i,y+j))[3]:out.putpixel((x+i,y+j),O)
seen=set();Q=out.load()
for x in range(W):
    for y in range(H):
        if Q[x,y][3] and (x,y) not in seen:
            q=[(x,y)];seen.add((x,y))
            for a,b in q:
                for i in(-1,0,1):
                    for j in(-1,0,1):
                        n=(a+i,b+j)
                        if 0<=n[0]<W and 0<=n[1]<H and n not in seen and Q[n][3]:seen.add(n);q.append(n)
            if len(q)<20:
                for c in q:Q[c]=(0,0,0,0)
# 主眼改成紅色：上亮下深，兩眼同一套
for x0 in(69,76):
    for (i,j),c in {(0,0):(255,112,104),(1,0):(214,18,46),(0,1):(236,26,52),(1,1):(132,6,34)}.items():out.putpixel((x0+i,51+j),c+(255,))
print(out.size,out.getbbox());out.save('/tmp/ar/arachne2.png')
# 圖層：腹部在光陣後面，其他在前面
base=Image.new('RGBA',(W,H))
for (x,y),p in new.items():
    if (x,y) in ABD or (p[3] and sum(p[:3])<24 and x>=64 and any((x+i,y+j) in ABD for i in(-1,0,1) for j in(-1,0,1)) and not any((x+i,y+j) in new and (x+i,y+j) not in ABD and sum(new[x+i,y+j][:3])>=24 for i in(-1,0,1) for j in(-1,0,1))):base.putpixel((x+PX,y+PY),p)
front=out.copy()
for x in range(W):
    for y in range(H):
        b=base.getpixel((x,y))
        if b[3] and out.getpixel((x,y))==b:front.putpixel((x,y),(0,0,0,0))
base.save('/tmp/ar/arachne_abd.png');front.save('/tmp/ar/arachne_front.png')
z=6;v=Image.new('RGBA',(W*z*2,H*z),(200,150,95,255));v.paste((34,28,44,255),(W*z,0,W*z*2,H*z));B=out.resize((W*z,H*z),0);v.alpha_composite(B,(0,0));v.alpha_composite(B,(W*z,0));v.save('/tmp/ar/艾瑞絲涅真身_合成.png')
