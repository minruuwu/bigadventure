from PIL import Image,ImageDraw
import math,colorsys
A=Image.open('/mnt/user-data/uploads/aa06f1b3-image.png').convert('RGBA');B0=Image.open('/mnt/user-data/uploads/778c64c2-image.png').convert('RGBA')
# 第二張比較亮：壓成第一張的色調
B=B0.copy()
for y in range(104):
  for x in range(104):
    r,g,b,a=B0.getpixel((x,y))
    if a:
      h,s,v=colorsys.rgb_to_hsv(r/255,g/255,b/255)
      if r>g*1.7: s*=.93;v*=.80;h=(h if h<.5 else h-1)*.35 % 1
      elif r>g*1.15: s*=.8;v*=.80
      B.putpixel((x,y),tuple(round(k*255) for k in colorsys.hsv_to_rgb(h,s,v))+(255,))
import sys
DEG=float(sys.argv[3]) if len(sys.argv)>3 else 45
MODE=sys.argv[1] if len(sys.argv)>1 else 'A'
S3=Image.open('/mnt/user-data/uploads/2142a8f3-image.png').convert('RGBA')
W,H=152,136;OX,OY=24,32
C=Image.new('RGBA',(W,H))
def P(x,y,c):
  X,Y=x+OX,y+OY
  if 0<=X<W and 0<=Y<H:C.putpixel((X,Y),c)
lim={26:10,27:10,28:9,29:8,30:7,31:6}
def drop(x,y):
  if x<=21 and y<=17:return 1                                   # 斧
  if 18<=y<=37 and x<=(11 if y<26 else lim.get(y,5)):return 1    # 握斧的手
  if 43<=y<=60 and x<=10:return 1                                # 左下手
  if y>=69 and x<=9:return 1                                     # 尾巴
  if 61<=y<=68 and x<=8:return 1
  if 76<=x and y<=15:return 1                                    # 右上張開的手
  if 39<=x<=60 and y<=10:return 1
  if 19<=x<=38 and y<=(20 if x>=32 else 21):return 1
  if 19<=x<=27 and y<=24:return 1       # 右肩短刺的斷根
  if 28<=x<=31 and y<=22:return 1
  return 0
BK=(12,4,4,255)
# ---- 背刺（先畫，在身體後面）
def spike(pts,w0):
  import itertools
  seg=[];tot=sum(math.dist(a,b) for a,b in zip(pts,pts[1:]));d=0
  for a,b in zip(pts,pts[1:]):
    L=math.dist(a,b);n=int(L*3)
    for i in range(n):
      u=i/n;seg.append((a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,(d+L*u)/tot))
    d+=L
  for ps in (0,1):
    for x,y,u in seg:
      w=w0*(1-u*.88)+(1.0 if ps==0 else 0)
      for k in range(int(-w-1),int(w+2)):
        if abs(k)<=w:
          c=BK if ps==0 else ((128,112,94,255) if k<-w*.1 and u>.12 else (92,76,66,255) if k<w*.45 else (54,40,38,255))
          P(round(x+k),round(y),c)
HX=1
HDY=int(sys.argv[2]) if len(sys.argv)>2 else 15
def horn(ptsF,w0):
  # ptsF：翻轉後座標（根→尖），照使用者畫的藍線
  pts=[(127-8-x,y-32+HDY) for x,y in ptsF];seg=[];tot=sum(math.dist(a,b) for a,b in zip(pts,pts[1:]));d=0
  for a,b in zip(pts,pts[1:]):
    l=math.dist(a,b)
    for i in range(int(l*4)):
      u=i/(l*4);seg.append((a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,(d+l*u)/tot))
    d+=l
  px={}
  for x,y,u in seg:
    w=w0*(1-u)**.8+.55
    for yy in range(int(y-w-2),int(y+w+3)):
      for xx in range(int(x-w-2),int(x+w+3)):
        r=math.hypot(xx-x,yy-y)
        if r<=w+1.05:
          s=((xx-x)*.75-(yy-y)*.65)/max(w,.6)      # 光從（翻轉後的）左上來
          k=(0 if r>w else 1,s,u)
          o=px.get((xx,yy))
          if o is None or k[0]>o[0] or (k[0]==o[0] and r/w<o[3]):px[(xx,yy)]=(k[0],s,u,r/w)
  for (x,y),(i,s,u,_) in px.items():
    if not i:c=BK
    else:
      c=(150,128,106,255) if s>.35 else (110,90,76,255) if s>-.3 else (66,50,46,255)
      ring=int(u*tot/3.2)%2                          # 角的橫紋
      if ring and u<.7:c=tuple(int(v*.8) for v in c[:3])+(255,)
      if u>.82:c=tuple(min(255,int(v*1.1)) for v in c[:3])+(255,)
    P(x,y,c)
