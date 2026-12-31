import sys;sys.argv=['x','A']
from PIL import Image,ImageFilter,ImageChops,ImageEnhance
import math,random
import pva,pvt
W,H=pva.W,pva.H;BG=(58,54,70);DX=-8
orb0=pvt.orb;empty=lambda t,f:Image.new('RGBA',(pvt.W,pvt.H))
C1=(51+126+DX,14+72);C2=(233-59,91)                       # 兩階段日蝕圓心
OB=(11+126+DX,35+72)                                      # 白球
HEAD=(166,78)
ease=lambda u:u*u*(3-2*u)
cl=lambda v:max(0,min(1,v))
def shake(o,dx,dy):
  c=o.getpixel((1,1)) if o.getpixel((1,1))==o.getpixel((W-2,H-2)) else (5,3,10)
  n=Image.new('RGB',(W,H),c);n.paste(o,(0,0));n.paste(o,(dx,dy));return n
def s1(t,orb=True):
  pvt.orb=orb0 if orb else empty
  o=Image.new('RGB',(W,H),BG);o.paste(pvt.fr(t),(DX,0))
  if DX+pvt.W<W:pass
  return o
def disc(c,r,t,seed=1.0):                                 # 黑日遮罩＋日冕
  m=Image.new('L',(W,H));p=m.load();k=Image.new('RGBA',(W,H));q=k.load();g=Image.new('L',(W,H));gp=g.load();a0=2*math.pi*t/3000
  for y in range(H):
    for x in range(W):
      dx,dy=x-c[0],y-c[1];d=math.hypot(dx,dy)
      if d>r+9:continue
      an=math.atan2(dy,dx);ray=(1.6*math.sin(an*11+a0*3)+1.4*math.sin(an*17-a0*4)+1.2*math.sin(an*5+a0*6))*seed
      if d<r-1.5:p[x,y]=255
      elif d<r+1.2:q[x,y]=(236,214,255,255);gp[x,y]=255
      elif d<r+3+max(0,ray)*1.8:q[x,y]=(150,84,232,235);gp[x,y]=170
  gl=Image.merge('RGBA',[Image.new('L',(W,H),v) for v in(124,54,226)]+[g.filter(ImageFilter.GaussianBlur(7)).point(lambda v:min(160,int(v*2.2)))])
  return m,k,gl
def parts(o,t0,t):                                        # 紫火從手上衝到頭頂
  p=o.load();u0=(t-t0)/900
  for j in range(70):
    r=random.Random(j*13+7);u=u0*1.5-r.random()*.6
    if not 0<=u<=1:continue
    e=ease(u);x=OB[0]+(HEAD[0]-OB[0])*e-24*math.sin(math.pi*u)+r.uniform(-7,7);y=OB[1]+(HEAD[1]-OB[1])*e-22*math.sin(math.pi*u)+r.uniform(-7,7)
    n=r.choice((1,2,2,3));c=r.choice(((104,42,190),(150,80,236),(206,160,255),(255,255,255)))
    for a in range(n):
      for b in range(n):
        X,Y=int(x)+a,int(y)+b
        if 0<=X<W and 0<=Y<H:p[X,Y]=c
def flash(o,c,r,k):
  m=Image.new('L',(W,H));p=m.load()
  for y in range(max(0,int(c[1]-r)),min(H,int(c[1]+r)+1)):
    for x in range(max(0,int(c[0]-r)),min(W,int(c[0]+r)+1)):
      d=math.hypot(x-c[0],y-c[1])/r
      if d<1:p[x,y]=int(255*k*round((1-d)*6)/6)
  o.paste(Image.new('RGB',(W,H),(238,222,255)),(0,0),m)
def frame(T):
  if T<1700:return s1(T)
  if T<2500:                                              # 握緊：白球越來越亮、面具眼洞亮起、震動
    u=(T-1700)/800;o=s1(T);flash(o,OB,8+26*u,.35+.6*u);f=round(2.4*math.sin(2*math.pi*T/3120))
    if u>.35:
      for x,y in((35,25),(36,25),(41,24),(42,24)):
        o.putpixel((x+126+DX,y+72+f),(255,255,255))
    return shake(o,random.Random(T).choice((-1,0,1)) if u>.4 else 0,0)
  if T<4000:                                              # 捏碎→火燒向頭頂→日蝕膨脹吞沒
    o=s1(T,False);u=cl((T-2500)/900)
    if T<2720:flash(o,OB,44,1-(T-2500)/260)
    parts(o,2500,T);v=cl((T-3000)/950)
    if v>0:
      r=31+(235-31)*v**2.2;m,k,gl=disc(C1,r,T,1+v)
      o=o.convert('RGBA');o.alpha_composite(gl);o.paste((5,3,10,255),(0,0),m);o.alpha_composite(k);o=o.convert('RGB')
    return shake(o,random.Random(T).choice((-2,-1,1,2)),random.Random(T+1).choice((-1,0,1)))
  if T<5500:                                              # 全黑：眼睛→牙齒→王冠
    o=Image.new('RGB',(W,H),(5,3,10));tr=pva.fr(T-4000);f=1 if ((T-4000)//1560)%2 else 0
    def show(box,k,ok):
      q=tr.load();p=o.load()
      for y in range(box[1],box[3]):
        for x in range(box[0],box[2]):
          c=q[x,y]
          if ok(c):p[x,y]=tuple(int(5+(v-5)*k) for v in c)
    if T>4250:
      for x in(160,161,171,172):
        for y in(100,101):o.putpixel((x,y+f),(255,255,255))
    if T>4750:show((156,107,177,113),cl((T-4750)/300),lambda c:min(c)>95)
    if T>5050:
      k=cl((T-5050)/350);h=int(44*k);show((149,84-h,186,86),1,lambda c:(c[2]>c[1]+62 and c[2]>120) or min(c)>180)
    return o
  u=cl((T-5500)/700)                                      # 日蝕收回，真身現身
  o=pva.fr(T-4000)
  if u<1:
    r=235+(60-235)*ease(u);c=(C2[0],C2[1]);m,k,gl=disc(c,r,T,2)
    dk=ImageEnhance.Brightness(o).enhance(.12+.88*u**2);o=Image.composite(dk,o,m).convert('RGBA');o.alpha_composite(gl);o.alpha_composite(k);o=o.convert('RGB')
  if 0<=T-6200<390:flash(o,C2,130,.55*(1-(T-6200)/390))
  if T<6700:o=shake(o,random.Random(T).choice((-2,-1,1,2)) if T<6500 else random.Random(T).choice((-1,0,1)),0)
  return o
if __name__=='__main__':
  Ts=list(range(0,8900,100));F=[frame(T) for T in Ts]
  Pm=Image.new('RGB',(W*2,H*2))
  for i,T in enumerate((500,2700,5400,8000)):Pm.paste(F[T//100],((i%2)*W,(i//2)*H))
  pal=Pm.quantize(220);G=[q.resize((W*3,H*3),0).quantize(palette=pal,dither=0) for q in F]
  G[0].save('亞巴頓_變身預覽.gif',save_all=True,append_images=G[1:],duration=100,loop=0)
  z=Image.new('RGB',(W*6,H*6))
  for i,T in enumerate((2400,2800,3400,3800,4400,5400,5900,7000)):z.paste(F[T//100].resize((W*2,H*2),0),((i%3)*W*2,(i//3)*H*2))
  z.save('zm.png')
