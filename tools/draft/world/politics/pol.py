import numpy as np,cv2,json
from PIL import Image,ImageDraw
from scipy import ndimage as nd
base=Image.open('/tmp/basemod_final.png').convert('RGBA');W,H=base.size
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
lab=np.array(L)
# 讓國界不規則：用雜訊位移場扭曲整張區域圖（相鄰兩國共用同一條扭曲後的邊，不會有縫）
rs=np.random.RandomState(21)
def noise(sc):
  z=rs.rand(int(H/sc)+3,int(W/sc)+3).astype(np.float32);return cv2.resize(z,(W,H),interpolation=cv2.INTER_CUBIC)-.5
dx=noise(90)*46+noise(30)*16+noise(9)*5;dy=noise(90)*46+noise(30)*16+noise(9)*5
YY,XX=np.mgrid[:H,:W].astype(np.float32)
lab=cv2.remap(lab,XX+dx,YY+dy,cv2.INTER_NEAREST,borderMode=cv2.BORDER_REPLICATE)
lab[~land]=0
# 小塊陸地（海上的小島）跟著最近的區域
out=A.copy().astype(float)

gray=land&(lab==0)

# 分界線：相鄰不同區域的邊（只在陸地上）
L2=lab.copy();L2[gray]=255;L2[~land]=254
edge=np.zeros((H,W),bool)
for dy,dx in((0,1),(1,0)):
  a=L2[:H-dy,:W-dx];bb=L2[dy:,dx:]
  e=(a!=bb)&(a!=254)&(bb!=254);edge[:H-dy,:W-dx]|=e
# 小點：沿著國界每隔約 16 格點一個點
ys,xs=np.nonzero(edge);order=np.lexsort((xs,ys))
pts=[];grid={}
SP=16
for k in order:
  x,y=xs[k],ys[k];gx,gy=x//SP,y//SP;ok=True
  for a in(-1,0,1):
    for b in(-1,0,1):
      for (px,py) in grid.get((gx+a,gy+b),()):
        if (px-x)**2+(py-y)**2<SP*SP:ok=False;break
      if not ok:break
    if not ok:break
  if ok:pts.append((x,y));grid.setdefault((gx,gy),[]).append((x,y))
im0=Image.fromarray(out.clip(0,255).astype('uint8'),'RGBA');dr=ImageDraw.Draw(im0)
lay=Image.new('RGBA',(W,H),(0,0,0,0));dl=ImageDraw.Draw(lay)
for dd in(dr,dl):
  for x,y in pts:dd.ellipse((x-6,y-6,x+6,y+6),fill=(240,222,180,150))
  for x,y in pts:dd.ellipse((x-4,y-4,x+4,y+4),fill=(84,48,20,255))
lay.resize((1080,1440),Image.LANCZOS).save('/tmp/mapv/borders.png')
out=np.array(im0).astype(float)
im=Image.fromarray(out.clip(0,255).astype('uint8'),'RGBA')
pp=Image.open('/tmp/paper.png').convert('RGBA');pp.alpha_composite(im);pp=pp.convert('RGB')
pp.save('/tmp/pol/full.png')
g=pp.resize((768,1024));dd=ImageDraw.Draw(g)
for i in range(0,768,50):dd.line([(i,0),(i,1024)],fill=(255,255,255));dd.text((i+2,2),str(i*2),fill=(0,0,0))
for j in range(0,1024,50):dd.line([(0,j),(768,j)],fill=(255,255,255));dd.text((2,j+2),str(j*2),fill=(0,0,0))
g.save('/tmp/pol/grid.png')
