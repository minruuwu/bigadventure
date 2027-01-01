from PIL import Image
import math
RAMP=[(16,10,23),(34,26,43),(53,46,60),(73,69,79),(92,90,95),(112,111,113)];BONE=[(36,31,38),(60,55,58),(78,75,71),(106,103,94)]
s=Image.open('/home/claude/bigadventure/tools/draft/ch8/abaddon_leg30.png').convert('RGBA');W,H=s.size;H2=162
o=Image.new('RGBA',(W,H2));o.paste(s.crop((0,0,W,131)),(0,0));q=o.load()
for y in range(125,H2):
  for x in range(28,100):
    if y>=131:q[x,y]=(0,0,0,0)
def foot(cx,sg,dk):   # cx 腳踝中心；sg 外側方向；腳背自然下垂、腳尖朝下微收
  col={}
  def cap(x0,y0,x1,y1,r0,r1,base,pal=RAMP,z=0):
    for y in range(int(min(y0,y1)-r0-2),int(max(y0,y1)+r0+3)):
      for x in range(int(min(x0,x1)-r0-3),int(max(x0,x1)+r0+4)):
        dx,dy=x1-x0,y1-y0;u=max(0,min(1,((x-x0)*dx+(y-y0)*dy)/(dx*dx+dy*dy)));px,py=x0+dx*u,y0+dy*u;r=r0+(r1-r0)*u;d=math.hypot(x-px,y-py)
        if d<=r+.25 and 124<y<H2-1:
          n=(x-px)/max(r,.8);v=base-dk*.5-1.7*(n+.3)**2-(.9*u if pal is RAMP else -.4*u);col[x,y]=pal[max(0 if pal is BONE else 1,min(len(pal)-1,round(v)))]
  def claw(x0,y0,L,bend,w):
    for k in range(40):
      u=k/39;x=x0+bend*u*u;y=y0+L*u;r=w*(1-u)**.75+.35
      for X in range(int(x-r-1),int(x+r+2)):
        if abs(X-x)<=r:col[X,int(round(y))]=BONE[max(0,(3 if X-x<r*.25 else 1)-dk)]
  claw(cx-sg*6.2,137,9,-sg*1.8,1.9);cap(cx-sg*4.5,130,cx-sg*6,137,3,2.2,3.0)     # 後趾
  cap(cx,126,cx+sg*.5,139,6.6,6.2,4.6)                                            # 腳背
  for tx,ty,tx2,ty2,b,L,bd in((5.2,139,7.6,147,3.9,10,1.6),(-4.2,139,-4.6,147,3.9,10,-.6),(.6,140,1.6,150,4.7,11,.5)):
    claw(cx+sg*tx2,ty2,L,sg*bd,2.1);cap(cx+sg*tx,ty,cx+sg*tx2,ty2,3.1,2.3,b)
  for (x,y) in list(col):
    for a,b in((1,0),(-1,0),(0,1)):
      if (x+a,y+b) not in col and y+b>130 and y+b<H2 and not(y<134 and q[x+a,y+b][3]):q[x+a,y+b]=(8,5,12,255)
  for (x,y),c in col.items():
    if y>=131:q[x,y]=c+(255,)
  for y in range(137,148):                                                        # 趾縫
    for tx in(-1.8,3.3):
      X=int(round(cx+sg*tx*(1+(y-137)*.03)))
      if y>140:q[X,y]=(16,10,23,255)
      else:q[X,y]=RAMP[2]+(255,)
foot(45,-1,0);foot(79,1,1)
o.save('/tmp/ab/abaddon_leg30.png')
b=Image.new('RGBA',(90,80),(90,90,120,255));b.alpha_composite(o.crop((20,82,110,162)));b.resize((900,800),0).save('/tmp/w/legs2.png')
