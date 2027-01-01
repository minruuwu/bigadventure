# 新骨翼＝原本最外側那根的弧線，繞同一個關節往上轉；腳下半段重畫成直順的尖腳
from PIL import Image
import math
src=Image.open('/tmp/ar/arachne.png').convert('RGBA');PX,PY=20,9;W,H=src.width+34,src.height+PY+10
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
wing=[]
for rib,sg in((LR,1),(RR,-1)):
    for deg,sc in((34,.97),(66,.92)):
        r=fan(rib,rib[0],sg*(deg+(5 if deg<50 else 11) if sg>0 else deg),sc);wing.append(limb(r,1.5,.55,BONE,r[3]))
# 腳：清掉原本下半段再重畫
new=dict(A)
exec(open('/tmp/ar/abd.py').read())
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
out=Image.new('RGBA',(W,H))
def put(D):
    for (x,y),p in D.items():
        x+=PX;y+=PY
        if 0<=x<W and 0<=y<H:out.putpixel((x,y),p)
        else:print('超出',x,y)
for w in(wing[1],wing[3],wing[0],wing[2]):put(w)
put(new)
for l in legs:put(l)
S=out.copy()
for x in range(W):
    for y in range(H):
        p=S.getpixel((x,y))
        if p[3] and sum(p[:3])>45:
            for i,j in((1,0),(-1,0),(0,1),(0,-1)):
                if 0<=x+i<W and 0<=y+j<H and not S.getpixel((x+i,y+j))[3]:out.putpixel((x+i,y+j),O)
print(out.size,out.getbbox());out.save('/tmp/ar/arachne2.png')
z=6;v=Image.new('RGBA',(W*z*2,H*z),(200,150,95,255));v.paste((34,28,44,255),(W*z,0,W*z*2,H*z));B=out.resize((W*z,H*z),0);v.alpha_composite(B,(0,0));v.alpha_composite(B,(W*z,0));v.save('/tmp/ar/艾瑞絲涅真身_合成.png')
