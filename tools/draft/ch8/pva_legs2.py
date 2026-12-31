# 真身腿部定案（2026-12-31）：在 abaddon_leg14 上再拉長 16 格（共比原圖長 30 格），膝蓋以下改成跟手臂一樣的灰、蹄子改成三前一後的腳爪
from PIL import Image
import random,math
SRC='abaddon_leg14.png'
RAMP=[(16,10,23),(34,26,43),(53,46,60),(73,69,79),(92,90,95),(112,111,113)]      # 手臂的灰再壓暗兩成
BONE=[(36,31,38),(60,55,58),(78,75,71),(106,103,94)]     # 角的顏色，壓暗
def feet(o):
  q=o.load();B=o.height-1-3                              # 腳底基準
  for y in range(B-9,o.height):                          # 拿掉蹄子
    for x in range(30,96):q[x,y]=(0,0,0,0)
  # (腳掌中心, 半寬, [(趾中心x,y, 爪尖x,y)])：外趾、內趾、中趾；三根爪都朝外側斜
  for cx,hw,toes,dk in((43,8.5,[(35.5,B-4,30.5,B+2),(49.5,B-4,47.2,B+2.2),(42.3,B-3,37.8,B+3)],0),(80,8.5,[(87.5,B-4,92.5,B+2),(73.5,B-4,75.8,B+2.2),(80.7,B-3,85.2,B+3)],1)):
    def blob(x0,y0,rx,ry,base,soft=0):
      for y in range(int(y0-ry)-2,int(y0+ry)+3):
        for x in range(int(x0-rx)-2,int(x0+rx)+3):
          d=math.hypot((x-x0)/rx,(y-y0)/ry)
          if d>1.0+1/min(rx,ry)*.9 or y>=o.height:continue
          if soft and y<y0-1 and q[x,y][3] and q[x,y][:3] in RAMP[1:] and(d>1 or (x+y)%2 or y<y0-3):continue      # 腳背跟小腿接在一起，不畫線
          if d>1:
            if not soft and q[x,y][3]:                   # 指節不描黑框：跟腳背用過渡色接，只有趾縫下半留暗
              if q[x,y][:3] in RAMP[1:]:q[x,y]=RAMP[2 if y<y0 else 1]+(255,)
            else:q[x,y]=(8,5,12,255)
            continue
          v=base-dk*.5-1.5*d*d-1.5*(y-y0)/ry+.5*(x0-x)/rx
          q[x,y]=RAMP[max(1,min(5,round(v)))]+(255,)
    def claw(x0,y0,x1,y1,sg,w0=2.1,dim=0):
      C={};N={}
      for k in range(41):                                # 爪：根粗尖細、彎向外
        u=k/40;x=(1-u)**2*x0+2*u*(1-u)*(x0+(x1-x0)*.8)+u*u*x1;y=y0+(y1-y0)*u;w=w0*(1-u)**.7+.3
        for Y in range(int(y)-3,int(y)+4):
          for X in range(int(x)-3,int(x)+4):
            d=math.hypot(X-x,Y-y)
            if d<=w and d/w<N.get((X,Y),9):              # 沿爪子的弧線分兩面：上（外）側亮、一路亮到爪尖，下（內）側暗
              N[X,Y]=d/w;tx=2*(1-u)*(x1-x0)*.8+2*u*(x1-x0)*.2;ty=y1-y0;l=math.hypot(tx,ty)
              e=((X-x)*sg*ty-(Y-y)*sg*tx)/l              # 正＝上側
              C[X,Y]=(3 if e>-.25 or u>.88 else 1 if e>-1.2 else 0)
      for (X,Y) in list(C):
        for a,b in((1,0),(-1,0),(0,1)):
          Q=(X+a,Y+b)
          if Q not in C and Q[1]<o.height:q[Q]=RAMP[1]+(255,) if q[Q][:3] in RAMP[1:] and q[Q][3] else (8,5,12,255)
      for (X,Y),v in C.items():
        if Y<o.height:q[X,Y]=BONE[max(0,v-dim)]+(255,)
    sg=-1 if cx<62 else 1
    claw(cx-sg*7,B-9,cx-sg*13.5,B-2.5,-sg,1.9,1)         # 後爪：從腳跟內側往後下方伸，在後面所以暗一階
    blob(cx-sg*6,B-9.5,3,3,3.4,1)
    blob(cx+sg*.5,B-9,hw+.5,5.5,3.9,1)
    for tx in(-3,0,3):                                   # 腳背的筋
      for y in range(B-12,B-6):
        X=int(cx+tx*(1+(y-B+12)*.09));q[X,y]=RAMP[2 if tx else 3]+(255,);q[X+1,y]=RAMP[4-dk]+(255,)
    for x0,y0,x1,y1 in toes:
      x0+=sg;x1+=sg                                      # 三根前爪整組往外擴 1 格
      blob(x0,y0-1.5,3.4,3.4,4.6);claw(x0,y0,x1,y1,sg)
