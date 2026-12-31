from PIL import Image
s=Image.open('/mnt/user-data/uploads/5eedb674-image.png').convert('RGBA')
L=48;A=(206,216,196,255);B=(150,166,146,255)
def drip(P,x,y0,yend,u,mx):
  # u 0..1：先拉長，斷掉後水滴落下
  if u<.55:
    n=1+int(u/.55*mx)
    for k in range(n):P(x,y0+k,A if k==n-1 else B)
  elif u<.85:
    v=(u-.55)/.3;y=y0+mx+int(v*v*(yend-y0-mx))
    P(x,y,A);
    if y>y0+mx:P(x,y-1,B)
    P(x,y0,B)
  elif u<.93:
    P(x-1,yend,B);P(x+1,yend,B)
import math
Z=(0,0,0,0)
def tent(t):
  o=s.copy();mv=[]
  def sh(x,y,f):
    c=s.getpixel((x,y))
    if c[3]:o.putpixel((x,y),Z);mv.append((x,y,f,c))
  S=lambda per,ph:math.sin(2*math.pi*(t/per+ph))
  for x in range(0,17):                      # 左上：拱起那條
    k=((17-x)/10)
    for y in range(11,18):
      if x>=7: sh(x,y,(0,round(1.9*k*S(2080,0))))
  for x in range(0,10):                      # 左下
    k=(10-x)/9
    for y in range(17 if x<5 else 18,24): sh(x,y,(0,round(2.4*k*S(1560,.35))))
  for y in range(6,20):                      # 右上：往上那條，左右擺
    k=(20-y)/14
    for x in range(41,49): sh(x,y,(round(2.6*k*S(2080,.6)),0))
  for x in range(47,56):                     # 右下
    k=(x-46)/9
    for y in range(20,30): sh(x,y,(0,round(2.4*k*S(1560,.8))))
  c2=Image.new('RGBA',(64,64));c2.alpha_composite(o,(4,4))
  for x,y,(dx,dy),c in mv:c2.putpixel((x+4+dx,y+4+dy),c)
  return c2
def fr(t):
  o=Image.new('RGBA',(64,60),(58,54,70,255));d=1 if (t//520)%2 else 0
  q=tent(t);o.alpha_composite(q.crop((0,L+4,64,60)),(0,1+L));o.alpha_composite(q.crop((0,3,64,L+4)),(0,d))
  P=lambda x,y,c:o.putpixel((x+4,y+1),c)
  drip(P,5,39+d,54,(t%2080)/2080,5)
  drip(P,9,46+d,52,((t+900)%3120)/3120,4)
  # 上下顎之間牽絲
  if (t//520)%4!=3:
    for y in range(40,43):P(8,y+d,B)
  return o.convert('RGB')
F=[fr(t).resize((512,480),0) for t in range(0,6240,130)]
p=F[8].quantize(200);G=[f.quantize(palette=p,dither=0) for f in F]
G[0].save('恐噬魔獸_動態預覽.gif',save_all=True,append_images=G[1:],duration=130,loop=0)
o=Image.new('RGB',(1536,480));[o.paste(F[k],(512*i,0)) for i,k in enumerate((2,8,13))];o.save('z.png')
