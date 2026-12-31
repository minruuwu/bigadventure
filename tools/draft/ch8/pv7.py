from PIL import Image
import math
s=Image.open('/mnt/user-data/uploads/91536e7a-image.png').convert('RGBA');L=57;Z=(0,0,0,0)
W=s.getpixel((21,20));iris=[]
base=s.copy()
for y in range(19,24):
  for x in range(16,20):
    r,g,b,a=s.getpixel((x,y))
    if b<110: iris.append((x,y,(r,g,b,a)));base.putpixel((x,y),W)
def look(t):
  u=t%4680
  if u<1820:return 0,0
  if u<2340:return 1,-1
  if u<2860:return 1,1
  if u<3640:return 0,1
  return 0,0
def fr(t):
  q=base.copy();dx,dy=look(t);eye={}
  for x,y,c in iris:q.putpixel((x+dx,y+dy),c)
  o=q.copy();mv=[];S=lambda per,ph:math.sin(2*math.pi*(t/per+ph))
  def sh(x,y,d):
    c=q.getpixel((x,y))
    if c[3]:o.putpixel((x,y),Z);mv.append((x+d[0],y+d[1],c))
  for y in range(2,14):
    for x in range(17,25 if y<7 else 23):sh(x,y,(round(1.8*(14-y)/12*S(2340,0)),0))
  for y in range(5,15):
    for x in range(7,17):sh(x,y,(round(1.9*(15-y)/9*S(1560,.4)),0))
  for x in range(3,14):
    for y in range(13,24):
      if not(x>=7 and y<15 and x>=13):sh(x,y,(0,round(2.2*(14-x)/10*S(2340,.55))))
  for x in range(7,14):
    for y in range(28,34):sh(x,y,(0,round(2*(14-x)/7*S(1560,.8))))
  # 蟲腳：由上往下一隻接一隻（波浪）
  P=1560;gold=lambda c:c[3] and c[0]>80 and c[0]>c[2]*1.8
  for x in range(19,22):
    for y in range(35,41):
      if not(x==21 and y<36):sh(x,y,(0,round(1.2*(22-x)/3*S(P,0))))
  for x in range(14,20):
    for y in range(42,49):sh(x,y,(0,round(1.9*(20-x)/6*S(P,.85))))
  for x in range(15,20):
    for y in range(50,60):sh(x,y,(0,round(1.9*(20-x)/5*S(P,.7))))
  for y in range(29,35):
    for x in range(45,50):sh(x,y,(round(1.7*(y-28)/6*S(P,.1)),0))
  for y in range(36,42):
    for x in range(43,48):sh(x,y,(round(1.6*(y-35)/5*S(P,.95)),0))
  def inner(x0,x1,y0,y1,ph,amp=1.4):
    for y in range(y0,y1+1):
      d=round(amp*(y-y0+1)/(y1-y0+1)*S(P,ph))
      for x in range(x0,x1+1):
        c=q.getpixel((x,y))
        if gold(c):
          if d:o.putpixel((x,y),(26,17,33,255))
          mv.append((x+d,y,c))
  inner(39,42,41,45,.8);inner(33,36,45,47,.75);inner(30,34,52,56,.6);inner(39,42,56,60,.5)
  c=Image.new('RGBA',(72,72));c.alpha_composite(o,(4,4))
  for x,y,p in mv:c.putpixel((x+4,y+4),p)
  d=1 if (t//520)%2 else 0
  z=Image.new('RGBA',(72,72),(58,54,70,255))
  z.alpha_composite(c.crop((0,L+4,72,72)),(0,L+4));z.alpha_composite(c.crop((0,0,72,L+4)),(0,d));return z.convert('RGB')
F=[fr(t).resize((504,504),0) for t in range(0,4680*2,130)]
p=F[0].quantize(200);G=[f.quantize(palette=p,dither=0) for f in F]
G[0].save('忌恨撕裂者_動態預覽.gif',save_all=True,append_images=G[1:],duration=130,loop=0)
o=Image.new('RGB',(1512,504));[o.paste(F[k],(504*i,0)) for i,k in enumerate((2,6,10))];o.save('z.png')