def horns():
  horn([(52.0, 66.0), (39.9, 66.1), (32.5, 59.5), (25.3, 56.0), (25.0, 47.3), (21.2, 36.6), (10.8, 24.7)],3.12)
  horn([(67.0, 66.0), (87.5, 64.9), (101.6, 58.9), (113.6, 58.0), (112.8, 48.6), (122.1, 40.1), (136.6, 25.2)],3.60)
#      # 四根大刺：由脖子後面同一個中心放射（照使用者紅線，翻轉後座標，根→尖）
  horn([(57,65),(57.5,55),(57.5,46),(58,37),(59,29),(61,20)],2.5)
  horn([(52, 66), (47.5, 57), (45.0, 49.2), (41.3, 43.7), (44.6, 37.2), (46.4, 27.9), (44.3, 19.5)],2.6)   # 最左：逆時鐘 7 度
  horn([(67,68),(76,61),(85,52),(94,47.5),(90.5,40.5),(95,31),(101.5,15)],3.1)   # 右邊數來第二根：往下 5 格
  horn([(66, 65), (77, 58), (82, 49), (81, 40), (79, 30), (75, 17)],2.7)   # 右內側：在外側前面
def axe2(deg,px,py,part):   # 右手斧頭左右翻＋轉角度，放到另一隻手（畫在身體後面，拳頭另外疊上）
  L=Image.new('RGBA',(104,104))
  for y in range(104):
    for x in range(104):
      c=B.getpixel((x,y))
      if c[3] and ((part=='up' and y<=30 and x<=34) or (part=='low' and 41<=y<=49 and x<=bl2.get(y,17))):L.putpixel((x,y),c)
  # 拳頭遮住的那段柄補起來
  for y in (range(30,38) if part=='up' else range(37,43)):
    cx=20.5-(y-30)*.55
    for k in range(-2,3):
      if 0<=int(cx+k)<104:L.putpixel((int(cx+k),y),(12,4,4,255) if abs(k)==2 else (52,48,50,255))
  L=L.transpose(Image.FLIP_LEFT_RIGHT);ax,ay=103-17.5,36
  th=math.radians(deg)
  for Y in range(-OY,H-OY):
    for X in range(-OX,W-OX):
      dx,dy=X-px,Y-py
      sx=ax+dx*math.cos(th)+dy*math.sin(th);sy=ay-dx*math.sin(th)+dy*math.cos(th)
      from collections import Counter
      q=Counter()
      for i in (-.3,0,.3):
        for j in (-.3,0,.3):
          u,v=int(round(sx+i)),int(round(sy+j))
          c=L.getpixel((u,v)) if 0<=u<104 and 0<=v<104 else (0,0,0,0)
          q[c if c[3] else None]+=1
      if q[None]>=5:continue
      q.pop(None,None);P(X,Y,q.most_common(1)[0][0])
bl2={41:17,42:17,43:17,44:17,45:17,46:15,47:14,48:13,49:12}
def fan():
  for y in range(0,37):
    for x in range(15,75):
      c=S3.getpixel((x,y))
      if not c[3]:continue
      if 42<=x<=51 and y<=28 and not(x<=44 and y>=23):continue   # 使用者圈掉的中間短刺
      if x<=17 and y<=24:continue                     # 斧頭
      if x>=73 and y<=26:continue                     # 手
      if c[0]>c[1]*1.6 and c[0]>45:continue           # 紅色的頭
      if c[0]>40:c=(int(c[0]*.86),int(c[1]*.84),int(c[2]*.84),255)
      P(x+3,y-15,c)