def make(n,cut):
  im=Image.open(SRC).convert('RGBA');W,H=im.size
  for q in((57,97),(68,97),(62,101)):im.putpixel(q,(0,0,0,255))
  a=round(n*.45);b=n-a                                  # 大腿、小腿各分到的列數
  rows=[83+i*21/(21+a) for i in range(21+a)]+[104+i*20/(20+b) for i in range(20+b)]+list(range(124,H))
  o=Image.new('RGBA',(W,H+n));p=im.load();q=o.load()
  leg=lambda x,y:y>=83 and(y>=107 or 35<=x<=90)
  for y in range(H):
    for x in range(W):
      if not leg(x,y):q[x,y]=p[x,y]
  L={}
  for i,sy in enumerate(rows):
    for x in range(W):
      if leg(x,int(sy)) and p[x,int(sy)][3]:q[x,83+i]=p[x,int(sy)];L[x,83+i]=sy
  if cut is None:return o
  R=random.Random(11)
  jag={}
  for x in range(30,96):jag[x]=(0,0,2,4,4,2,0,2,2,6,4,2)[(x//2*2-30)//2%12]      # 黑毛往下蓋的尖尖
  ys=sorted({y for _,y in L})
  dash=set()
  for _ in range(170):                                   # 短毛筆觸：往下 2~3 格
    x,y=R.randrange(32,94),R.choice(ys);d=R.choice((0,0,1))*(-1 if x<62 else 1)
    for k in range(R.choice((2,3,3))):dash.add((x+(d if k==2 else 0),y+k))
  for y in ys:
    xs=[x for x in range(W) if (x,y) in L];seg=[]
    for x in xs:
      if seg and x==seg[-1][-1]+1:seg[-1].append(x)
      else:seg.append([x])
    if len(seg)==1:                                      # 兩腿還連著：從胯下中線切開
      seg=[[x for x in xs if x<=57],[x for x in xs if x>=67]]
    for s in seg:
      if len(s)<6 or(s[0]>56 and s[-1]<68):continue
      l,r=s[0],s[-1];m=(l+r)/2;h=(r-l)/2;left=m<62
      for x in s:
        sy=L[x,y]
        
        nx=(x-m)/h
        e=(y//2*2)-(83+round((cut-83)*(1+n*.45/21)))-jag[x]      # 接縫：2x2 的方塊階梯，再隔一格散幾塊，不用細線
        if e<0 and not(-4<=e and (x//2*7+y//2*5)%6==0):continue
        if e<2:q[x,y]=RAMP[1 if e<0 or (x//2+y//2)%2 else 2]+(255,);continue
        if not all((x+i,y+j) in L for i,j in((1,0),(-1,0),(0,1))):q[x,y]=(8,5,12,255);continue
        v=4.7-3.4*abs(nx+(.18 if left else .1))**1.5-(0 if left else .55)
        v+=.7*math.exp(-((sy-(101 if left else 99))/6)**2)-.9*math.exp(-((sy-108.5)/2.5)**2)     # 膝蓋亮、膝下收暗
        v+=.8*math.exp(-((nx+.35)/.2)**2)*(1 if sy>104 else 0)-1.1*math.exp(-((nx-.12)/.14)**2)*(1 if 106<sy<121 else 0)+.5*math.exp(-((nx-.42)/.18)**2)   # 小腿的肌肉線條
        if (x,y) in dash:v-=1.7
        elif (x-1,y) in dash:v+=.4
        q[x,y]=RAMP[max(0,min(5,round(v)))]+(255,)
  feet(o)
  return o
if __name__=='__main__':make(16,102).save('abaddon_leg30.png')
