from PIL import Image,ImageDraw,ImageFont
import numpy as np,glob
s=Image.open('bg/demon_palace_gate_src.png').convert('RGB');print(s.size)
a=np.asarray(s).astype(float);H,W=a.shape[:2]
r,g,b=a[...,0],a[...,1],a[...,2];L=a@[.3,.59,.11]
warm=np.clip((r-np.maximum(g,b))/40,0,1)            # 天空、熔岩
lava=((r>120)&(r-b>70))[...,None]
green=np.clip((g-r-3)/7,0,1);yy,xx=np.mgrid[0:H,0:W];green=(green*((xx>148)&(xx<196)&(yy>60)&(yy<140)))[...,None]     # 門裡的綠光保留
def grade(stone,sky,k):
  l=L[...,None]
  st=l*np.array([1.02,.86,1.42])*k+np.array([3,0,9])*k     # 石頭：灰裡加紫
  st=a*(1-stone)+st*stone
  sk=np.stack([r*.80+4,g*.72,b*1.0+r*.36],-1);sk=a*(1-sky)+sk*sky
  w=warm[...,None];o=st*(1-w)+sk*w
  o=np.where(lava,a,o);o=o*(1-green)+a*green
  return Image.fromarray(np.clip(o,0,255).round().astype('uint8'))
V=[('原圖',s),('A 石頭帶紫、天空維持紅',grade(.75,.15,1)),('B 石頭帶紫、天空紫紅',grade(.8,.65,1)),('C 整張偏紫',grade(1,1,1))]
ft=ImageFont.truetype(glob.glob('/usr/share/fonts/**/*CJK*',recursive=True)[0],26);Z=2
z=Image.new('RGB',((W*Z+10)*2,(H*Z+42)*2),(20,18,24));d=ImageDraw.Draw(z)
for i,(n,m) in enumerate(V):
  X,Y=i%2*(W*Z+10),i//2*(H*Z+42);z.paste(m.resize((W*Z,H*Z),0),(X,Y+42));d.text((X+8,Y+3),n,fill='white',font=ft);m.save(f'/tmp/pal_{i}.png')
z.save('/tmp/魔殿外_紫色比較.png')
