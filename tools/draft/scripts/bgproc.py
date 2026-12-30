import sys;sys.path.insert(0,'/tmp')
from soft import soften
from PIL import Image;import numpy as np;import matplotlib.colors as mc
from scipy import ndimage
def proc(path,skycols,out):
  src=np.array(Image.open(path).convert('RGB')).astype(int)
  H,W=src.shape[:2];yy,xx=np.mgrid[0:H,0:W]
  cand=np.zeros((H,W),bool)
  for c in skycols: cand|=(src==c).all(2)
  lab,n=ndimage.label(cand);top=set(lab[0,:])-{0};mask=np.isin(lab,list(top))
  hz=max(20,yy[mask].max())
  def vnoise(sx,sy,seed):
    r=np.random.default_rng(seed);g=r.random((H//sy+3,W//sx+3))
    fx=xx/sx;fy=yy/sy;x0=fx.astype(int);y0=fy.astype(int);tx=fx-x0;ty=fy-y0
    tx=tx*tx*(3-2*tx);ty=ty*ty*(3-2*ty)
    a=g[y0,x0];b=g[y0,x0+1];c=g[y0+1,x0];d=g[y0+1,x0+1]
    return (a*(1-tx)+b*tx)*(1-ty)+(c*(1-tx)+d*tx)*ty
  pal=np.array([(52,16,22),(66,20,24),(82,25,27),(98,30,30),(114,36,33),(130,44,36),(148,56,40)])
  bay=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16
  s=hz/95.0
  t=(yy/hz)*4.2+0.6
  n=vnoise(48,max(3,int(10*s)),1)*0.9+vnoise(20,max(2,int(5*s)),2)*0.5+vnoise(9,3,3)*0.25
  t=t+np.sin(yy/(7.0*s)+n*3.0)*0.55-(n-0.8)*0.9
  idx=np.floor(t+bay[yy%4,xx%4]-0.5).clip(0,len(pal)-1).astype(int);sky=pal[idx]
  glow=(yy>hz*0.74)&(vnoise(30,6,5)>0.62);sky[glow]=np.minimum(sky[glow]+np.array([22,12,4]),255)
  mixed=src.copy();mixed[mask]=sky[mask]
  o=np.array(soften(Image.fromarray(mixed.astype(np.uint8))).resize((418,235),Image.NEAREST)).astype(float)
  s2=np.array(Image.fromarray(src.astype(np.uint8)).resize((418,235),Image.NEAREST)).astype(float)
  r,g,b=s2[...,0],s2[...,1],s2[...,2];m=(r>=150)&(r-b>=80)&(g>=50)
  hsv=mc.rgb_to_hsv(s2/255);hsv[...,1]=np.clip(hsv[...,1]*1.1,0,1);hsv[...,2]=np.clip(hsv[...,2]*1.12,0,1)
  sb=mc.hsv_to_rgb(hsv)*255;o[m]=sb[m]
  Image.fromarray(o.astype(np.uint8)).save(out);print('hz',hz,'lava',m.sum())
if __name__=='__main__':
  proc('/mnt/user-data/uploads/2565d26d-image.png',[(101,42,42)],'/tmp/path_A.png')
  src=Image.open('/mnt/user-data/uploads/2565d26d-image.png').convert('RGB').resize((418,235),Image.NEAREST)
  c=Image.new('RGB',(418,235*2+6),'white');c.paste(src,(0,0));c.paste(Image.open('/tmp/path_A.png'),(0,241));c.save('/tmp/path_cmp.png')
