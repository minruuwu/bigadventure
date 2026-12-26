import numpy as np,cv2
from PIL import Image
from scipy import ndimage as nd
src=np.array(Image.open('/tmp/basemod.png').convert('RGBA'))
rgb=src[:,:,:3].astype(float)
sand=np.median(rgb[1650:1780,860:1000].reshape(-1,3),axis=0)
def objmask(x0,y0,x1,y1,th):
  reg=rgb[y0:y1,x0:x1];d=np.sqrt(((reg-sand)**2).sum(2))
  m=d>th;m=nd.binary_closing(m,iterations=3);m=nd.binary_fill_holes(m);m=nd.binary_opening(m,iterations=2)
  lab,n=nd.label(m);sz=nd.sum(m,lab,range(1,n+1));
  if n:m=lab==(np.argmax(sz)+1)
  m=nd.binary_fill_holes(nd.binary_closing(m,iterations=4))
  return m
P=(690,1505,860,1630);O=(570,1590,825,1755)
mp=objmask(*P,45);mo=objmask(*O,45)
print(sand,mp.sum(),mo.sum())
H,W=rgb.shape[:2]
M=np.zeros((H,W),np.uint8)
M[P[1]:P[3],P[0]:P[2]][nd.binary_dilation(objmask(*P,28),iterations=6)]=255
M[O[1]:O[3],O[0]:O[2]][nd.binary_dilation(objmask(*O,28),iterations=8)]=255
bgr=cv2.cvtColor(src[:,:,:3],cv2.COLOR_RGB2BGR)
fill=cv2.inpaint(bgr,M,7,cv2.INPAINT_TELEA).astype(float)
# 沙的紋理
tex=bgr[1650:1780,860:1000].astype(float);hf=tex-cv2.GaussianBlur(tex,(0,0),3);th,tw=hf.shape[:2]
Y,X=np.mgrid[:H,:W];T=hf[Y%th,X%tw]
mm=(cv2.GaussianBlur(M.astype(float)/255,(0,0),2))[:,:,None]
fill=fill+T*mm
out=bgr*(1-mm)+fill*mm
out=cv2.cvtColor(out.clip(0,255).astype(np.uint8),cv2.COLOR_BGR2RGB)
res=src.copy();res[:,:,:3]=out
im=Image.fromarray(res,'RGBA')
def paste(box,m,cx,cy):
  x0,y0,x1,y1=box;piece=Image.fromarray(src[y0:y1,x0:x1],'RGBA')
  mk=Image.fromarray((m*255).astype('uint8')).filter(__import__('PIL.ImageFilter',fromlist=['x']).GaussianBlur(1))
  ys,xs=np.nonzero(m);ocx,ocy=xs.mean()+x0,ys.mean()+y0
  im.paste(piece,(int(round(x0+cx-ocx)),int(round(y0+cy-ocy))),mk)
  return ocx,ocy
ys,xs=np.nonzero(mp);pc=(xs.mean()+P[0],ys.mean()+P[1])
ys,xs=np.nonzero(mo);oc=(xs.mean()+O[0],ys.mean()+O[1])
print('pyr',pc,'oasis',oc)
paste(O,mo,pc[0],pc[1]-8)   # 綠洲搬到金字塔的位置
paste(P,mp,oc[0]+10,oc[1]+6) # 金字塔搬到綠洲的位置
im.save('/tmp/basemod_s.png')
pp=Image.open('/tmp/paper.png').convert('RGBA');pp.alpha_composite(im);pp.convert('RGB').save('/tmp/mapfull4.png')
pp.convert('RGB').crop((520,1440,960,1820)).resize((880,760)).save('/tmp/des2.png')
# 補掉金字塔左上方的殘影
from PIL import ImageDraw,ImageFilter
im=Image.open('/tmp/basemod_s.png')
patch=im.crop((590,1690,650,1740));pm=Image.new('L',patch.size,0);ImageDraw.Draw(pm).ellipse((4,4,56,46),fill=255);pm=pm.filter(ImageFilter.GaussianBlur(6))
im.paste(patch,(658,1612),pm)
im.save('/tmp/basemod_s.png')
pp=Image.open('/tmp/paper.png').convert('RGBA');pp.alpha_composite(im);pp.convert('RGB').save('/tmp/mapfull4.png')
pp.convert('RGB').crop((520,1440,960,1820)).resize((880,760)).save('/tmp/des2.png')
