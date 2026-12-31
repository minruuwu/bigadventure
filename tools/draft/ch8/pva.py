from PIL import Image,ImageFilter,ImageChops
import math,random,sys
s=Image.open('abaddon_leg14.png').convert('RGBA')
for q in((67,13),(34,29),(34,30),(57,97),(68,97),(62,101)):s.putpixel(q,(0,0,0,255))   # 補內部破洞
print([s.getpixel((x,y)) for y in(30,31) for x in(60,61,73,74)])
E0=s.getpixel((60,30))
for x in(60,61,73,74):
  for y in(30,31):s.putpixel((x,y),(1,1,3,255))                                                   # 兩眼都補滿 2x2
A_,B_,C_,D_=(27,20,35,255),(20,17,28,255),(19,12,27,255),(11,5,21,255)
for y,row in {29:'CAAAAC',30:'CAAAAC',31:'CAAAAAC',32:'CAAAAAC',33:'CAAAAAAB',34:'BAAAAAAC',35:'BAAAAABC',36:'BBAABBBC',37:'BBBBBBCC',38:'BBBBCCCC'}.items():
  for i,c in enumerate(row):s.putpixel((64+i,y),dict(A=A_,B=B_,C=C_)[c])
for x in(61,62,72,73):                                   # 兩眼各往中間 1 格
  for y in(30,31):s.putpixel((x,y),E0)
pass
from pva_teeth import put
s=put(s,sys.argv[1] if len(sys.argv)>1 else 'A')
HAIR=((4,2,8,255),(11,5,21,255),(19,12,27,255))
for y in range(0,23):                                    # 移掉原本頭頂兩根小角，補回鬃毛
  for x in list(range(47,60))+list(range(72,84)):
    c=s.getpixel((x,y))
    if not c[3]:continue
    if (x<=55 and y<=14) or (x>=74 and y<=13):s.putpixel((x,y),(0,0,0,0))
    elif max(c[:3])>34:s.putpixel((x,y),HAIR[(x*3+y*2)%7%3])
HP=[(7.5,23),(15,13),(19.5,2),(18.5,-10),(13.5,-21),(10.5,-34)]     # 離中線, y（由根到尖）
HN=(150,72);HO=(-12,-44);HC=67.5
def bighorns():
  o=Image.new('RGBA',HN);Z={};C=[HP[0]]+HP+[HP[-1]];Q=[]
  for j in range(len(HP)-1):
    a,b,c,d=C[j:j+4]
    for i in range(60):
      v=i/60;Q.append([.5*(2*b[k]+(c[k]-a[k])*v+(2*a[k]-5*b[k]+4*c[k]-d[k])*v*v+(3*b[k]-a[k]-3*c[k]+d[k])*v**3) for k in(0,1)])
  L=[0]
  for i in range(1,len(Q)):L.append(L[-1]+math.hypot(Q[i][0]-Q[i-1][0],Q[i][1]-Q[i-1][1]))
  T=L[-1];ramp=[(14,10,18),(30,25,34),(52,48,54),(80,77,76),(108,106,98),(134,131,118)]
  Q0=Q
  for sg in(-1,1):
    Q=[[x+3,y] if sg<0 else [x,23+(y-23)*.965] for x,y in Q0]        # 翻面後：右角往右 3 格、左角矮 2 格
    for Y in range(-40,28):
      for X in range(30,106):
        b=min(range(0,len(Q)),key=lambda i:(HC+sg*Q[i][0]-X)**2+(Q[i][1]-Y)**2)
        qx,qy=HC+sg*Q[b][0],Q[b][1];d=math.hypot(X-qx,Y-qy);u=L[b]/T
        w=(5.4 if sg<0 else 4.0)*(1-u)**.62+.35      # 翻面後左邊（較遠側）的角細一點
        if d>w+.95 or(b==0 and Y>23) or(b==len(Q)-1 and d>1):continue
        i0,i1=max(0,b-2),min(len(Q)-1,b+2);tx,ty=sg*(Q[i1][0]-Q[i0][0]),Q[i1][1]-Q[i0][1];l=math.hypot(tx,ty) or 1
        side=((X-qx)*-ty+(Y-qy)*tx)/l*1                   # 帶正負的橫向距離
        nx=(X-qx)/(w or 1);sp=3.6-1.2*u;m=(L[b]+.12*side*side/max(1,w)*2)%sp
        if d>w-.05:c=(5,3,9)
        else:
          fire=math.exp(-((Y+6)/17)**2);v=2.5-(1.7+1.1*fire)*nx*sg+.5*fire      # 火在中間：內側亮、外側暗
          v=v*(1 if m>=1.05 else .3)+(.7 if 1.05<=m<2 else 0)-(1-min(1,u/.12))*2.2
          c=ramp[max(0,min(5,int(round(v))))]
          if nx*sg<-.45 and fire>.3:                       # 內緣映上紫色火光
            q=.42*fire;c=tuple(int(c[i]*(1-q)+(196,132,255)[i]*q) for i in range(3))
        o.putpixel((X-HO[0],Y-HO[1]),c+(255,))
  return o
