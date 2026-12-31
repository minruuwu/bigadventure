from PIL import Image
import colorsys
s=Image.open('/mnt/user-data/uploads/34304d4d-image.png').convert('RGBA')
s.putpixel((40,24),(255,48,40,255))
red=s.copy()
for y in range(80):
  for x in range(80):
    r,g,b,a=s.getpixel((x,y));h,sa,v=colorsys.rgb_to_hsv(r/255,g/255,b/255)
    if a and (x,y)!=(40,24) and sa>.72 and v>.12 and h<.09:
      c=colorsys.hsv_to_rgb(.995,sa*.86,min(1,v*1.08));red.putpixel((x,y),tuple(int(k*255) for k in c)+(255,))
L=63
def fr(src,t):
  bg=Image.new('RGBA',(86,90),(58,54,70,255));dy=1 if (t//520)%2 else 0
  b=src.copy()
  if t%3640>=3380:b.putpixel((40,24),(8,6,8,255))
  bg.alpha_composite(b.crop((0,L,80,80)),(4,6+L));bg.alpha_composite(b.crop((0,0,80,L)),(4,6+dy));return bg.convert('RGB').resize((430,450),0)
F=[fr(red,t) for t in range(0,3640,130)]
p=F[0].quantize(200);G=[f.quantize(palette=p,dither=0) for f in F]
G[0].save('暴刃魔_動態預覽.gif',save_all=True,append_images=G[1:],duration=130,loop=0)
o=Image.new('RGB',(860,450));o.paste(fr(s,0),(0,0));o.paste(fr(red,0),(430,0));o.save('暴刃魔_膚色比較.png')
red.save("baoren_red.png")
