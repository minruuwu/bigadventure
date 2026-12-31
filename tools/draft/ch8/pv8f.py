from PIL import Image,ImageFilter
import math,random
s=Image.open('/mnt/user-data/uploads/8e94ad3c-image.png').convert('RGBA')
# 腳：劍的下緣以下、小腿以下逐漸剝落（劍不動）
b=s.copy()
for y in range(42,56):
  for x in range(14,43):
    c=s.getpixel((x,y))
    if c[3] and y>43.6+(x-18)*.37+.6:
      k=max(0,min(1,(y-45)/10));k=round(k*5)/5          # 分 5 階變淡，保留像素感
      b.putpixel((x,y),(int(c[0]*(1-k*.8)),int(c[1]*(1-k*.8)),int(c[2]*(1-k*.75)),int(255*(1-k*.85))))
b=b.transpose(Image.FLIP_LEFT_RIGHT);b.save('xuwu.png')
W,H=128,104;OX,OY=36,36;TT=6240
BG=(58,54,70,255)
def lerp(a,c,t):return tuple(int(a[i]+(c[i]-a[i])*t) for i in range(3))+(255,)
# (根x,根y,角度°(0=右,90=上),長度,捲曲,相位,寬)
AMP=3.4;WID=.85
RIB=[(37,17,86,52,-1.3,.00),(38,18,68,56,-1.3,.07),(39,20,50,55,-1.25,.14),(40,22,32,51,-1.1,.21),(40,25,14,45,-.95,.28),(40,28,-5,36,-.75,.35),
     (24,17,97,46,1.25,.50),(22,18,115,49,1.25,.57),(20,20,133,45,1.15,.64),(19,22,152,36,.95,.71)]
def pts(r,t):
  x,y,a,L,c,ph=r;Q=[];N=int(L*3)
  bx,by=x,y
  for i in range(N+1):
    u=i/N;th=math.radians(a)+c*u
    A=AMP*min(1,u*1.4)**1.3;w=2*math.pi*(1.35*u-t/3120*1-ph)      # 往尾端跑的波浪
    o=A*math.sin(w)+1.3*u*math.sin(2*w+1)
    nx,ny=-math.sin(th),-math.cos(th)
    Q.append((bx+nx*o,by+ny*o,u,w));bx+=math.cos(th)*L/N;by-=math.sin(th)*L/N
  P=[]
  for i,(x,y,u,w) in enumerate(Q):
    x2,y2=Q[min(N,i+1)][:2];x1,y1=Q[max(0,i-1)][:2]
    P.append((x,y,u,math.atan2(-(y2-y1),x2-x1),w))
  return P
