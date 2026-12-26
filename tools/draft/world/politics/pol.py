import numpy as np,cv2,json
from PIL import Image,ImageDraw
from scipy import ndimage as nd
base=Image.open('/tmp/basemod.png').convert('RGBA');W,H=base.size
A=np.array(base).astype(int);r,g,b,al=A[:,:,0],A[:,:,1],A[:,:,2],A[:,:,3]
water=((b>r+18)&(b>g-10))|(al<150)
water=nd.binary_opening(water,iterations=2)
lab_w,n=nd.label(water);sz=nd.sum(water,lab_w,range(1,n+1))
land=~water
land=nd.binary_closing(land,iterations=3)
# 區域：名稱、顏色、多邊形（1536x2048 座標）；後畫的蓋前面
R=json.load(open('/tmp/pol/regions.json',encoding='utf-8'))
L=Image.new('L',(W,H),0);d=ImageDraw.Draw(L)
for i,rg in enumerate(R,1):d.polygon([tuple(p) for p in rg['poly']],fill=i)
lab=np.array(L);lab[~land]=0
# 小塊陸地（海上的小島）跟著最近的區域
out=A.copy().astype(float)
for i,rg in enumerate(R,1):
  m=lab==i;c=np.array(rg['color'],float);a=rg.get('a',.38)
  out[m,:3]=out[m,:3]*(1-a)+c*a
gray=land&(lab==0)
out[gray,:3]=out[gray,:3]*.42+np.array([150,148,142.])*.58
# 分界線：相鄰不同區域的邊（只在陸地上）
L2=lab.copy();L2[gray]=255;L2[~land]=254
edge=np.zeros((H,W),bool)
for dy,dx in((0,1),(1,0)):
  a=L2[:H-dy,:W-dx];bb=L2[dy:,dx:]
  e=(a!=bb)&(a!=254)&(bb!=254);edge[:H-dy,:W-dx]|=e
edge=nd.binary_dilation(edge,iterations=2)
Y,X=np.mgrid[:H,:W];dash=((X+Y)//14)%2==0
out[edge&dash,:3]=[110,24,18];out[edge&~dash,:3]=out[edge&~dash,:3]*.6+np.array([255,240,200])*.4
im=Image.fromarray(out.clip(0,255).astype('uint8'),'RGBA')
pp=Image.open('/tmp/paper.png').convert('RGBA');pp.alpha_composite(im);pp=pp.convert('RGB')
pp.save('/tmp/pol/full.png')
g=pp.resize((768,1024));dd=ImageDraw.Draw(g)
for i in range(0,768,50):dd.line([(i,0),(i,1024)],fill=(255,255,255));dd.text((i+2,2),str(i*2),fill=(0,0,0))
for j in range(0,1024,50):dd.line([(0,j),(768,j)],fill=(255,255,255));dd.text((2,j+2),str(j*2),fill=(0,0,0))
g.save('/tmp/pol/grid.png')
