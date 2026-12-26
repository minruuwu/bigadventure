import cv2,numpy as np
from PIL import Image,ImageFilter,ImageDraw
from scipy import ndimage as nd
src=Image.open('tools/draft/world/aethelan_base_map.png').convert('RGBA');S=np.array(src)
box=(356,360,466,430);v=src.crop(box);a=np.array(v).astype(int);r,g,b=a[:,:,0],a[:,:,1],a[:,:,2];br=(r+g+b)/3
keep=((r-g>40)&(r>120))|(br>165)|(br<55)
yy,xx=np.mgrid[:keep.shape[0],:keep.shape[1]];e=((xx-55)/48)**2+((yy-33)/32)**2<1
k=keep&e;k=nd.binary_closing(k,iterations=3);k=nd.binary_fill_holes(k);k=nd.binary_opening(k,iterations=1)
lab,n=nd.label(k);sz=nd.sum(k,lab,range(1,n+1));k=np.isin(lab,[i+1 for i,s in enumerate(sz) if s>150])
H,W=S.shape[:2];Y,X=np.mgrid[:H,:W]
rs=np.random.RandomState(7)
def fbm(sc):
  o=np.zeros((H,W))
  for s,amp in [(sc,1),(sc/2,.5),(sc/4,.25)]:
    nz=rs.rand(int(H/s)+2,int(W/s)+2);o+=amp*cv2.resize(nz,(W,H),interpolation=cv2.INTER_CUBIC)
  return o/1.75
N=fbm(24)
ell=((X-411)/66)**2+((Y-398)/46)**2
M=(ell<1).astype(np.uint8)*255
rgb=cv2.cvtColor(S[:,:,:3],cv2.COLOR_RGB2BGR)
fill=cv2.inpaint(rgb,M,15,cv2.INPAINT_TELEA)
y0,y1,x0,x1=340,456,333,489
out=fill.copy().astype(float)
# 從周圍三個不同位置取地面紋理，用雜訊決定每一點用哪一塊，讓顏色不規則
srcs=[(530,172),(490,284)]
picks=[]
for sy,sx in srcs:
  t=rgb[sy:sy+(y1-y0),sx:sx+(x1-x0)].astype(float);picks.append(t)
picks.append(picks[0][::-1,::-1].copy())
w1=fbm(14)[y0:y1,x0:x1];w2=fbm(10)[y0:y1,x0:x1]
mix=np.where((w1>.55)[:,:,None],picks[0],np.where((w2>.5)[:,:,None],picks[1],picks[2]))
base=out[y0:y1,x0:x1]
# 低頻用 inpaint 的色、混一點紋理塊本身的色；高頻用紋理塊
lf=cv2.GaussianBlur(mix,(0,0),6);hf=mix-lf
reg=base*.55+lf*.45+hf
out[y0:y1,x0:x1]=reg
# 不規則邊界：橢圓距離加雜訊
el2=ell+(N-.5)*.9
al=np.clip((1.2-el2)/.45,0,1)[:,:,None]
fin=(rgb*(1-al)+out*al).clip(0,255).astype(np.uint8)
S2=S.copy();S2[:,:,:3]=cv2.cvtColor(fin,cv2.COLOR_BGR2RGB);im=Image.fromarray(S2,'RGBA')
fz=np.array(v).astype(float);gray=fz[:,:,:3].mean(2,keepdims=True)
ice=np.array([214,230,244.]);fz[:,:,:3]=fz[:,:,:3]*.45+(gray*.5+ice*.5)*.55
top=np.argmax(k,axis=0)
for x in range(k.shape[1]):
  if k[:,x].any():
    for y in range(top[x],min(top[x]+3,k.shape[0])):fz[y,x,:3]=[236,244,250]
fz=Image.fromarray(fz.clip(0,255).astype('uint8'),'RGBA');m=Image.fromarray((k*255).astype('uint8')).filter(ImageFilter.GaussianBlur(.8))
# 彎曲的小路：Catmull-Rom 平滑
ctrl=[(437,470),(436,452),(422,432),(432,410),(414,386),(398,362),(410,338),(398,316),(422,298),(452,284)]
def cr(p0,p1,p2,p3,t):
  return tuple(.5*((2*p1[i])+(-p0[i]+p2[i])*t+(2*p0[i]-5*p1[i]+4*p2[i]-p3[i])*t*t+(-p0[i]+3*p1[i]-3*p2[i]+p3[i])*t**3) for i in range(2))
pts=[]
for i in range(1,len(ctrl)-2):
  for t in np.linspace(0,1,12,endpoint=False):pts.append(cr(ctrl[i-1],ctrl[i],ctrl[i+1],ctrl[i+2],t))
pts.append(ctrl[-2])
P=Image.new('L',im.size,0);d=ImageDraw.Draw(P)
for i in range(len(pts)-1):
  wdt=7 if pts[i][1]>300 else 6
  d.line([pts[i],pts[i+1]],fill=255,width=wdt)
  d.ellipse((pts[i][0]-wdt/2,pts[i][1]-wdt/2,pts[i][0]+wdt/2,pts[i][1]+wdt/2),fill=255)
P=np.array(P.filter(ImageFilter.GaussianBlur(1.2))).astype(float)/255
A=np.array(im).astype(float);R,G,B=A[:,:,0],A[:,:,1],A[:,:,2];lum=(R+G+B)/3
tree=nd.binary_dilation((G>R+6)&(lum<125),iterations=1)
road=np.array([196,150,96.]);snowroad=np.array([168,150,128.])
col=np.where((lum>175)[:,:,None],snowroad,road)
w=(P*(~tree))[:,:,None]*.8
noise=(np.random.RandomState(3).rand(*R.shape)[:,:,None]-.5)*20
A[:,:,:3]=A[:,:,:3]*(1-w)+(col+noise)*w
im=Image.fromarray(A.clip(0,255).astype('uint8'),'RGBA')
sh=Image.new('RGBA',v.size,(90,110,130,0));sh.putalpha(Image.fromarray((nd.binary_dilation(k,iterations=2)*70).astype('uint8')).filter(ImageFilter.GaussianBlur(2)))
im.alpha_composite(sh,(404,212));im.paste(fz,(402,206),m)
im.save('/tmp/basemod.png')
pp=Image.open('/tmp/paper.png').convert('RGBA');pp.alpha_composite(im);pp.convert('RGB').save('/tmp/mapfull2.png')
pp.convert('RGB').crop((250,180,600,500)).resize((700,640),Image.NEAREST).save('/tmp/nw2.png')
