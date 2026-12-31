from PIL import Image,ImageFilter
import math,random
s0=Image.open('slime_base.png').convert('RGBA');W0,H0=s0.size;TT=6240;BG=(58,54,70,255)
cl=lambda v:max(0,min(1,v))
def mix(a,b,t):t=cl(t);return tuple(int(a[i]+(b[i]-a[i])*t) for i in range(3))
REF={'E':(155,72,97),'B':(218,138,160),'A':(177,99,123),'D':(124,61,80),'F':(225,226,225),'G':(19,18,17)}
def cls(c):return min(REF,key=lambda k:sum((c[i]-REF[k][i])**2 for i in range(3)))
CL={(x,y):cls(s0.getpixel((x,y))) for y in range(H0) for x in range(W0) if s0.getpixel((x,y))[3]}
CL[6,7]='G'                                               # 左眼最上面一格（原圖是半階色），兩眼都是三格
r=random.Random(5)
INN=[q for q,k in CL.items() if k in'AD']
ST=[];
for q in r.sample(INN,len(INN)):
  if all(abs(q[0]-a[0])+abs(q[1]-a[1])>2 for a in ST) and not(5<=q[0]<=7 and 6<=q[1]<=10) and not(10<=q[0]<=12 and 6<=q[1]<=10):ST.append(q)
ST=[(q,r.random(),r.choice((1040,1560,2080,3120)),r.choice((.55,.8,1))) for q in ST[:19]]
PAL={'black':dict(E=(66,42,128),B=(150,112,226),A=(72,52,136),D=(42,28,90),n1=(112,66,178),n2=(60,60,150),eye=(8,6,14)),
     'white':dict(E=(62,38,124),B=(146,104,226),A=(34,24,74),D=(14,9,34),n1=(92,44,148),n2=(30,34,104),eye=(250,246,255))}
def spr(t,v):
  P=PAL[v];o=Image.new('RGBA',(W0,H0));q0=2*math.pi*t/TT
  for (x,y),k in CL.items():
    if k in'AD':
      n=math.sin(x*.42+y*.3+q0)+math.sin(x*.23-y*.55-2*q0);c=mix(P[k],P['n1'],(n-.5)*.62*(1 if k=='A' else .6));c=mix(c,P['n2'],(-n-.7)*.6)
    elif k=='G':c=P['eye']
    elif k=='F':c=(240,234,255)
    else:c=mix(P[k],(214,180,255),.35*max(0,math.sin((x+y)*.3-q0*2))) if k=='B' else P[k]
    o.putpixel((x,y),c+(255,))
  for (x,y),p,per,m in ST:
    k=(.5+.5*math.sin(2*math.pi*(t/per+p)))*m;c=o.getpixel((x,y))
    o.putpixel((x,y),mix(c,(244,238,255),.18+.8*k)+(255,))
  return o
def sq(i,t):                                               # 遊戲裡史萊姆的彈動
  b=math.sin(2*math.pi*t/1560);return i.resize((round(i.width*8*(1-b*.03)),round(i.height*8*(1+b*.05))),0)
def fr(t):
  z=Image.new('RGBA',(760,230),BG)
  for n,i in enumerate((s0,spr(t,'black'),spr(t,'white'))):
    i=sq(i,t);x=135+n*245-i.width//2;y=190-i.height
    if n:
      l=Image.new('RGBA',z.size);l.paste(i,(x,y));g=l.getchannel('A').filter(ImageFilter.GaussianBlur(14)).point(lambda v:int(v*.42));z.alpha_composite(Image.merge('RGBA',[Image.new('L',z.size,c) for c in(112,52,204)]+[g]))
    z.alpha_composite(i,(x,y))
  return z.convert('RGB')
if __name__=='__main__':
  F=[fr(t) for t in range(0,TT,130)];P=F[0].quantize(220);G=[q.quantize(palette=P,dither=0) for q in F]
  G[0].save('深淵史萊姆_星空版.gif',save_all=True,append_images=G[1:],duration=130,loop=0)
  z=Image.new('RGB',(760,460));z.paste(F[0],(0,0));z.paste(F[19],(0,230));z.save('zs2.png')
