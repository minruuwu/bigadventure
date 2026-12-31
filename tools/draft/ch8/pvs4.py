from pvs2 import *
S=lambda t,P,ph=0:math.sin(2*math.pi*(t/P+ph))
OW,OH=70,72;OX,OY=24,36;CX,CY,R=11,2.5,10                   # 日蝕圓心（史萊姆座標）、半徑
ARM=[(-90,17,.0),(0,14,.3),(90,10.5,.55),(180,14,.8)]          # 十字光焰：角度, 長度, 相位
SUB=[(-45,6.5,.15),(-135,6,.4),(45,6,.65),(135,6,.9)]        # 斜向短焰
def eclipse(t):                                            # 獨立圖層：不跟身體縮放
  o=Image.new('RGBA',(OW,OH));px=o.load()
  def put(x,y,c,a=255):
    x,y=int(round(x))+OX,int(round(y))+OY
    if 0<=x<OW and 0<=y<OH:px[x,y]=tuple(c)+(a,)
  D={}
  for L,w0,arr in((1,3.4,ARM),(0,2.4,SUB)):
    for an,ln,ph in arr:
      a=math.radians(an);l=ln*(1+.14*S(t,1040,ph)+.10*S(t,780,ph*3))
      for i in range(90):
        u=i/89;r=R-1+(l+1)*u;sw=(1.5 if L else 1)*u**1.3*math.sin(2*math.pi*(1.1*u-t/1040-ph))
        x=CX+math.cos(a)*r-math.sin(a)*sw;y=CY+math.sin(a)*r+math.cos(a)*sw;w=w0*(1-u)**1.25+.3
        for i2 in range(-4,5):
          for j2 in range(-4,5):
            X,Y=round(x)+i2,round(y)+j2;d=math.hypot(X-x,Y-y)
            if d<=w:
              k=(1-d/(w+.01))*.75+(1-u)*.45
              if k>D.get((X,Y),-1):D[X,Y]=k
  for (x,y),k in D.items():put(x,y,(92,38,176) if k<.34 else (142,72,232) if k<.62 else (198,142,255) if k<.86 else (244,232,255))
  for y in range(-14,20):
    for x in range(-8,30):
      d=math.hypot(x-CX,y-CY);an=math.atan2(y-CY,x-CX);hot=max(0,1-abs((an-2*math.pi*t/3120+math.pi)%(2*math.pi)-math.pi)/.8)
      if d<R-.9:put(x,y,(5,3,10))
      elif d<R+.55:put(x,y,mix((200,156,250),(255,252,255),.3+.7*hot))
      elif d<R+1.5+.9*max(0,math.sin(an*8-2*math.pi*t/2080)) and (x,y) not in D:put(x,y,(116,58,204))
  for j in range(7):                                       # 飛散的光屑
    q=random.Random(j*19+3);P=q.choice((1560,2080));u=(t/P+q.random())%1;a=q.uniform(-math.pi,.3);r=R+2+u*13
    if u<.8:put(CX+math.cos(a)*r,CY+math.sin(a)*r-u*3,(206,160,255) if u<.4 else (112,54,196))
  return o
GY=OY+H0+13                                                # 地面；身體離地約 12 格
def fr(t,Z=8):
  z=Image.new('RGBA',(OW*Z,OH*Z),BG);f=round(1.6*S(t,3120))    # 整隻一起飄（整格移動，日蝕不縮放）
  sh=Image.new('RGBA',(OW,OH))
  for x in range(-9,10):
    for y in range(-2,3):
      if (x/(9-.5*f))**2+(y/2.2)**2<=1:sh.putpixel((OX+W0//2+x,GY+y),(14,10,24,120))
  z.alpha_composite(sh.resize(z.size,0))
  e0=eclipse(t);e=Image.new('RGBA',(OW,OH));e.paste(e0,(0,f));e=e.resize(z.size,0)
  g=e.getchannel('A').filter(ImageFilter.GaussianBlur(20)).point(lambda v:int(v*(.5+.1*S(t,1040))));z.alpha_composite(Image.merge('RGBA',[Image.new('L',z.size,c) for c in(112,52,204)]+[g]));z.alpha_composite(e)
  b=S(t,1560);w,h=round(W0*Z*(1-b*.03)),round(H0*Z*(1+b*.05));i=spr(t,'white').resize((w,h),0)     # 只有身體彈動
  z.alpha_composite(i,(OX*Z+W0*Z//2-w//2,(OY+f)*Z+H0*Z//2-h//2));return z.convert('RGB')
if __name__=='__main__':
  F=[fr(t) for t in range(0,TT,130)];P=F[0].quantize(230);G=[q.quantize(palette=P,dither=0) for q in F]
  G[0].save('深淵史萊姆_動態預覽.gif',save_all=True,append_images=G[1:],duration=130,loop=0)
  z=Image.new('RGB',(OW*8*3,OH*8))
  for n,k in enumerate((3,8,20)):z.paste(F[k],(n*OW*8,0))
  z.save('zs4.png')
