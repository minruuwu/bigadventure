from PIL import Image,ImageFilter
import math
F0=Image.open('baal_final.png').convert('RGBA');Hn=Image.open('baal_horns.png').convert('RGBA');W,H=F0.size
hp=[(x,y) for y in range(H) for x in range(W) if Hn.getpixel((x,y))[3] and Hn.getpixel((x,y))==F0.getpixel((x,y)) and Hn.getpixel((x,y))[0]>45]
CX,CY=75,68
lp=lambda a,b,k:tuple(int(a[i]+(b[i]-a[i])*max(0,min(1,k))) for i in range(3))
# ---- 咒文：胸口邪眼法印＋四肢鋸齒咒紋（不用字母狀的符號）
EYE=[(".....","#","......"),(".....","#","......"),("...#.","#",".#...."),("..#..",".","..##.."),(".#..#","#","#...#."),("#..#.","#",".#...#"),(".#..#","#","#...#."),("..#..",".","..##.."),("...#.","#",".#...."),(".....","#","......"),("....#",".","#....."),(".....","#","......")]   # 左半 5 格、中軸 x=67、右半 6 格（側身透視）
rp=[];seen=set()
def put(x,y,ph,dark=26):
  if not(0<=x<W and 0<=y<H) or (x,y) in seen:return
  c=F0.getpixel((x,y))
  if c[3] and c[0]>c[1]*1.7 and c[0]>=dark and c[2]<90:rp.append((x,y,ph));seen.add((x,y))
for j,row in enumerate(EYE):
  for i,ch in enumerate(''.join(row)):
    if ch=='#':
      x,y=62+i,68+j
      if y<69:continue            # 不壓到下巴
      rp.append((x,y,0));seen.add((x,y))
def zig(x0,y0,x1,y1,n,amp,ph):          # 繞著手臂／腿的鋸齒帶，兩側各有斷點
  dx,dy=(x1-x0)/n,(y1-y0)/n;l=math.hypot(dx,dy);nx,ny=-dy/l,dx/l;P=[]
  for i in range(n+1):
    s=amp if i%2 else -amp;P.append((x0+dx*i+nx*s,y0+dy*i+ny*s))
  for (ax,ay),(bx,by) in zip(P,P[1:]):
    m=int(max(abs(bx-ax),abs(by-ay))*2)+1
    for k in range(m+1):put(round(ax+(bx-ax)*k/m),round(ay+(by-ay)*k/m),ph)
zig(96,71,103,83,3,2.6,.3)
zig(55,70,53,84,4,2.2,.3)
rp=[p for p in rp if not(p[2]==.3 and 57<=p[0]<=66)];seen={(p[0],p[1]) for p in rp}   # 不要跑到胸口
zig(100,59,104,71,3,2.4,.36)
zig(44,59,49,70,3,2.2,.36)
zig(53,106,63,108,3,2.2,.6)
zig(79,104,92,107,4,2.4,.6)
zig(98,99,113,106,5,2.6,.72)
print(len(hp),len(rp))
edge={}
for x,y,ph in rp:
  for a,b in((1,0),(-1,0),(0,1),(0,-1)):
    X,Y=x+a,y+b
    if (X,Y) not in seen and F0.getpixel((X,Y))[0]>50 and F0.getpixel((X,Y))[0]>F0.getpixel((X,Y))[1]*1.7:edge[(X,Y)]=1
L=118;T=3120
import random
_n={}
def nz(ix,iy,s):
  k=(ix,iy,s)
  if k not in _n:_n[k]=random.Random(ix*7349+iy*911+s*131).random()
  return _n[k]
def noise(x,y,s,py):                       # 垂直方向每 py 格循環，動畫才接得起來
  ix,iy=math.floor(x),math.floor(y);fx,fy=x-ix,y-iy;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy)
  g=lambda a,b:nz(a,b%py,s)
  return (g(ix,iy)*(1-fx)+g(ix+1,iy)*fx)*(1-fy)+(g(ix,iy+1)*(1-fx)+g(ix+1,iy+1)*fx)*fy
FL=[(34,87,-1,1),(124,87,1,2)]             # 左下手、右下手的掌心
def flame(im,gl,t,front):
  px=im.load();gp=gl.load()
  for cx,cy,sd,sx in FL:
    for y in range(cy-25,cy+3):
      v=(cy-y)/25                            # 0 底 → 1 頂
      half=(7.6*math.sin(math.pi*min(1,(v+.16)*.62+.12))**.9)*(1-max(0,v-.35)*1.15)
      sway=2.0*v*math.sin(2*math.pi*t/1560+sx*2-v*3)+sd*v*1.2
      for x in range(cx-10,cx+11):
        n=noise(x*.30+sx*9,y*.20+t/1040*4,sx,12)*.65+noise(x*.6,y*.42+t/1040*8,sx+5,24)*.35
        d=1-abs(x-cx-sway)/max(.6,half)
        k=d+(n-.5)*1.5-v*.35
        if v<0:k-=.25
        if k<=.12:continue
        if front:                              # 掌心的火種
          e=math.hypot(x-cx,(y-cy+4)*.85)+(n-.5)*2.2
          if e>2.9:continue
          px[x,y]=((255,150,96) if e<.9 else (244,52,32) if e<1.9 else (150,10,16))+(255,);gp[x,y]=(255,40,26,220);continue
        if k<.24:c=(128,8,14);g=130
        elif k<.42:c=(232,34,26);g=200
        elif k<.54:c=(92,6,12);g=70
        else:c=(12,3,8);g=30
        if 0<=x<W and 0<=y<H:px[x,y]=c+(255,);gp[x,y]=(255,30,24,g)
    for i in range(5):                       # 火星
      r=random.Random(i*37+sx);u=((t/3120)*2+r.random())%1;x=round(cx+r.uniform(-6,6)+2*math.sin(u*6+i));y=round(cy-14-u*18)
      if u<.85 and 0<=x<W:px[x,y]=((255,70,40) if u<.4 else (150,14,18))+(255,);gp[x,y]=(255,30,24,140)
