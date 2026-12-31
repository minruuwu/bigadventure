from PIL import Image,ImageFilter
import math,random
s=Image.open('abaddon1_src.png').convert('RGBA');p=s.load()
# 保留原本的角；只清雜點、補破洞、袍子提亮
for q in((75,40),(75,41)):p[q]=(2,2,4,255)
for y in range(41,62):
  for x in range(30,60):
    if p[x,y][3]==0 and 36<x<46:p[x,y]=(16,14,20,255)
b0=s.copy();bp=b0.load()
for y in range(41,96):
  for x in range(1,95):
    c=bp[x,y]
    if not c[3]:continue
    l=sum(c[:3])/3
    if 14<l<62:p[x,y]=tuple(min(255,int(c[i]*1.42+(7,7,10)[i])) for i in range(3))+(255,)
    elif l<=14 and y>52 and bp[x-1,y][3] and bp[x+1,y][3] and sum(bp[x+1,y][:3])<=42 and sum(bp[x-1,y][:3])>42 and (x+y//5)%2==0:p[x,y]=(40,38,46,255)
pass
W,H=304,208;OX,OY=126,72;TT=6240;BG=(58,54,70,255);CX=46
def lerp(a,c,t):t=max(0,min(1,t));return tuple(int(a[i]+(c[i]-a[i])*t) for i in range(3))+(255,)
# 絲帶翅膀：角度、捲曲照虛無騎士，左右各六條，從背後中心散開：角度, 長度, 捲曲, 相位
WX,WY=50,42
S6=[(86,96,-1.3,.00),(68,104,-1.3,.07),(50,104,-1.25,.14),(32,98,-1.1,.21),(14,88,-.95,.28),(-5,76,-.75,.35)]
RIB=[]
# 左側六條：照綠線的路徑（身體座標）
LEFT=[([(44,40),(39,20),(31,-3),(17,-15),(-8,-17),(-36,-27)],.5),([(42,40),(33,22),(21,5),(7,-4),(-13,-3),(-54,-14)],.57),
      ([(40,40),(26,25),(-4,14),(-31,28),(-54,38),(-78,49)],.64),([(40,42),(28,34),(-3,27),(-36,34),(-56,56),(-72,61),(-108,61)],.71),
      ([(40,44),(24,37),(-7,36),(-36,48),(-52,65),(-64,81),(-106,101)],.78),([(40,50),(23,50),(7,51),(-12,68),(-40,92),(-60,113)],.85)]
def pts(r,t):
  x,y,a,L,c,ph=r;Q=[];N=int(L*3);bx,by=x,y
  for i in range(N+1):
    u=i/N;th=math.radians(a)+c*u;A=4.8*min(1,u*1.4)**1.3;w=2*math.pi*(1.35*u-t/3120-ph)
    o=A*math.sin(w)+1.7*u*math.sin(2*w+1)
    Q.append((bx-math.sin(th)*o,by-math.cos(th)*o,u,w));bx+=math.cos(th)*L/N;by-=math.sin(th)*L/N
  P=[]
  for i,(x,y,u,w) in enumerate(Q):
    x2,y2=Q[min(N,i+1)][:2];x1,y1=Q[max(0,i-1)][:2];P.append((x,y,u,math.atan2(-(y2-y1),x2-x1),w))
  return P
# 右側六條：先往右甩再折回來；第三條折回來蓋過肩膀，下面三條從身前橫過去
FOLD=[([(58,34),(66,20),(82,0),(95,-24),(88,-39),(62,-38),(42,-44)],.0,0),
      ([(58,38),(66,24),(97,3),(124,-18),(128,-29),(116,-29),(100,-15),(82,2)],.2,0),
      ([(58,40),(82,22),(111,0),(134,-15),(150,-20),(146,-8),(128,8),(106,20),(84,27),(65,33),(53,45),(38,56),(18,62),(-8,58)],.33,2),
      ([(58,41),(96,26),(132,22),(146,38),(124,55),(88,60),(50,66),(14,76),(-22,72),(-48,80)],.42,1),
      ([(58,42),(98,42),(138,50),(142,70),(110,79),(74,78),(40,85),(8,100),(-22,98)],.65,1),
      ([(58,44),(92,56),(122,72),(118,92),(88,95),(56,96),(28,110),(0,116)],.85,1)]
def lpts(P0,ph,t,am=3.4):
  C=[P0[0]]+P0+[P0[-1]];Q=[];n=len(P0)-1;K=70
  for j in range(n):
    a,b,c,d=C[j:j+4]
    for i in range(K):
      v=i/K;Q.append(tuple(.5*(2*b[k]+(c[k]-a[k])*v+(2*a[k]-5*b[k]+4*c[k]-d[k])*v*v+(3*b[k]-a[k]-3*c[k]+d[k])*v**3) for k in(0,1)))
  N=len(Q)-1;R=[];fold=max(range(N+1),key=lambda i:Q[i][0])
  for i,(x,y) in enumerate(Q):
    u=i/N;x2,y2=Q[min(N,i+2)];x1,y1=Q[max(0,i-2)];l=math.hypot(x2-x1,y2-y1) or 1
    A=am*min(1,u*2)**1.2;w=2*math.pi*(n*.24*u-t/3120-ph);o=A*math.sin(w)+1.2*u*math.sin(2*w+1)
    R.append((x+(y2-y1)/l*o,y-(x2-x1)/l*o,u,w))
  P=[]
  for i,(x,y,u,w) in enumerate(R):
    x2,y2=R[min(N,i+1)][:2];x1,y1=R[max(0,i-1)][:2];P.append((x,y,u,math.atan2(-(y2-y1),x2-x1),w))
  return P,fold
def wing(o,t,f,front=False):
  px=o.load();J=[] if front else [lpts(a,b,t)[0] for a,b in LEFT[::-1]]
  for P0,ph,fr_ in FOLD[::-1] if not front else FOLD:
    P,k=lpts(P0,ph,t)
    J.append(P[k:] if front and fr_ else [] if front else P[:k+1] if fr_ else P)
  for PP in J:
    for x,y,u,th,w in PP:
      tw=math.cos(w-.6);wd=(.7+1.45*abs(tw))*(1 if u<.84 else (1-u)/.16*.8+.2)
      nx,ny=-math.sin(th),-math.cos(th)
      if ny>0:nx,ny=-nx,-ny
      n=int(wd*2)+1
      for k in range(-n,n+1):
        d=k/2
        if abs(d)>wd:continue
        X=int(round(x+nx*d))+OX;Y=int(round(y+ny*d))+OY+f
        if not(0<=X<W and 0<=Y<H):continue
        if u>.8 and random.Random(((X-OX)//2)*92821+((Y-OY-f)//2)*31).random()<(u-.8)/.2*.95:continue
        px[X,Y]=(lerp((222,226,238),(122,122,150),u**.8) if d>-.3 else lerp((146,148,170),(88,86,112),u)) if tw>0 else lerp((92,88,116),(60,55,80),u)
HX,HY,HR=51,14,31                                        # 日蝕環：黑日＋紫白日冕
def halo(t,f):
  o=Image.new('RGBA',(W,H));m=Image.new('RGBA',(W,H));px=m.load();g=Image.new('L',(W,H));gp=g.load()
  cx,cy=HX+OX,HY+OY+f;pu=.5+.5*math.sin(2*math.pi*t/3120);a0=2*math.pi*t/TT
  for y in range(cy-HR-14,cy+HR+15):
    for x in range(cx-HR-14,cx+HR+15):
      if not(0<=x<W and 0<=y<H):continue
      dx,dy=x-cx,y-cy;d=math.hypot(dx,dy);an=math.atan2(dy,dx)
      ray=1.2*math.sin(an*9+a0*2)+.9*math.sin(an*14-a0*3)          # 日冕長短不一，緩慢流動
      df=abs((an-a0+math.pi)%(2*math.pi)-math.pi)                  # 沿著環走的亮點
      hot=max(0,1-df/.75)
      if d<HR-1.2:px[x,y]=(5,3,10,238)
      elif d<HR+.6+.9*hot:px[x,y]=lerp((186,138,246),(255,250,255),.35+.65*hot);gp[x,y]=255
      elif d<HR+2.6+max(0,ray)*.9+1.6*hot:px[x,y]=lerp((104,52,184),(196,140,255),hot)[:3]+(235,);gp[x,y]=150
  for r,k,mx in((9,.95+.3*pu,120),(3,1.0+.2*pu,150)):
    o.alpha_composite(Image.merge('RGBA',[Image.new('L',(W,H),c) for c in(118,54,214)]+[g.filter(ImageFilter.GaussianBlur(r)).point(lambda v:int(min(mx,v*k*1.6)))]))
  o.alpha_composite(m);return o
def mist(o,t,f):                                          # 袍底的黑影，往下散掉
  m=Image.new('RGBA',(W,H));px=m.load()
  for y in range(54,126):
    v=(y-60)/64;sw=3.4*max(0,v)*math.sin(2*math.pi*t/3120-v*4.2)+40*max(0,v)**1.15      # 順著破布往右下飄
    half=27+2*math.sin(v*5+2*math.pi*t/3120)-13*max(0,v-.4)
    for x in range(2,150):
      n=math.sin((x-y*.7)*.36-2*math.pi*t/3120+y*.16)+.8*math.sin(x*.17-2*math.pi*t/1560+y*.38)
      e=1-abs(x-51-sw)/half
      a=min(1,max(0,e*2.2))*min(1,max(0,(y-54)/12))*(1 if v<.4 else max(0,1-(v-.4)/.6)**1.1)+n*.08*(e>0)*(v>.25)
      a=round(max(0,min(1,a))*7)/7
      if a>0 and y+OY+f<H:px[x+OX,y+OY+f]=(6,5,11,int(a*240))
  o.alpha_composite(m)
def body(t):
  o=Image.new('RGBA',(110,106));px=o.load();S=lambda P,ph:math.sin(2*math.pi*(t/P+ph));q=s.load()
  for Y in range(106):
    for X in range(110):
      x,y=X-6,Y-4;dx=dy=0
      if y>62:dx=2.6*((y-62)/32)**1.2*math.sin(2*math.pi*t/3120-(y-62)*.15)
      if x>70 and y>46:dy=2.2*((x-70)/22)*math.sin(2*math.pi*t/3120-x*.16)        # 右後方破布飄
      if x<26 and 36<y<62:dy+=1.4*((26-x)/20)*S(3120,.15)                          # 左手輕晃
      u,v=int(round(x-dx)),int(round(y-dy))
      if 0<=u<96 and 0<=v<96 and q[u,v][3]:px[X,Y]=q[u,v]
  return o
BX,BY,BR=11,35,4.6                                       # 左手上方的白球（身體座標）
def orb(t,f):
  F={};S=lambda P,ph=0:math.sin(2*math.pi*(t/P+ph));cx=BX;cy=BY+1.1*S(3120,.15)+.7*S(1560)
  def dab(x,y,w,g):
    R=int(w)+1
    for X in range(int(x)-R-1,int(x)+R+2):
      for Y in range(int(y)-R-1,int(y)+R+2):
        d=math.hypot(X-x,Y-y)
        if d<=w+.3:
          k=(1-d/(w+.31))*g
          if k>F.get((X,Y),-1):F[X,Y]=k
  TG=[(-150,(-9,-6),(-7,-17),3.0,.0),(-115,(-4,-11),(-1,-23),3.6,.33),(-78,(2,-10),(3,-17),3.0,.62),(-28,(7,-3),(8,-10),2.2,.15),(170,(-10,1),(-13,-7),2.2,.5)]
  for an,(ax,ay),(tx,ty),wd,ph in TG:                    # 往上竄的火舌
    a=math.radians(an);x0,y0=cx+BR*.8*math.cos(a),cy+BR*.8*math.sin(a);fl=1+.14*S(1040,ph)+.09*S(780,ph*3)
    x1,y1=cx+ax,cy+ay;x2,y2=cx+tx*fl,cy+ty*fl
    for i in range(61):
      u=i/60;v=1-u;x=v*v*x0+2*v*u*x1+u*u*x2;y=v*v*y0+2*v*u*y1+u*u*y2
      x+=2.2*u**1.3*math.sin(2*math.pi*(1.2*u-t/1040-ph));dab(x,y,wd*(1-u)**.6*(.8+.4*math.sin(math.pi*min(1,u*1.7))),1-.45*u)
  for i in range(72):                                    # 貼著球的一圈火
    a=2*math.pi*i/72;dab(cx+(BR+.6)*math.cos(a),cy+(BR+.6)*math.sin(a),1.7+.6*math.sin(a*3-2*math.pi*t/1040),.8)
  col=lambda k:(70,26,140) if k<.24 else (104,42,190) if k<.46 else (142,72,232) if k<.7 else (190,130,255)
  m=Image.new('RGBA',(W,H));px=m.load()
  def put(x,y,c):
    X,Y=x+OX,y+OY+f
    if 0<=X<W and 0<=Y<H:px[X,Y]=c+(255,)
  for (x,y),k in F.items():put(x,y,col(k))
  for y in range(int(cy)-7,int(cy)+8):                   # 白球
    for x in range(BX-7,BX+8):
      d=math.hypot(x-cx,y-cy)
      if d<=BR:
        l=((x-cx)+(y-cy))/BR;put(x,y,(255,255,255) if l<.15 else (232,226,246) if l<.8 else (188,172,222))
  for q in range(3):                                     # 三縷斜斜繞球的紫黑火絲，轉到後面就看不到
    for i in range(40):
      a=2*math.pi*(-t/1560+q/3)-i*.05;z=math.sin(a)
      if z<.05:continue
      h=(BR+1.2)*math.cos(a);g_=1.8*z;tl=math.radians((-52,18,64)[q])
      x=cx+h*math.cos(tl)-g_*math.sin(tl);y=cy+h*math.sin(tl)+g_*math.cos(tl)
      put(int(round(x)),int(round(y)),(58,20,112) if i<14 else (92,36,170) if i<28 else (160,96,236))
  for j in range(5):                                     # 小火星
    r=random.Random(j*17+2);P=r.choice((1040,1560));u=(t/P+r.random())%1
    if u<.85:put(int(cx+r.uniform(-9,9)+3*u),int(cy-6-u*20),(150,80,236) if u<.5 else (70,26,134))
  g=m.getchannel('A');o=Image.new('RGBA',(W,H))
  for r,k,mx in((6,.7+.12*S(1040),105),(2,.7,110)):
    o.alpha_composite(Image.merge('RGBA',[Image.new('L',(W,H),c) for c in(112,46,206)]+[g.filter(ImageFilter.GaussianBlur(r)).point(lambda v:int(min(mx,v*k)))]))
  o.alpha_composite(m);return o
def fr(t):
  o=Image.new('RGBA',(W,H),BG);f=round(2.4*math.sin(2*math.pi*t/3120))
  o.alpha_composite(halo(t,f))
  wl=Image.new('RGBA',(W,H));wing(wl,t,f);al=wl.getchannel('A')
  for r,k in((4,1.0),(1.6,.55)):
    o.alpha_composite(Image.merge('RGBA',[Image.new('L',(W,H),c) for c in(6,5,11)]+[al.filter(ImageFilter.GaussianBlur(r)).point(lambda v:int(min(150,v*k)))]))
  o.alpha_composite(wl);mist(o,t,f)
  b=Image.new('RGBA',(W,H));b.alpha_composite(body(t),(OX-6,OY-4+f))
  o.alpha_composite(Image.merge('RGBA',[Image.new('L',(W,H),c) for c in(6,5,11)]+[b.getchannel('A').filter(ImageFilter.GaussianBlur(2.6)).point(lambda v:int(min(190,v*1.1)))]))
  o.alpha_composite(b)
  wf=Image.new('RGBA',(W,H));wing(wf,t,f,True);al=wf.getchannel('A')
  for r,k in((3,1.0),(1.2,.7)):
    o.alpha_composite(Image.merge('RGBA',[Image.new('L',(W,H),c) for c in(6,5,11)]+[al.filter(ImageFilter.GaussianBlur(r)).point(lambda v:int(min(170,v*k)))]))
  o.alpha_composite(wf);o.alpha_composite(orb(t,f));return o.convert('RGB')
if __name__=='__main__':
  F=[fr(t).resize((W*4,H*4),0) for t in range(0,TT,130)]
  P=F[0].quantize(200);G=[q.quantize(palette=P,dither=0) for q in F]
  G[0].save('亞巴頓一階段_動態預覽.gif',save_all=True,append_images=G[1:],duration=130,loop=0)
  z=Image.new('RGB',(W*8,H*4));z.paste(F[2],(0,0));z.paste(F[16],(W*4,0));z.save('ztg.png')
  c=Image.new('RGB',(1500,700))
  for i,k in enumerate((2,8,14)):c.paste(F[k].crop((250,240,500,590)).resize((500,700),0),(i*500,0))
  c.save('zt2g.png')