if MODE=='B':
  spike([(39,22),(34,7),(38,-3),(31,-17)],2.9)        # 中間兩根加長、有轉折
  spike([(48,16),(46,0),(51,-11),(47,-27)],3.2)
HDY=0
if MODE=='C':horns()   # 最底層：在背刺、身體、武器後面
pass
for y in range(104):
  for x in range(104):
    c=A.getpixel((x,y))
    if c[3] and not drop(x,y):P(x,y,c)
# ---- 第二張的零件
bl={39:22,40:22,41:21,42:20,43:19,44:18}
for y in range(104):
  for x in range(104):
    c=B.getpixel((x,y))
    if not c[3]:continue
    if y<=30 and x<=34 or 31<=y<=49 and x<=(23 if y<39 else bl.get(y,17)):P(x-12,y-13,c)
    elif 56<=y<=73 and x<=23:P(x-13,y-13,c)
    elif y>=77 and x<=23 and not(x>=20 and y<=84):P(x-14,y-13,c)
# ---- 右上：缺口巨劍＋握拳
def poly(pts,fill):
  im=Image.new('L',(W,H));ImageDraw.Draw(im).polygon([(x+OX,y+OY) for x,y in pts],fill=255);return im
cx,cy=85,9;th=math.radians(62);ux,uy=math.cos(th),-math.sin(th);nx,ny=-uy*-1,ux   # u：劍尖方向
nx,ny=(math.sin(th),math.cos(th))
def L(u,v):return (cx+ux*u+nx*v,cy+uy*u+ny*v)
def fillq(test,col):
  for y in range(-OY,H-OY):
    for x in range(-OX,W-OX):
      dx,dy=x-cx,y-cy;u=dx*ux+dy*uy;v=dx*nx+dy*ny
      c=col(u,v) if test(u,v) else None
      if c:P(x,y,c)
def half(u):                                # 劍身：越往前越寬，刃側有缺口，劍尖斜切
  up=5.2+u*.035;lo=-4.2
  for a,b in((14,2.2),(22,2.8),(30,2.0)):
    if abs(u-a)<b:up-=(b-abs(u-a))*1.5
  if u>30:lo+=(u-30)*1.2
  return lo,up
def ins(u,v,m=0):
  if not(9-m<=u<=39+m):return False
  lo,up=half(min(39,max(9,u)));return lo-m<=v<=up+m
axe2(DEG,84.5,10,'up')
for y in range(41,50):
  for x in range(9,(18 if y>=41 else 16)):
    if x>bl2.get(y,17):continue
    c=B.getpixel((x,y))
    if c[3] and c[0]<=c[1]*1.5+14:
      if max(c[:3])>16:c=tuple(min(255,int(v*1.35)+6) for v in c[:3])+(255,)
      P(127-8-(x+17-HX),y+6-32,c)
# 拳頭：第二張握斧的手左右翻
for y in range(31,42):
  for x in range(11,24):
    c=B.getpixel((x,y))
    if c[3] and x<=(23 if y<39 else 22):P(79+(23-x),y-26,c)
Q=C.copy()
for y in range(34,44):
  for x in range(58,72):
    if C.getpixel((x,y))[3]==0:
      if any(C.getpixel((x+a,y+b))[3] and C.getpixel((x+a,y+b))[0]>45 for a,b in((1,0),(-1,0),(0,1),(0,-1))):Q.putpixel((x,y),BK)
C.paste(Q)
C.save('baal_raw.png')
F=C.transpose(Image.FLIP_LEFT_RIGHT);F.save('baal_%s.png'%MODE)
z=Image.new('RGBA',(W,H),(58,54,70,255));z.alpha_composite(F);z.resize((W*7,H*7),0).convert('RGB').save('z.png');print(F.getbbox())