def fr(t,rage=0):
  q=F0.copy();gl=Image.new('RGBA',(W,H));gp=gl.load()
  s=2*math.pi*t/T
  for x,y in hp:                              # 大刺：紅光由根往尖端流
    r=math.hypot(x-CX,y-CY);w=math.sin(s*2-r*.13);k=max(0,w)**1.6*.85+.12+rage*.25
    c=q.getpixel((x,y));sh=c[0]/160
    q.putpixel((x,y),lp(c,(255,int(22+75*max(0,w)**5),int(20+45*max(0,w)**5)),k*(1.05-sh*.35))+(255,));gp[x,y]=(255,20,20,int(235*min(1,k)))
  for x,y in edge:
    c=q.getpixel((x,y));q.putpixel((x,y),(int(c[0]*.52),int(c[1]*.5),int(c[2]*.55),255))
  for x,y,ph in rp:                           # 咒文：刻痕＋亮光
    k=.12+.88*max(0,math.sin(s*2-ph*6.2))**1.3
    q.putpixel((x,y),lp((34,2,8),(255,60,34),k*1.5) if k<.66 else lp((255,60,34),(255,214,176),(k-.66)*3)+(255,));gp[x,y]=(255,40,24,int(235*k))
  shut=4300<=t%6240<4550
  for x in (62,70):q.putpixel((x,51),(58,8,14,255) if shut else (255,190,70,255))
  if not shut:
    for x in (62,70):gp[x,51]=(255,150,40,150)
  p=.5+.5*math.sin(s*3)
  for y in range(56,66):                       # 喉嚨
    for x in range(62,76):
      c=q.getpixel((x,y))
      if c[0]>180 and c[1]<70:q.putpixel((x,y),lp(c,(255,120,40),p*.6)+(255,))
  # 尾巴
  o=q.copy();mv=[]
  for x in range(114,146):
    d=round(2.4*((x-113)/24)**1.2*math.sin(s))
    for y in range(95,L):
      for im,ly in((q,0),):
        c=q.getpixel((x,y))
        if c[3] and x>=118 or c[3] and y<112:
          o.putpixel((x,y),(0,0,0,0));mv.append((x,y+d,c))
  for x,y,c in mv:o.putpixel((x,min(H-1,y)),c)
  bk=Image.new('RGBA',(W,H));g2=Image.new('RGBA',(W,H));flame(bk,g2,t,False);bk.alpha_composite(o)
  ff=Image.new('RGBA',(W,H));flame(ff,g2,t,True);bk.alpha_composite(ff);o=bk
  dy=1 if (t//780)%2 else 0
  z=Image.new('RGBA',(W,H+2),(58,54,70,255));b=Image.new('RGBA',(W,H+2))
  h1=gl.filter(ImageFilter.GaussianBlur(3.2));h2=gl.filter(ImageFilter.GaussianBlur(1.2))
  def bright(im,k):a=im.getchannel('A').point(lambda v:int(min(255,v*k)));r=Image.new('RGB',im.size,(255,18,20));r.putalpha(a);return r
  z.alpha_composite(bright(h1,2.0).crop((0,0,W,H)),(0,dy))
  z.alpha_composite(bright(g2.filter(ImageFilter.GaussianBlur(3)),1.15).crop((0,0,W,H)),(0,dy))
  b.alpha_composite(o.crop((0,L,W,H)),(0,L));b.alpha_composite(o.crop((0,0,W,L)),(0,dy));z.alpha_composite(b)
  z.alpha_composite(bright(h2,.55),(0,dy))
  return z.convert('RGB')
if __name__=='__main__':
  N=[fr(t).crop((8,4,150,H+1)).resize((142*5,(H-3)*5),0) for t in range(0,6240,130)]
  p=Image.new('RGB',(710,(H-3)*5*2));p.paste(N[5],(0,0));p.paste(N[9],(0,(H-3)*5));p=p.quantize(255)
  Q=[f.quantize(palette=p,dither=0) for f in N]
  Q[0].save('巴爾_動態預覽.gif',save_all=True,append_images=Q[1:],duration=130,loop=0)
  z=Image.new('RGB',(1420,(H-3)*5));z.paste(N[4],(0,0));z.paste(N[9],(710,0));z.save('z.png')