def wing(o,t,f):
  px=o.load()
  for r in sorted(RIB,key=lambda r:(r[2]<-0,r[2]%40)):
    for pas in (1,):
      for x,y,u,th,w in pts(r,t):
        tw=math.cos(w-.6)                      # 扭轉：正面／背面
        wd=(.35+WID*abs(tw))*(1 if u<.86 else (1-u)/.14*.8+.2)
        nx,ny=-math.sin(th),-math.cos(th)
        n=int(wd*2)+2
        for k in range(-n,n+1):
          d=k/2
          if abs(d)>wd+(.8 if pas==0 else 0):continue
          X=int(round(x+nx*d))+OX;Y=int(round(y+ny*d))+OY+f
          if not(0<=X<W and 0<=Y<H):continue
          if u>.82:
            h=random.Random(((X-OX)//2)*92821+((Y-OY-f)//2)*31).random()
            if h<(u-.82)/.18*.95:continue
          if pas==0:px[X,Y]=(14,15,20,255)
          elif tw>0:px[X,Y]=lerp((226,234,240),(128,138,154),u**.8) if d>.2 else lerp((150,160,174),(92,100,116),u)
          else:px[X,Y]=lerp((78,86,102),(50,55,68),u)
def bits(o,t,f):
  px=o.load()
  for k in range(16):
    q=random.Random(k*77+3);per=TT/q.choice((2,3));u=((t/per)+q.random())%1
    if k<9:continue
    if k<9:x=q.choice((q.uniform(29,38),q.uniform(15,22)));y=48
    else:x=q.uniform(52,80);y=q.uniform(0,30)
    x+=u*q.uniform(-2,9);y+=(6-u*20) if k<9 else -u*14
    n=2 if u<.55 else 1
    if u>.9:continue
    c=lerp((150,160,172),(70,74,86),u)
    for a in range(n):
      for d in range(n):
        X,Y=int(x)+a+OX,int(y)+d+OY+f
        if 0<=X<W and 0<=Y<H:px[X,Y]=c
def mist(o,t,f):
  # 腳下的黑影：上濃下淡，邊緣像煙一樣飄
  m=Image.new('RGBA',(W,H));px=m.load();cx=27
  for y in range(44,66):
    v=(y-44)/22
    sw=1.6*v*math.sin(2*math.pi*(t/3120)-v*4)
    for x in range(4,54):
      n=math.sin(x*.55+2*math.pi*t/3120+y*.35)+math.sin(x*.23-2*math.pi*t/1560+y*.6)*.7
      half=(16+3*math.sin(math.pi*min(1,v*1.6)))*(1-v*.72)
      e=1-abs(x-cx-sw)/half
      a=min(1,max(0,e*1.7))*min(1,(y-43)/5)*(1-v)**.75+n*.075*(e>0)
      a=round(max(0,min(1,a))*6)/6
      if a>0:px[x+OX,y+OY+f]=(9,9,14,int(a*235))
  o.alpha_composite(m)
o0=s.transpose(Image.FLIP_LEFT_RIGHT)
up=o0.copy();ft=Image.new('RGBA',o0.size)
for y in range(44,56):
  for x in range(13,42):
    if y>43.6+((55-x)-18)*.37+.6 and not(x>=37 and y<=48) and not(x>=30 and y<=46) and (x,y)!=(27,48):   # 劍顎（x37-40,y44-48）和劍身黑邊跟著劍走
      ft.putpixel((x,y),o0.getpixel((x,y)));up.putpixel((x,y),(0,0,0,0))
up.save('xuwu_up.png');ft.save('xuwu_feet.png')
def fr(t):
  o=Image.new('RGBA',(W,H),BG);f=1 if (t//780)%2 else 0
  wl=Image.new('RGBA',(W,H));wing(wl,t,f);al=wl.getchannel('A')
  for r,k in((3.2,1.0),(1.4,.55)):
    g=al.filter(ImageFilter.GaussianBlur(r)).point(lambda v:int(min(150,v*k)))
    o.alpha_composite(Image.merge('RGBA',[Image.new('L',(W,H),c) for c in(6,6,10)]+[g]))
  o.alpha_composite(wl)
  o.alpha_composite(ft,(OX,OY));o.alpha_composite(up,(OX,OY+f));return o.convert('RGB')
if __name__=='__main__':
  R0=list(RIB);k=.65
  RIB=[tuple(r[:3])+(r[3]*k,)+tuple(r[4:]) for r in R0];AMP=3.4*(k*.8+.2);WID=.85*(k*.55+.45)
  F=[fr(t).crop((10,10,118,96)).resize((648,516),0) for t in range(0,6240,130)]
  p=F[0].quantize(200);G=[q.quantize(palette=p,dither=0) for q in F]
  G[0].save('虛無騎士_定案.gif',save_all=True,append_images=G[1:],duration=130,loop=0)
  z=Image.new('RGB',(1296,516));z.paste(F[2],(0,0));z.paste(F[8],(648,0))
  c=Image.new('RGB',(1300,520))
  for n,q in enumerate((F[2],F[8])):c.paste(q.crop((330,300,470,460)).resize((455,520),0),(480*n,0))
  z.save('z.png');c.save('z2.png')