HORN=bighorns()
lo=Image.new('RGBA',s.size);up=s.copy()
for y in range(83,s.height):
  for x in range(s.width):
    if y>=107 or 35<=x<=90:lo.putpixel((x,y),s.getpixel((x,y)));up.putpixel((x,y),(0,0,0,0))
W,H=348,208;OX,OY=114,70;CX=64;TT=6240;BG=(58,54,70,255)
def lerp(a,c,t):t=max(0,min(1,t));return tuple(int(a[i]+(c[i]-a[i])*t) for i in range(3))+(255,)
# 翅膀中心＝胸口白面具 (68,58)；角度、捲曲照虛無騎士：角度, 長度, 捲曲, 相位, 
MX,MY=58,58   # 整個往左 10 格
S=[(86,134,-1.2,.00),(68,146,-1.2,.07),(50,146,-1.15,.14),(32,138,-1.0,.21),(14,122,-.9,.28),(-5,104,-.7,.35)]
RIB=[]
for a_,L_,c_,p_ in S:RIB+=[(MX+10,MY,a_,L_,c_,p_),(MX-10,MY,180-a_,L_,-c_,p_+.5)]
def pts(r,t):
  x,y,a,L,c,ph=r;Q=[];N=int(L*3);bx,by=x,y
  for i in range(N+1):
    u=i/N;th=math.radians(a)+c*u;A=6.6*min(1,u*1.4)**1.3;w=2*math.pi*(1.35*u-t/3120-ph)
    o=A*math.sin(w)+2*u*math.sin(2*w+1)
    Q.append((bx-math.sin(th)*o,by-math.cos(th)*o,u,w));bx+=math.cos(th)*L/N;by-=math.sin(th)*L/N
  P=[]
  for i,(x,y,u,w) in enumerate(Q):
    x2,y2=Q[min(N,i+1)][:2];x1,y1=Q[max(0,i-1)][:2];P.append((x,y,u,math.atan2(-(y2-y1),x2-x1),w))
  return P
