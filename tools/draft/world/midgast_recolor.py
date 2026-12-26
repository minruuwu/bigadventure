import numpy as np,cv2
from PIL import Image
from scipy import ndimage as nd
im=np.array(Image.open('/tmp/basemod_final.png').convert('RGBA'))
x0,y0,x1,y1=625,560,795,735
reg=im[y0:y1,x0:x1,:3].copy()
hsv=cv2.cvtColor(reg,cv2.COLOR_RGB2HSV).astype(float)  # H 0-180
H,S,V=hsv[...,0],hsv[...,1],hsv[...,2]
# 只動城的範圍（橢圓），避免改到外面的田地
yy,xx=np.mgrid[:reg.shape[0],:reg.shape[1]]
X=xx+x0;Y=yy+y0
ell=((((X-705)/76)**2+((Y-676)/50)**2)<1)|((X>=656)&(X<=756)&(Y>=566)&(Y<=680))
ell&=~((X>715)&(Y<590))&(Y<700)
gold=(H>=12)&(H<=32)&(S>90)&(V>110)&ell
lab,n=nd.label(gold);sz=nd.sum(gold,lab,range(1,n+1));gold=np.isin(lab,[i+1 for i,v in enumerate(sz) if v>=20])
inner=nd.binary_erosion(gold,iterations=1)
edge=gold&~inner
out=hsv.copy()
# 內部改成紅色（跟探險頁一樣偏深紅），亮度稍降
out[...,0]=np.where(inner,178,out[...,0])
out[...,1]=np.where(inner,np.clip(S*1.05+20,0,255),out[...,1])
out[...,2]=np.where(inner,V*.78,out[...,2])
rgb=cv2.cvtColor(out.clip(0,255).astype(np.uint8),cv2.COLOR_HSV2RGB)
im[y0:y1,x0:x1,:3]=rgb
Image.fromarray(im,'RGBA').save('/tmp/basemod_final2.png')
pp=Image.open('/tmp/paper.png').convert('RGBA');pp.alpha_composite(Image.fromarray(im,'RGBA'));pp=pp.convert('RGB');pp.save('/tmp/mapfull5.png')
pp.crop((600,560,800,760)).resize((400,400)).save('/tmp/midg2.png')
