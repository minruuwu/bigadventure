from PIL import Image,ImageFilter
import math,random
s=Image.open('/mnt/user-data/uploads/16d7b512-image.png').convert('RGBA')
W,H=136,112;OX,OY=34,22;BG=(58,54,70,255);TT=6240
def lerp(a,c,t):return tuple(int(a[i]+(c[i]-a[i])*max(0,min(1,t))) for i in range(3))+(255,)
# 絲帶：先往外上揚，最後往下垂（根x,根y,起始角度,長度,彎曲,相位,垂落）
# 每條：根部、最高點、落下的 x、落到的 y、相位（由外到內）
R=[(42,21,-7,83,58,.00),(43,23,1,75,66,.07),(45,26,9,67,68,.14),(46,29,17,60,64,.21),(47,33,25,54,56,.28)]
LSH,LSC=4,.76
RIB=[]
for x,y,ap,xe,ye,ph in R:
  RIB.append((x,y,ap,xe,ye,ph));xl=70-x+LSH;RIB.append((xl,y+1,ap+2,xl-(xe-x-3)*LSC,ye-2,ph+.5))   # 左翼：往右移、橫向壓縮（側身透視）
def pts(r,t):
  x0,y0,ap,xe,ye,ph=r;N=int((abs(xe-x0)+(y0-ap)+(ye-ap))*2.6);Q=[]
  B=[(x0,y0),(x0+(xe-x0)*.30,ap-3),(xe+(xe-x0)*.06,ap-3),(xe,ye)]
  for i in range(N+1):
    u=i/N;v=1-u;K=(v**3,3*v*v*u,3*v*u*u,u**3);D=(3*v*v,6*v*u,3*u*u)
    bx=sum(k*p[0] for k,p in zip(K,B));by=sum(k*p[1] for k,p in zip(K,B))
    tx=sum(d*(B[j+1][0]-B[j][0]) for j,d in enumerate(D));ty=sum(d*(B[j+1][1]-B[j][1]) for j,d in enumerate(D));l=math.hypot(tx,ty) or 1
    A=2.7*min(1,u*1.3)**1.2;w=2*math.pi*(1.5*u-t/3120-ph);o=A*math.sin(w)+.8*u*math.sin(2*w+1)
    Q.append((bx+ty/l*o,by-tx/l*o,u,w))
  P=[]
  for i,(x,y,u,w) in enumerate(Q):
    x2,y2=Q[min(N,i+1)][:2];x1,y1=Q[max(0,i-1)][:2];P.append((x,y,u,math.atan2(-(y2-y1),x2-x1),w))
  return P
def wing(o,t,f):
  px=o.load()
  for r in RIB[::-1]:
    for x,y,u,th,w in pts(r,t):
      tw=math.cos(w-.6);wd=(.35+.72*abs(tw))*(1 if u<.86 else (1-u)/.14*.8+.2)
      nx,ny=-math.sin(th),-math.cos(th)
      if ny>0:nx,ny=-nx,-ny
      n=int(wd*2)+1
      for k in range(-n,n+1):
        d=k/2
        if abs(d)>wd:continue
        X=int(round(x+nx*d))+OX;Y=int(round(y+ny*d))+OY+f
        if not(0<=X<W and 0<=Y<H):continue
        if u>.84 and random.Random(((X-OX)//2)*92821+((Y-OY-f)//2)*31).random()<(u-.84)/.16*.95:continue
        px[X,Y]=(lerp((226,234,240),(128,138,154),u**.8) if d>.1 else lerp((150,160,174),(92,100,116),u)) if tw>0 else lerp((78,86,102),(50,55,68),u)
def mist(o,t,f):                     # 長袍底下的黑影，一路往下散掉
  m=Image.new('RGBA',(W,H));px=m.load()
  for y in range(36,86):
    v=(y-40)/44
    sw=2.4*max(0,v)*math.sin(2*math.pi*t/3120-v*4.5)
    half=11.5+1.2*math.sin(v*5+2*math.pi*t/3120)-5.5*max(0,v-.45)
    for x in range(12,62):
      n=math.sin(x*.52+2*math.pi*t/3120+y*.33)+.8*math.sin(x*.24-2*math.pi*t/1560+y*.55)
      e=1-abs(x-36.5-sw)/half
      a=min(1,max(0,e*2.6))*(1 if v<.42 else max(0,1-(v-.42)/.58)**1.1)+n*.07*(e>0)*(v>.3)
      a=round(max(0,min(1,a))*7)/7
      if a>0 and y+OY+f<H:px[x+OX,y+OY+f]=(6,6,10,int(a*245))
  o.alpha_composite(m)
def body(t):
  o=Image.new('RGBA',(80,72));px=o.load();S=lambda p,ph:math.sin(2*math.pi*(t/p+ph))
  for y in range(64):
    for x in range(64):
      c=s.getpixel((x,y))
      if not c[3]:continue
      dx=dy=0
      if y>=44:dx=round(1.7*((y-43)/16)*math.sin(2*math.pi*t/3120-(y-44)*.24))
      if x<=20:dy=round(1.5*((21-x)/17)*S(3120,.15))
      if x>=50 and y<=22:dx=round(1.5*((23-y)/17)*S(3120,.6))
      px[x+dx+8,y+dy+4]=c
  return o
def fr(t):
  o=Image.new('RGBA',(W,H),BG);f=round(2*math.sin(2*math.pi*t/3120))
  wl=Image.new('RGBA',(W,H));wing(wl,t,f);al=wl.getchannel('A')
  for r,k in((3.2,1.0),(1.4,.55)):
    g=al.filter(ImageFilter.GaussianBlur(r)).point(lambda v:int(min(150,v*k)))
    o.alpha_composite(Image.merge('RGBA',[Image.new('L',(W,H),c) for c in(6,6,10)]+[g]))
  o.alpha_composite(wl);mist(o,t,f);o.alpha_composite(body(t),(OX-8,OY-4+f));return o.convert('RGB')
if __name__=='__main__':
  F=[fr(t).resize((W*5,H*5),0) for t in range(0,6240,130)]
  p=F[0].quantize(200);G=[q.quantize(palette=p,dither=0) for q in F]
  G[0].save('無面祭司_動態預覽.gif',save_all=True,append_images=G[1:],duration=130,loop=0)
  z=Image.new('RGB',(W*10,H*5));z.paste(F[3],(0,0));z.paste(F[15],(W*5,0));z.save('z.png')
