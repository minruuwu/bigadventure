from PIL import Image, ImageFilter
import numpy as np, matplotlib.colors as mc
def soften(im,sat=0.85,val=1.0):
  im=im.convert('RGB');a=np.array(im).astype(float);L=a.mean(2)
  med=np.array(im.filter(ImageFilter.MedianFilter(3))).astype(float)
  dark=(L<70)&(med.mean(2)-L>25)
  out=a.copy();out[dark]=a[dark]*0.35+med[dark]*0.65
  m=out.mean();out=np.clip((out-m)*0.85+m+6,0,255)
  hsv=mc.rgb_to_hsv(out/255);hsv[...,1]*=sat;hsv[...,2]*=val
  return Image.fromarray((mc.hsv_to_rgb(hsv)*255).round().astype(np.uint8))
def sky_comp(path):
  fg=np.array(Image.open(path).convert('RGBA'));H,W=fg.shape[:2];op=fg[...,3]>128
  yy,xx=np.mgrid[0:H,0:W];hz=96
  sky=[(92,96,110),(104,108,120),(118,121,132),(134,136,145),(150,151,158),(166,166,170),(182,181,182),(196,194,192)]
  wob=np.sin(xx/27+yy/7)*0.55+np.sin(xx/11-yy/4)*0.3+np.sin(xx/53)*0.4
  t=np.clip(yy/hz,0,1)*(len(sky)-1);d=np.sqrt(((xx-236)/90)**2+((yy-5)/45)**2);dark=np.clip(1-d,0,1)*2.2
  t2=np.clip(t+wob*0.6-dark,0,len(sky)-1);bay=np.array([[0,2],[3,1]])/4
  idx=np.floor(t2+bay[yy%2,xx%2]-0.25).clip(0,len(sky)-1).astype(int)
  bg=np.zeros((H,W,3),np.uint8)
  for i,c in enumerate(sky): bg[idx==i]=c
  pm=(np.clip(1-d,0,1)>bay[yy%2,xx%2]*0.9+0.1);bg[pm]=(bg[pm]*0.8+np.array([70,46,84])*0.2).astype(np.uint8)
  bg[yy>=100]=(150,158,150);out=bg.copy();out[op]=fg[op][:,:3]
  hsv=mc.rgb_to_hsv(out/255.);hsv[...,1]*=0.72
  return Image.fromarray((mc.hsv_to_rgb(hsv)*255).round().astype(np.uint8))
