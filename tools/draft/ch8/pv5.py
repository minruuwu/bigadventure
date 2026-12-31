from PIL import Image
import math
s=Image.open('/mnt/user-data/uploads/84c30745-image.png').convert('RGBA')
K=(5,6,10,255)
for c in((15,11),(20,11)):s.putpixel(c,K)
s0=s.copy();W=2080
def fr(t,bg=(58,54,70,255)):
  q=s.copy()
  o=Image.new('RGBA',(66,66),bg);f=round(2*math.sin(2*math.pi*t/W))
  o.alpha_composite(q.crop((0,0,56,38)),(4,4+f))
  o.alpha_composite(q.crop((0,38,22,56)),(4,42+f))
  for y in range(38,56):
    k=(y-37)/18;dx=round(1.8*k*math.sin(2*math.pi*t/W-(y-38)*.22))
    o.alpha_composite(q.crop((22,y,56,y+1)),(26+dx,4+y+f))
  return o.convert('RGB')
F=[fr(t).resize((462,462),0) for t in range(0,4160,130)]
p=F[0].quantize(200);G=[f.quantize(palette=p,dither=0) for f in F]
G[0].save('悔恨魔_動態預覽.gif',save_all=True,append_images=G[1:],duration=130,loop=0)
o=Image.new('RGB',(1386,462))
for k,t in enumerate((0,520,1560)):o.paste(fr(t).resize((462,462),0),(462*k,0))
o.save('z.png')

s0.save('huihen.png')
for y in range(4,13):print(y,' '.join('%02x%02x%02x'%s0.getpixel((x,y))[:3] for x in range(14,27)))
H=(222,220,210,255);M=(160,158,150,255)
b=s0.copy()
H=(236,234,222,255);M=(188,186,176,255);GAP=(52,54,58,255);SKN=(140,140,134,255)
for y in range(3,11):
  for x in range(17,24):
    if (x-17)>=(4-y): b.putpixel((x,y),GAP)
for x,y in((18,3),(17,3),(17,4),(19,3),(20,3),(21,3),(22,3),(23,3),(17,5),(17,6),(17,7),(23,4)):b.putpixel((x,y),s0.getpixel((x,y)))
for f in([(20,4),(21,5),(22,5),(23,6)],[(18,5),(19,6),(20,6),(21,7),(22,7),(23,7)],[(17,8),(18,8),(19,8),(20,8),(21,9),(22,9),(23,8)],[(20,10),(21,11),(22,11),(23,10)]):
  for k,c in enumerate(f):b.putpixel(c,H if k<len(f)-2 else M)
b.putpixel((23,9),M);b.putpixel((24,8),M);b.putpixel((20,11),K);b.putpixel((21,10),K);b.putpixel((22,10),M)
for c in((17,9),(18,9),(19,9),(20,9),(18,10),(19,10),(17,10)):b.putpixel(c,K)
b.save('huihen_f.png')
o=Image.new('RGB',(1120,860),(58,54,70))
for k,i in enumerate((s0,b)):
  a=i.resize((504,504),0);o.paste(a,(560*k+20,10),a)
  c=i.crop((10,0,32,16)).resize((440,320),0);o.paste(c,(560*k+50,530),c)
o.save('悔恨魔_手指比較.png')
