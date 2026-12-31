from PIL import Image
import colorsys
s=Image.open('/mnt/user-data/uploads/02f381db-image.png').convert('RGBA')
def tone(ks,kv):
  o=s.copy()
  for y in range(64):
    for x in range(64):
      r,g,b,a=s.getpixel((x,y))
      if not a: continue
      h,sa,v=colorsys.rgb_to_hsv(r/255,g/255,b/255)
      o.putpixel((x,y),tuple(round(c*255) for c in colorsys.hsv_to_rgb(h,sa*ks,v*kv))+(255,))
  return o
V=[s,tone(.78,.92),tone(.6,.84),tone(.45,.76)]
if __name__=='__main__':
  o=Image.new('RGB',(66*4*6,66*6),(58,54,70))
  for k,i in enumerate(V):
    b=i.resize((384,384),0);o.paste(b,(396*k+6,6),b)
  o.save('腐疫魔_彩度比較.png')
  a,b=V[2],V[1];m=a.copy()
  for y in range(64):
    for x in range(64):
      r,g,bb,al=s.getpixel((x,y))
      if al and (r>g*1.15 and 22<=y<=38 and 30<=x<=47 or g>180 and bb<120): m.putpixel((x,y),b.getpixel((x,y)))
  m=m.transpose(Image.FLIP_LEFT_RIGHT);m.save('fuyi.png')
  n=m.copy()
  for x,y in((31,17),(25,16)):n.putpixel((x,y),m.getpixel((31,19))if 0 else (16,14,8,255))
  L=54;F=[]
  for t in range(0,4160,130):
    f=Image.new('RGBA',(70,62),(58,54,70,255));q=n if 3000<=t<3260 else m;d=1 if (t//520)%2 else 0
    f.alpha_composite(q.crop((0,L,64,64)),(3,L-5));f.alpha_composite(q.crop((0,5,64,L)),(3,d));F.append(f.convert('RGB').resize((490,434),0))
  p=F[0].quantize(200);G=[f.quantize(palette=p,dither=0) for f in F]
  G[0].save('腐疫魔_動態預覽.gif',save_all=True,append_images=G[1:],duration=130,loop=0);F[0].save('z.png')
