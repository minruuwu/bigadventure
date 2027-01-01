# 亞巴頓真身（圖鑑 Q 版）：絲帶翅膀（從胸口面具後方散開，左右各六條）＋兩角之間一小團紫火
from PIL import Image
import math,sys
b=Image.open('abaddon2_q_body.png').convert('RGBA')
W,H=80,68;OX,OY=19,2;N=12                       # 12 格循環
# 右側六條（身體座標）；左側鏡射，微調長度讓兩邊不要一模一樣
A=[([(27,30),(36,18),(41,8),(46,3),(51,-1)],0),([(28,31),(39,20),(47,15),(53,11),(60,10)],.17),([(28,33),(41,27),(49,27),(55,23),(60,24)],.34),
   ([(28,35),(41,34),(48,36),(54,34),(59,39)],.5),([(28,37),(40,41),(46,45),(52,45),(57,51)],.67),([(27,39),(37,48),(42,54),(49,56),(54,62)],.84)]
MX=45
B=[([(MX-x+dx*min(1,i/2),y+dy*min(1,i/2)) for i,(x,y) in enumerate(P)],ph+.45) for (P,ph),(dx,dy) in zip(A,((1,1),(2,-2),(-1,-3),(1,-1),(-1,2),(2,0)))]
FL=lambda Z:[([(MX-x,y) for x,y in P],ph) for P,ph in Z]
A,B=FL(B),FL(A)                                 # 身體朝右，翅膀左右翻
def cr(P,ph,t):
    C=[P[0]]+P+[P[-1]];Q=[];n=len(P)-1
    for j in range(n):
        a,b_,c,d=C[j:j+4]
        for i in range(40):
            v=i/40;Q.append(tuple(.5*(2*b_[k]+(c[k]-a[k])*v+(2*a[k]-5*b_[k]+4*c[k]-d[k])*v*v+(3*b_[k]-a[k]-3*c[k]+d[k])*v**3) for k in(0,1)))
    M=len(Q)-1;o=[]
    for i,(x,y) in enumerate(Q):
        u=i/M;x2,y2=Q[min(M,i+2)];x1,y1=Q[max(0,i-2)];l=math.hypot(x2-x1,y2-y1) or 1
        w=2*math.pi*(1.4*u-t-ph);s=1.9*min(1,u*1.6)*math.sin(w);nx,ny=(y2-y1)/l,-(x2-x1)/l;o.append((x+nx*s,y+ny*s,u,w,nx,ny))
    return o
def lerp(a,c,u):return tuple(int(a[i]+(c[i]-a[i])*u) for i in range(3))+(255,)
def wing(o,t):
    px=o.load()
    for P,ph in(A+B)[::-1]:
        M={}
        for x,y,u,w,nx,ny in cr(P,ph,t):
            if ny>0:nx,ny=-nx,-ny
            tw=math.cos(w-.6);wd=(.4+.95*abs(tw))*(1 if u<.74 else (1-u)/.26*.8+.2)
            for k in range(-4,5):
                d=k*.4
                if abs(d)>wd:continue
                X,Y=round(x+nx*d)+OX,round(y+ny*d)+OY
                if 0<=X<W and 0<=Y<H:M[X,Y]=lerp((222,226,238),(128,128,158),u) if tw>0 and d>-.3 else lerp((146,148,170),(92,90,116),u) if tw>0 else lerp((96,92,120),(66,60,86),u)
        for X,Y in M:
            if (X,Y+1) not in M and Y+1<H:px[X,Y+1]=(46,40,62,255)
        for q,c in M.items():px[q]=c
# 小火團：懸浮在頭頂上方，底部圓弧收尖，外深內亮
FX,FY=23.5,12.6
def fire(o,t):
    px=o.load();F={}
    bob=.6*math.sin(2*math.pi*t)                    # 輕輕上下飄
    for cx,hh,hw,ph,sp,up in((0,10.5,3,0,1,0),(-2.5,6.3,1.7,.35,2,2.2),(2.6,7,1.7,.7,1,2),(0,6.5,3.7,.2,2,.4)):
        h=hh*(1+.13*math.sin(2*math.pi*(sp*t+ph))) 
        for i in range(int(h*4)+1):
            u=i/4/h if h else 0
            if u>1:break
            x=FX+cx+1.5*u**1.3*math.sin(2*math.pi*(u*.8-t*sp-ph));y=FY+bob-up-u*h;w=hw*(1-u)**.75*1.15*min(1,.12+u*3.4)**.7
            for X in range(math.floor(x-w),math.ceil(x+w)+1):
                d=abs(X-x)/(w+.01)
                if d<=1:F[X,round(y)]=max(F.get((X,round(y)),0),(1-d*.75)*(1-u*.62))
    for (X,Y),k in F.items():px[X+OX,Y+OY]=((84,34,160) if k<.34 else (132,66,222) if k<.55 else (186,128,255) if k<.78 else (240,222,255))+(255,)
    for ph,x0 in((0,-2),(.5,2.5)):                 # 兩點火星
        v=(t+ph)%1
        if .1<v<.8:px[round(FX+x0+math.sin(6.3*v))+OX,max(0,round(FY-7-v*7)+OY)]=(196,140,255,255)
def frame(t,w=1,f=1):
    o=Image.new('RGBA',(W,H))
    if w:wing(o,t)
    o.alpha_composite(b,(OX,OY))
    if f:fire(o,t)
    return o
if __name__=='__main__':
    F=[frame(i/N) for i in range(N)];bx=[f.getbbox() for f in F];print(min(x[0] for x in bx),min(x[1] for x in bx),max(x[2] for x in bx),max(x[3] for x in bx))
    exec(open('mk_ab1_wing.py').read().split("F=[frame(")[0].replace("W,H=","W1,H1=").replace("OX,OY=","OX1,OY1=").replace("(W,H)","(W1,H1)").replace("X<W ","X<W1 ").replace("Y<H:","Y<H1:").replace("q[0]<W ","q[0]<W1 ").replace("q[1]<H:","q[1]<H1:").replace("+OX","+OX1").replace("+OY","+OY1").replace("(OX,OY)","(OX1,OY1)"),G:={})
    F1=[G['frame'](i/N) for i in range(N)];s=6;O=[]
    for a,c in zip(F1,F):
        z=Image.new('RGBA',(164,72),(211,180,128,255));z.alpha_composite(a,(0,4));z.alpha_composite(c,(82,0));O.append(z.resize((984,432),0).convert('RGB'))
    O[1].save('/tmp/w/p2.png');pal=O[0].quantize(160,dither=0);O=[x.quantize(palette=pal,dither=0) for x in O]
    O[0].save(sys.argv[1],save_all=True,append_images=O[1:],duration=150,loop=0)
