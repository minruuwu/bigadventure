import sys;wh=sys.argv[1];k=int(sys.argv[2]);sys.argv=['x','A']
from PIL import Image
import numpy as np,os
import pva,pvt
pva.H=240
os.makedirs('/tmp/w/sp',exist_ok=True)
def al(m,t):
    r=[]
    for bg in((0,0,0,255),(255,255,255,255)):m.BG=bg;r.append(np.asarray(m.fr(t).convert('RGB')).astype(float))
    a=np.clip(1-(r[1]-r[0]).mean(-1)/255,0,1);c=np.where(a[...,None]>.01,r[0]/np.maximum(a,.01)[...,None],0)
    return Image.fromarray(np.dstack([np.clip(c,0,255),a*255]).astype(np.uint8),'RGBA')
if wh=='1':
    for t in range(0,4100,100):
        if (t//100)%2==k:al(pvt,t).save(f'/tmp/w/sp/a{t}.png')
    pvt.orb=lambda t,f:Image.new('RGBA',(pvt.W,pvt.H))
    for t in range(2500,4100,100):
        if (t//100)%2==k:al(pvt,t).save(f'/tmp/w/sp/n{t}.png')
else:
    for t in range(0,6240,104):
        if (t//104)%2==k:al(pva,t).save(f'/tmp/w/sp/b{t}.png')
