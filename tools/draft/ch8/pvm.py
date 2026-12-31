from PIL import Image
import math
s=Image.open('yanmeng.png').convert('RGBA');BG=(58,54,70,255);TT=8320;D=130
for q in((27,13),(30,14)):s.putpixel(q,(43,45,67,255))   # 臉上凹痕的黑點改成旁邊的深灰
clean=s.copy()
# 先把四顆眼睛挖掉補成翼膜底色，之後逐格重畫
DK=((14,16,28,255),(9,10,18,255))
for x0,y0,x1,y1 in((17,23,22,28),(43,22,46,26),(11,31,14,34),(50,27,53,30)):
  for y in range(y0,y1+1):
    for x in range(x0,x1+1):
      c=s.getpixel((x,y))
      if c[3] and max(c[:3])>95:clean.putpixel((x,y),DK[(x+y)%2])
TEETH=[(x,y) for y in range(26,36) for x in range(27,36) if s.getpixel((x,y))[3] and min(s.getpixel((x,y))[:3])>90]
leg=lambda x,y:y>=59 or(y>=40 and 25<=x<=38)
lo=Image.new('RGBA',s.size);up=Image.new('RGBA',s.size)
for y in range(64):
  for x in range(64):(lo if leg(x,y) else up).putpixel((x,y),clean.getpixel((x,y)))
# 眼睛：左上角, 大小, 視線表[(時間,dx,dy)], 眨眼時間
BIG=[".wwww.","wwwwww","wwwwwW","wwwwWW",".wWWW."];SML=[".www.","wwwwW",".wWW."]
TNY=[".ww.","wwww",".WW."]
EY=[((17,23),BIG,[(0,1,1),(1300,-1,0),(2500,0,1),(3400,1,0)],[900,3000,6900]),
    ((42,22),BIG,[(0,-1,0),(1700,1,1),(2900,0,0),(3500,-1,1)],[1950,6400]),
    ((10,31),SML,[(0,1,0),(1000,-1,0),(2300,1,0),(3300,0,0)],[1500,3900,7400]),
    ((49,27),SML,[(0,-1,0),(1500,0,0),(2700,1,0),(3600,-1,0)],[500,2700,7000]),
    ((5,26),TNY,[(0,-1,0),(1200,1,0),(2700,-1,0),(3700,1,0)],[2100,6700]),
    ((56,30),TNY,[(0,1,0),(900,-1,0),(2100,1,0),(3100,-1,0)],[1300,3600,7700])]
STARE=(4300,6200)                                         # 四顆眼睛一起盯向隊伍（左）
def eyes(o,t,f):
  for (x0,y0),sh,gz,bl in EY:
    big=sh is BIG;st=STARE[0]<=t<STARE[1]
    b=[t-k for k in bl if 0<=t-k<3*D];ph=int(b[0]//D) if b and not st else None      # 半闔→闔→半闔
    dx,dy=[(a,c) for k,a,c in gz if k<=t][-1] if t<STARE[0] else (-1,0) if st else (0,1) if t<7400 else gz[0][1:]
    h=len(sh);yy=y0+f+sway(x0)
    for j,r in enumerate(sh):
      for i,c in enumerate(r):
        if c=='.':continue
        if ph is not None and (j==0 or (ph==1)):
          if ph==1 and j!=h//2:continue
          col=(66,64,92,255) if ph==1 else (40,40,62,255)
        else:col=(248,226,178,255) if c=='w' else (206,176,122,255)
        if 0<=yy+j<64:o.putpixel((x0+i,yy+j),col)
    if ph==1:continue
    px=x0+((2 if dx>0 else 1) if sh is TNY else 2+dx);py=y0+1+(max(0,dy) if big else 0)      # 眼白至少留 1 格包住眼珠
    P=[(px,py),(px+1,py),(px,py+1),(px+1,py+1)] if big else [(px,py)]
    for x,y in P:o.putpixel((x,y+f+sway(x0)),(8,6,12,255))
    if big and st:o.putpixel((px,py+f+sway(x0)),(196,60,60,255)) if 0 else None
_t=0
def sway(x):
  a=math.sin(2*math.pi*_t/4160-.7)
  k=(15-x)/14 if x<15 else (x-49)/13 if x>49 else 0
  return round(1.6*a*max(0,k))
def fr(t):
  global _t;_t=t
  o=Image.new('RGBA',(64,64));f=1 if (t//1040)%2 else 0
  o.alpha_composite(lo)
  u=Image.new('RGBA',(64,64))
  tw=t in range(6500,6760) or t in range(6890,7020)       # 頭突然抽一下
  for y in range(64):
    for x in range(64):
      c=up.getpixel((x,y))
      if not c[3]:continue
      Y=y+f+sway(x);X=x
      if tw and y<=20 and 20<=x<=33:X=x-(2 if y<=12 else 1 if y<=17 else 0)
      if 0<=Y<64 and 0<=X<64:u.putpixel((X,Y),c)
  o.alpha_composite(u)
  if (t//520)%4 in(1,2):                                   # 胸口的肋骨牙齒往內咬 1 格
    for x,y in TEETH:
      X=x+(1 if x<=30 else -1);c=s.getpixel((x,y))
      if 28<=X<=35:o.putpixel((X,y+f),c)
  eyes(o,t,f)
  z=Image.new('RGBA',(76,72),BG);z.alpha_composite(o,(6,5));return z.convert('RGB')
if __name__=='__main__':
  T=list(range(0,TT,D));F=[fr(t).resize((608,576),0) for t in T]
  p=F[0].quantize(120);G=[q.quantize(palette=p,dither=0) for q in F]
  G[0].save('魘夢惡魔_動態預覽.gif',save_all=True,append_images=G[1:],duration=D,loop=0)
  z=Image.new('RGB',(608*3,576*2))
  for i,t in enumerate((0,1430,1170,3120,4680,6500)):z.paste(F[t//D],((i%3)*608,(i//3)*576))
  z.save('zy.png')
