# 亞巴頓第一階段（圖鑑 Q 版）：E 尺寸修臉＋縮小版絲帶翅膀
from PIL import Image
import math,random
b=Image.open('abaddon1_q_E.png').convert('RGBA');p=b.load()
BK=(17,17,20,255);BO=(214,206,184,255);SH=(178,164,138,255);CR=(84,74,74,255)
# 面具：補平整、兩個眼洞、一道裂痕
for y,a,c in((9,19,23),(10,18,24),(11,17,24),(12,16,24),(13,16,24),(14,16,24),(15,17,23),(16,18,23),(17,18,22),(18,19,21)):
    for x in range(a,c+1):p[x,y]=SH if x==a or y==18 else BO
for x,y in((17,12),(18,12),(19,12),(17,13),(18,13),(19,13),(18,14),(23,12),(24,12),(23,13),(24,13)):p[x,y]=BK
for x,y in((21,9),(21,10),(20,11),(21,12),(21,13)):p[x,y]=CR
# 寶石
G={(20,23):1,(19,24):1,(20,24):3,(21,24):2,(19,25):1,(20,25):2,(21,25):1,(20,26):1}
for q,k in G.items():p[q]={1:(74,40,112,255),2:(128,74,186,255),3:(206,164,248,255)}[k]
# 手臂和袍子之間的小洞補成暗色，翅膀才不會從洞裡透出來
_s=[(0,0)];_o=set()
_q=Image.new('RGBA',(b.width+2,b.height+2));_q.paste(b,(1,1));_z=_q.load()
while _s:
    a_=_s.pop()
    if a_ in _o or not(0<=a_[0]<_q.width and 0<=a_[1]<_q.height) or _z[a_][3]:continue
    _o.add(a_);_s+=[(a_[0]+1,a_[1]),(a_[0]-1,a_[1]),(a_[0],a_[1]+1),(a_[0],a_[1]-1)]
for _y in range(b.height):
    for _x in range(b.width):
        if not p[_x,_y][3] and (_x+1,_y+1) not in _o:p[_x,_y]=(24,20,32,255);print('hole',_x,_y)
W,H=80,68;OX,OY=21,19
L=[([(18,20),(14,8),(9,-3),(4,-10),(-4,-13)],.0),([(17,20),(10,7),(3,-1),(-5,-5),(-13,-8)],.1),([(16,21),(7,12),(-2,7),(-10,6),(-18,2)],.24),
   ([(15,22),(5,17),(-4,17),(-11,20),(-19,18)],.4),([(15,23),(4,24),(-5,28),(-11,33),(-18,34)],.56),([(16,24),(6,30),(-2,36),(-7,42),(-14,45)],.72)]
R=[([(20,20),(24,6),(29,-5),(34,-13),(30,-16),(24,-13)],.06),([(21,20),(29,9),(37,0),(45,-7),(46,-12),(40,-10)],.2),([(21,21),(32,13),(42,7),(51,2),(54,5),(49,9)],.34),
   ([(21,22),(33,19),(43,18),(52,16),(55,20),(49,23)],.5),([(21,23),(33,26),(42,30),(50,31),(54,36)],.66),([(21,24),(30,32),(38,38),(44,45),(50,46)],.82)]
MX=37
L,R=[[([(MX-x,y) for x,y in P],ph) for P,ph in Z] for Z in(R,L)]   # 身體朝右，翅膀跟著左右翻
def cr(P,ph,t):
    C=[P[0]]+P+[P[-1]];Q=[];n=len(P)-1
    for j in range(n):
        a,b_,c,d=C[j:j+4]
        for i in range(40):
            v=i/40;Q.append(tuple(.5*(2*b_[k]+(c[k]-a[k])*v+(2*a[k]-5*b_[k]+4*c[k]-d[k])*v*v+(3*b_[k]-a[k]-3*c[k]+d[k])*v**3) for k in(0,1)))
    N=len(Q)-1;out=[]
    for i,(x,y) in enumerate(Q):
        u=i/N;x2,y2=Q[min(N,i+2)];x1,y1=Q[max(0,i-2)];l=math.hypot(x2-x1,y2-y1) or 1
        w=2*math.pi*(1.5*u-t-ph);o=1.7*min(1,u*1.8)*math.sin(w);out.append((x+(y2-y1)/l*o,y-(x2-x1)/l*o,u,w,(y2-y1)/l,-(x2-x1)/l))
    return out
def lerp(a,c,u):return tuple(int(a[i]+(c[i]-a[i])*u) for i in range(3))+(255,)
def frame(t):
    o=Image.new('RGBA',(W,H));px=o.load()
    for P,ph in L[::-1]+R[::-1]:
        M={}
        for x,y,u,w,nx,ny in cr(P,ph,t):
            if ny>0:nx,ny=-nx,-ny
            tw=math.cos(w-.6);wd=(.35+.85*abs(tw))*(1 if u<.72 else (1-u)/.28*.8+.2)
            for k in range(-4,5):
                d=k*.4
                if abs(d)>wd:continue
                X,Y=round(x+nx*d)+OX,round(y+ny*d)+OY
                if 0<=X<W and 0<=Y<H:M[X,Y]=lerp((222,226,238),(128,128,158),u) if tw>0 and d>-.3 else lerp((146,148,170),(92,90,116),u) if tw>0 else lerp((96,92,120),(66,60,86),u)
        for (X,Y) in M:                                  # 深色描邊，跟身體同一種畫法
            for a,c in((0,1),):
                q=(X+a,Y+c)
                if q not in M and 0<=q[0]<W and 0<=q[1]<H:px[q]=(46,40,62,255)
        for q,c in M.items():px[q]=c
    o.alpha_composite(b,(OX,OY));return o
F=[frame(i/12) for i in range(12)]
bx=None
for f in F:
    g=f.getbbox();bx=g if not bx else(min(bx[0],g[0]),min(bx[1],g[1]),max(bx[2],g[2]),max(bx[3],g[3]))
print(bx,bx[2]-bx[0],bx[3]-bx[1])
b.save('abaddon1_q_body.png')
Me=Image.open('/home/claude/bigadventure/assets/npc/mephisto_big_body.png').convert('RGBA');Me.alpha_composite(Image.open('/home/claude/bigadventure/assets/npc/mephisto_big_eyes.png').convert('RGBA'))
Ba=Image.open('/home/claude/bigadventure/assets/npc/baal_big_body.png').convert('RGBA');Ba.alpha_composite(Image.open('/home/claude/bigadventure/assets/npc/baal_big_eyes.png').convert('RGBA'))
S=6;O=[]
for f in F:
    z=Image.new('RGBA',(Me.width+W+Ba.width+10,H+4),(211,180,128,255));g=OY+44+1
    for im,x in((Me,2),(f,Me.width+4),(Ba,Me.width+W+6)):
        z.alpha_composite(im,(x,0 if im is f else g-im.height+2))
    O.append(z.resize((z.width*S,z.height*S),0).convert('RGB'))
O[0].save('/tmp/w/p.png')
pal=O[0].quantize(128,dither=0);O=[x.quantize(palette=pal,dither=0) for x in O]
O[0].save('abaddon1_q_wing.gif',save_all=True,append_images=O[1:],duration=200,loop=0)
