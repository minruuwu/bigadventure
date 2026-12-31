from PIL import Image,ImageDraw,ImageFilter
import math
src=Image.open('/mnt/user-data/uploads/8be094bf-image.png').convert('RGBA')
orb=Image.new('RGBA',(64,64));body=src.copy()
for y in range(17,28):
  for x in range(7,17):
    orb.putpixel((x,y),src.getpixel((x,y)));body.putpixel((x,y),(0,0,0,0))
orb.save('orb.png');body.save('body.png')
al=orb.getchannel('A')
def frame(t,eyes=True,halo=True):
  bg=Image.new('RGBA',(76,74),(58,54,70,255));ox,oy=8,6
  dy=1 if (t//520)%2 else 0; kn=51
  o=Image.new('RGBA',(76,74))
  o.alpha_composite(body.crop((0,kn,64,64)),(ox,oy+kn));o.alpha_composite(body.crop((0,0,64,kn)),(ox,oy+dy))
  shut=(t%3640)>=3380
  o.putpixel((ox+30,oy+17+dy),(5,3,10,255) if shut else (196,96,255,255))
  bg.alpha_composite(o)
  f=round(1.5*math.sin(2*math.pi*t/1820));p=.75+.25*math.sin(2*math.pi*t/1820*2)
  m=Image.new('L',(76,74));m.paste(al,(ox,oy+f))
  if halo:
    for r,k in((3.2,1.5),(1.3,1.0)):
      g=m.filter(ImageFilter.GaussianBlur(r)).point(lambda v:int(min(255,v*k*p)))
      bg.alpha_composite(Image.merge('RGBA',[Image.new('L',g.size,c) for c in(150,70,235)]+[g]))
  bo=orb.copy()
  if halo:
    for y in range(17,28):
      for x in range(7,17):
        q=orb.getpixel((x,y))
        if q[3] and sum(q)-255>60: 
          l=sum(q[:3])/3; bo.putpixel((x,y),(235,215,255,255) if l>150 else (int(70+l*.9),int(22+l*.6),int(120+l*1.6),255))
  bg.alpha_composite(bo,(ox,oy+f));return bg
if __name__=='__main__':
  F=[frame(t).convert('RGB').resize((456,444),0) for t in range(0,3640,130)]
  pal=Image.new('RGB',(456,444*3))
  for i,k in enumerate((0,9,26)):pal.paste(F[k],(0,444*i))
  pal=pal.quantize(255)
  G=[f.quantize(palette=pal,dither=0) for f in F]
  G[0].save('誑詭魔_動態預覽.gif',save_all=True,append_images=G[1:],duration=130,loop=0)
  s=Image.new('RGB',(456*3,444));[s.paste(F[k],(456*i,0)) for i,k in enumerate((0,9,27))];s.save('s.png')