# 紫色光環：中心x,y, 橫半徑, 縱半徑, 傾角, 轉向, 亮段[(起,長)]（比例）
RING=[(66,66,74,19,-17,1,((0,.26),(.31,.10),(.46,.30),(.81,.13))),(66,70,60,14,15,-1,((0,.18),(.25,.24),(.55,.08),(.68,.25)))]
def ring(t,front):
  m=Image.new('RGBA',(W,H));px=m.load()
  for cx,cy,rx,ry,ti,sg,seg in RING:
    ct,st=math.cos(math.radians(ti)),math.sin(math.radians(ti))
    for i in range(900):
      a=i/900;an=2*math.pi*a
      if (math.sin(an)>=0)!=front:continue
      q=(a-sg*t/TT)%1;hit=[(q-p)/l for p,l in seg if p<=q<p+l]
      if not hit:continue
      v=hit[0];e=min(1,min(v,1-v)*7)
      ex,ey=rx*math.cos(an),ry*math.sin(an);dep=(math.sin(an)+1)/2
      X=cx+ex*ct-ey*st+OX;Y=cy+ex*st+ey*ct+OY
      h=1.7+1.5*dep;h*=.45+.55*e                       # 靠近的一側寬、尾端收尖
      rq=int(q*180);rune=(rq*7+rq//3)%11<3
      for k in range(-3,4):
        if abs(k)>h:continue
        c=(238,216,255) if abs(k)<.6 else (176,104,240) if abs(k)<h-.8 else (112,56,184)
        if front and abs(k)<1.1 and rune:c=(92,40,160)   # 光帶上的咒文刻痕
        if not front:c=tuple(int(z*.8) for z in c)
        xx,yy=int(round(X)),int(round(Y+k))
        if 0<=xx<W and 0<=yy<H:px[xx,yy]=c+(255,)
  g=Image.new('RGBA',(W,H),(140,64,230,0));al=m.getchannel('A').filter(ImageFilter.GaussianBlur(2.6)).point(lambda v:int(min(130,v*(.95 if front else .85))))
  g.putalpha(al);g.alpha_composite(m);return g
# 下方長絲帶（左右各三條）：從腰後垂下，再往外拖開；(路徑點, 相位)
LONG=[([(42,70),(8,80),(-6,97),(-2,112),(-34,121)],.10),([(42,74),(4,90),(-14,106),(-40,108),(-62,122)],.42),([(44,78),(14,96),(18,113),(2,124),(-14,131)],.70),
      ([(84,70),(108,84),(112,102),(136,112),(172,124)],.55),([(82,74),(100,92),(104,110),(124,120),(146,130)],.20),([(74,78),(86,96),(90,112),(104,124),(118,132)],.85)]
# 特別長的絲帶（左右各兩條，照紅線）：路徑為翻面後 300x200 畫布座標，換算回身體座標
G=lambda P:[(209-x,y-62) for x,y in P]
XL=[(G([(132,104),(109,85),(88,61),(61,49),(38,53),(14,36),(-16,28)]),.05),(G([(132,116),(97,109),(81,101),(57,98),(32,113),(8,113),(-14,124)]),.38),
    (G([(160,104),(186,87),(213,55),(250,49),(280,36),(314,24)]),.55),(G([(160,114),(204,103),(240,97),(258,109),(282,113),(300,132),(318,136)]),.22)]
def lpts(P0,ph,t,am=3.8):
  C=[P0[0]]+P0+[P0[-1]];Q=[];n=len(P0)-1;K=90
  for j in range(n):
    a,b,c,d=C[j:j+4]
    for i in range(K):
      v=i/K;Q.append(tuple(.5*(2*b[k]+(c[k]-a[k])*v+(2*a[k]-5*b[k]+4*c[k]-d[k])*v*v+(3*b[k]-a[k]-3*c[k]+d[k])*v**3) for k in(0,1)))
  N=len(Q)-1;R=[]
  for i,(x,y) in enumerate(Q):
    u=i/N;x2,y2=Q[min(N,i+2)];x1,y1=Q[max(0,i-2)];l=math.hypot(x2-x1,y2-y1) or 1
    A=am*min(1,u*1.5)**1.2;w=2*math.pi*((1.6 if am<4 else 1.9)*u-t/3120-ph);o=A*math.sin(w)+1.4*u*math.sin(2*w+1)
    R.append((x+(y2-y1)/l*o,y-(x2-x1)/l*o,u,w))
  P=[]
  for i,(x,y,u,w) in enumerate(R):
    x2,y2=R[min(N,i+1)][:2];x1,y1=R[max(0,i-1)][:2];P.append((x,y,u,math.atan2(-(y2-y1),x2-x1),w))
  return P
def wing(o,t,f):
  px=o.load()
  for PP,kw in [(lpts(a,b,t),1) for a,b in LONG]+[(pts(r,t),1) for r in RIB[::-1]]+[(lpts(a,b,t,5),1.3) for a,b in XL]:
    for x,y,u,th,w in PP:
      tw=math.cos(w-.6);wd=kw*(.9+1.9*abs(tw))*(1 if u<.84 else (1-u)/.16*.8+.2)
      nx,ny=-math.sin(th),-math.cos(th)
      if ny>0:nx,ny=-nx,-ny
      n=int(wd*2)+1
      for k in range(-n,n+1):
        d=k/2
        if abs(d)>wd:continue
        X=int(round(x+nx*d))+OX;Y=int(round(y+ny*d))+OY+f
        if not(0<=X<W and 0<=Y<H):continue
        if u>.8 and random.Random(((X-OX)//2)*92821+((Y-OY-f)//2)*31).random()<(u-.8)/.2*.95:continue
        px[X,Y]=(lerp((222,226,238),(122,122,150),u**.8) if d>-.3 else lerp((146,148,170),(88,86,112),u)) if tw>0 else lerp((98,94,124),(66,60,88),u)
def glow(o,al,ks):
  for r,k,mx in ks:
    g=al.filter(ImageFilter.GaussianBlur(r)).point(lambda v:int(min(mx,v*k)))
    o.alpha_composite(Image.merge('RGBA',[Image.new('L',al.size,c) for c in(6,5,11)]+[g]))
# 紫焰王冠：中心 (142,84)＝額頭上方；火舌沿著額前的弧形底部一道道竄起，高低不對稱、往右後方甩
SX,SY=W-1-OX-209,OY-62
KX,KY,KRX,KRY=142,79,19,6
TG=[(-1.0,(113,64),(116,40),6,0.0),(-.72,(121,56),(127,22),7.5,.31),(-.38,(133,50),(143,8),8.6,.62),(-.02,(144,54),(158,24),7.6,.17),(.34,(154,60),(173,37),6.6,.48),(.7,(163,68),(184,53),5.4,.8),(1.0,(171,74),(183,68),4,.1)]
KS=.47                                                   # 王冠縮放（以額頭上方 (142,84) 為中心）
CXY=(142,71)
_z=lambda p:(CXY[0]+(p[0]-142)*KS*.95,CXY[1]+(p[1]-84)*KS)
KY=CXY[1]-5*KS;KRX*=KS*1.2;KRY*=KS;TG=[(c,_z(a),_z(b),w*(KS*.85+.1),p) for c,a,b,w,p in TG]
def crown(t,f):
  F={}
  def dab(x,y,w,g):
    R=int(w)+1
    for X in range(int(x)-R,int(x)+R+2):
      for Y in range(int(y)-R,int(y)+R+2):
        d=math.hypot(X-x,Y-y)
        if d<=w+.3:
          k=(1-d/(w+.31))*g
          if k>F.get((X,Y),-1):F[X,Y]=k
  for i in range(121):                                   # 底部火環（額前半圈）
    c=-1+2*i/120;x=KX+KRX*c+SX;y=KY+KRY*math.sqrt(1-c*c)+SY
    dab(x,y+.5*math.sin(i*.35+2*math.pi*t/780),1.5+.3*math.sin(i*.21-2*math.pi*t/1040),.92)
  for c,(cx,cy),(tx,ty),wd,ph in TG:
    x0,y0=KX+KRX*c,KY+KRY*math.sqrt(1-c*c)
    fl=1+.1*math.sin(2*math.pi*(t/1040+ph))+.07*math.sin(2*math.pi*(t/780+ph*3))
    tx=x0+(tx-x0)*fl;ty=y0+(ty-y0)*fl;N=120
    for i in range(N+1):
      u=i/N;v=1-u;x=v*v*x0+2*v*u*cx+u*u*tx;y=v*v*y0+2*v*u*cy+u*u*ty
      dx=2*v*(cx-x0)+2*u*(tx-cx);dy=2*v*(cy-y0)+2*u*(ty-cy);l=math.hypot(dx,dy) or 1
      o=1.8*u**1.4*math.sin(2*math.pi*(1.15*u-t/1040-ph))+1.4*u*math.sin(2*math.pi*(2.6*u-t/780-ph*2))
      w=wd*(.62+.5*math.sin(math.pi*min(1,u*1.6)))*(1-u)**.6
      dab(x-dy/l*o+SX,y+dx/l*o+SY,w,min(1,w/1.9)*(1-.4*u))
  m=Image.new('RGBA',(W,H));px=m.load()
  for (X,Y),k in F.items():
    if not(0<=X<W and 0<=Y+f<H):continue
    k+=.05*math.sin(X*.9+Y*.5+2*math.pi*t/780)
    px[X,Y+f]=((92,34,170) if k<.18 else (138,62,226) if k<.42 else (186,118,250) if k<.68 else (226,190,255) if k<.88 else (252,244,255))+(255,)
  for j in range(9):                                     # 飛散的火星
    q=random.Random(j*31+5);P=q.choice((1560,2080));u=(t/P+q.random())%1
    x=SX+q.uniform(133,152)+u*q.uniform(2,12);y=SY+q.uniform(32,50)-u*22;n=2 if u<.4 else 1
    if u<.85:
      for a in range(n):
        for d in range(n):
          if 0<=int(y)+d+f<H and 0<=int(x)+a<W:px[int(x)+a,int(y)+d+f]=((214,160,255) if u<.45 else (138,62,226))+(255,)
  al=m.getchannel('A');o=Image.new('RGBA',(W,H));pu=.5+.5*math.sin(2*math.pi*t/1040)
  for r,k,mx in((7,.5+.12*pu,70),(2.2,.7+.2*pu,110)):
    o.alpha_composite(Image.merge('RGBA',[Image.new('L',(W,H),c) for c in(124,50,226)]+[al.filter(ImageFilter.GaussianBlur(r)).point(lambda v:int(min(mx,v*k)))]))
  o.alpha_composite(m)
  lit=al.filter(ImageFilter.GaussianBlur(7)).point(lambda v:int(v*(.2+.08*pu)))          # 火光映在頭和角上
  return o.transpose(Image.FLIP_LEFT_RIGHT),lit.transpose(Image.FLIP_LEFT_RIGHT)
HX,HY,HR=59,21,60                                       # 日蝕（未翻面的身體座標）：比一階段大一圈，日冕更狂
def halo(t,f):
  o=Image.new('RGBA',(W,H));m=Image.new('RGBA',(W,H));px=m.load();g=Image.new('L',(W,H));gp=g.load()
  cx,cy=HX+OX,HY+OY+f;pu=.5+.5*math.sin(2*math.pi*t/2080);a0=-2*math.pi*t/TT
  for y in range(cy-HR-16,cy+HR+17):
    for x in range(cx-HR-16,cx+HR+17):
      if not(0<=x<W and 0<=y<H):continue
      dx,dy=x-cx,y-cy;d=math.hypot(dx,dy);an=math.atan2(dy,dx)
      ray=1.5*math.sin(an*11+a0*3)+1.3*math.sin(an*17-a0*4)+1.2*math.sin(an*5+a0*6)
      hot=max(0,1-abs((an-a0+math.pi)%(2*math.pi)-math.pi)/.8)
      if d<HR-1.4:px[x,y]=(5,3,10,242)
      elif d<HR+.8+1.2*hot:px[x,y]=lerp((186,138,246),(255,250,255),.3+.7*hot);gp[x,y]=255
      elif d<HR+2.8+max(0,ray)*1.5+2*hot:px[x,y]=lerp((104,52,184),(196,140,255),hot)[:3]+(235,);gp[x,y]=150
  for r,k,mx in((11,.95+.3*pu,125),(3.5,1.0+.2*pu,150)):
    o.alpha_composite(Image.merge('RGBA',[Image.new('L',(W,H),c) for c in(118,54,214)]+[g.filter(ImageFilter.GaussianBlur(r)).point(lambda v:int(min(mx,v*k*1.6)))]))
  o.alpha_composite(m);return o
def fr(t):
  o=Image.new('RGBA',(W,H),BG);f=1 if (t//1560)%2 else 0
  o.alpha_composite(halo(t,f))
  wl=Image.new('RGBA',(W,H));wing(wl,t,f);glow(o,wl.getchannel('A'),((4,1,150),(1.6,.55,150)));o.alpha_composite(wl)
  b=Image.new('RGBA',(W,H));b.alpha_composite(lo,(OX,OY));b.alpha_composite(up,(OX,OY+f));b.alpha_composite(HORN,(OX+HO[0],OY+f+HO[1]))
  glow(o,b.getchannel('A'),((3,1.1,200),))      # 身體後方壓暗，角和翅膀才分得開
  o.alpha_composite(ring(t,False));cr,lit=crown(t,f);o.alpha_composite(b)
  lm=ImageChops.multiply(lit,b.getchannel('A'));o.alpha_composite(Image.merge('RGBA',[Image.new('L',(W,H),c) for c in(170,96,255)]+[lm]));o.alpha_composite(ring(t,True));o.alpha_composite(cr)
  for x in(61,62,72,73):
    for y in(30,31):o.putpixel((x+OX,y+OY+f),(255,255,255,255))      # 眼睛永遠最亮
  return o.transpose(Image.FLIP_LEFT_RIGHT).convert('RGB')   # 整隻面朝左
if __name__=='__main__':
  F=[fr(t).resize((W*3,H*3),0) for t in range(0,TT,130)]
  p=F[0].quantize(200);G=[q.quantize(palette=p,dither=0) for q in F]
  G[0].save('亞巴頓真身_動態預覽.gif',save_all=True,append_images=G[1:],duration=130,loop=0)
  z=Image.new('RGB',(W*6,H*3));z.paste(F[2],(0,0));z.paste(F[14],(W*3,0));z.save('z.png');F[2].crop((345,0,645,390)).resize((1200,1560),0).save('z2.png')
