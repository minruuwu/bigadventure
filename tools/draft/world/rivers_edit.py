import numpy as np,cv2
from PIL import Image,ImageDraw
from scipy import ndimage as nd
im=Image.open('/tmp/basemod.png').convert('RGBA');W,H=im.size
rs=np.random.RandomState(11)
def cr(c,n=24):
  c=[c[0]]+c+[c[-1]];out=[]
  for i in range(1,len(c)-2):
    p0,p1,p2,p3=c[i-1],c[i],c[i+1],c[i+2]
    for t in np.linspace(0,1,n,endpoint=False):
      out.append(np.array([.5*((2*p1[k])+(-p0[k]+p2[k])*t+(2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*t*t+(-p0[k]+3*p1[k]-3*p2[k]+p3[k])*t**3) for k in range(2)]))
  out.append(np.array(c[-2],float));return out
o=(80,560)
def C(l):return [(x+o[0],y+o[1]) for x,y in l]
R=[(C([(532,-110),(506,-72),(486,-44),(470,-20),(452,20),(458,56),(432,92),(414,126),(398,160),(390,196),(378,226),(374,252)]),6,11),
   (C([(492,512),(468,500),(452,478),(426,468),(404,452),(386,436),(372,420)]),6,10),
   (C([(256,356),(230,370),(214,394),(194,420),(190,456),(180,490),(172,524),(156,556),(140,584),(120,612),(104,640)]),11,17)]
L=Image.new('L',(W,H),0);d=ImageDraw.Draw(L)
for c,w0,w1 in R:
  p=cr(c);n=len(p)
  ph=rs.rand()*6
  for i in range(n-1):
    t=i/(n-1);dv=p[i+1]-p[i];nv=np.array([-dv[1],dv[0]]);nv/=np.linalg.norm(nv)+1e-6
    off=nv*(2.2*np.sin(i*.35+ph)+1.2*np.sin(i*.9+ph*2))
    a=p[i]+off;w=w0+(w1-w0)*t+1.2*np.sin(i*.5+ph)
    d.ellipse((a[0]-w/2,a[1]-w/2,a[0]+w/2,a[1]+w/2),fill=255)
m=np.array(L)>128
A=np.array(im).astype(float)
# 水的紋理：從湖裡取一塊沒有小島的區域平鋪
T=A[880:980,336:386,:3].copy();th,tw=T.shape[:2]
Y,X=np.mgrid[:H,:W]
tex=T[(Y%th),(X%tw)]
core=nd.binary_erosion(m,iterations=1)
edge=m&~core
col=tex*1.05
col[edge]=[30,68,74]
a=cv2.GaussianBlur(m.astype(float),(0,0),.5)[:,:,None]
A[:,:,:3]=A[:,:,:3]*(1-a)+col*a
foam=nd.binary_dilation(m,iterations=1)&~m
A[foam,:3]=A[foam,:3]*.55+np.array([196,206,170])*.45
bank=nd.binary_dilation(m,iterations=3)&~nd.binary_dilation(m,iterations=1)
A[bank,:3]=A[bank,:3]*.88
Image.fromarray(A.clip(0,255).astype('uint8'),'RGBA').save('/tmp/basemod_r.png')
pp=Image.open('/tmp/paper.png').convert('RGBA');pp.alpha_composite(Image.open('/tmp/basemod_r.png'));pp.convert('RGB').save('/tmp/mapfull3.png')
pp.convert('RGB').crop((80,560,720,1260)).save('/tmp/lake2.png')
