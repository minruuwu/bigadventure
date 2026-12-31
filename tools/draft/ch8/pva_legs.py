from PIL import Image,ImageDraw
import random
im=Image.open('abaddon_src.png').convert('RGBA');W,H=im.size
Y0=83
def split():
  up=im.copy();lo=Image.new('RGBA',im.size)
  for y in range(Y0,H):
    for x in range(W):
      if y>=107 or 35<=x<=90:
        lo.putpixel((x,y),im.getpixel((x,y)));up.putpixel((x,y),(0,0,0,0))
  return up,lo
def mk(a,b):
  up,lo=split();n=a+b
  # 來源列對照：大腿 83-98 加 a 列、小腿 99-106 加 b 列、蹄 107 以下不動
  rows=[Y0+int(i*16/(16+a)) for i in range(16+a)]+[99+int(i*8/(8+b)) for i in range(8+b)]+list(range(107,H))
  out=Image.new('RGBA',(W,H+n));out.alpha_composite(up)
  px=lo.load();op=out.load();rnd=random.Random(3);prev=None
  for i,sy in enumerate(rows):
    y=Y0+i
    for x in range(W):
      p=px[x,sy]
      if p[3]:op[x,y]=p
    if sy==prev and sy<107:   # 重複列：邊緣補毛尖、內部明暗錯開，避免直條
      xs=[x for x in range(W) if px[x,sy][3]]
      ed=[x for x in xs if x-1 not in xs or x+1 not in xs]
      for x in ed:
        if rnd.random()<.45:
          s=-1 if x-1 not in xs else 1
          if op[x+s,y][3]==0:op[x+s,y]=(0,0,0,255)
      for x in xs:
        if x-1 in xs and x+1 in xs and x+2 in xs and rnd.random()<.5:op[x,y]=px[x+1,sy]
    prev=sy
  return out
vs=[('0',im)]+[(f'+{a+b}',mk(a,b)) for a,b in((2,4),(4,6),(6,8))]
for n,v in vs:v.save(f'ab_leg{n}.png')
S=4;P=Image.new('RGB',(4*W*S,(H+20)*S+20),(150,150,165));d=ImageDraw.Draw(P)
for i,(n,v) in enumerate(vs):
  r=v.resize((v.width*S,v.height*S),0);P.paste(r,(i*W*S,P.height-r.height-4),r);d.text((i*W*S+8,6),['A ori','B +6','C +10','D +14'][i],fill='black',font_size=20)
P.save('ab_legs.png')
