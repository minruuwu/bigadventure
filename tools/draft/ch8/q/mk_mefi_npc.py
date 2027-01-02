# 梅菲斯托真身 Q 版（人物圖鑑用）：使用者原圖 40×40 格，去灰底、清掉沒連到身體的碎點、左右翻面朝右；12 格漂浮＋核心和眼睛的紅光。另外輸出教皇的圖鑑大圖（跟教皇袍梅菲斯托同一個畫框，切換時不會跳動）
import os,math
import numpy as np
from PIL import Image
os.chdir(os.path.dirname(os.path.abspath(__file__)));N='../../../../assets/npc/'
a=np.array(Image.open('mefi_q_src.jpg').convert('RGB')).astype(int);C=25.6;g=np.zeros((40,40,4),np.uint8)
for y in range(40):
    for x in range(40):
        X,Y=int((x+.5)*C),int((y+.5)*C);c=np.median(a[Y-5:Y+6,X-5:X+6].reshape(-1,3),0)
        if c.max()-c.min()<14 and c.mean()>75:continue
        g[y,x]=(*((18,12,12) if c.max()<48 else c),255)
seen=np.zeros((40,40),bool);P=[]
for y,x in zip(*np.nonzero(g[...,3])):
    if seen[y,x]:continue
    q=[(y,x)];seen[y,x]=True
    for v,u in q:
        for j in(-1,0,1):
            for i in(-1,0,1):
                n=(v+j,u+i)
                if 0<=n[0]<40 and 0<=n[1]<40 and g[n][3] and not seen[n]:seen[n]=True;q.append(n)
    P.append(q)
P.sort(key=len)
for q in P[:-1]:
    print('清掉碎塊',len(q),q[:4])
    for n in q:g[n]=0
g=g[:,::-1].copy()
for x,y in((16,27),(26,28),(5,9)):g[y,x]=0                         # 斜角黏著身體的碎點
for x in(22,24):g[18,x]=(84,56,34,255)                            # 牙縫（原圖畫得比一格細，縮回來會糊掉）
im=Image.fromarray(g)
p=Image.new('RGBA',(40,40));p.paste(im,(-2,-1));p.save(N+'mephisto2_body.png',optimize=True)
bb=im.getbbox();im=im.crop(bb);b=np.array(im).astype(float);h,w=b.shape[:2];print(bb,w,h)
r=(b[...,0]>95)&(b[...,0]>b[...,1]*2.3)&(b[...,3]>0)
for i in range(12):
    s=math.sin(2*math.pi*i/12);k=.5+.5*math.sin(2*math.pi*(i/12+.1));o=b.copy();m=np.where(r)
    o[m]=np.minimum(255,o[m]*[1,1,1,1]*(.8+.42*k));o[...,3]=b[...,3]
    f=Image.new('RGBA',(w,h+2));f.paste(Image.fromarray(o.astype(np.uint8)),(0,round(1-s)));f.save(N+f'mephisto2_f{i+1:02d}.png',optimize=True)
W,H=53,44;ox,oy=8,5                                     # 教皇：腳底對齊教皇袍梅菲斯托
z=Image.new('RGBA',(W,H));sx=ox+18
for d,y in((4,38),(2,39),(1,40),(0,41),(2,42)):
    for x in range(sx-(12-d),sx+13-d):z.putpixel((x,y),(0,0,0,97))
z.alpha_composite(Image.open(N+'pope_body.png').convert('RGBA'),(ox,oy));z.save(N+'pope_big_body.png',optimize=True)
e=Image.new('RGBA',(W,H));e.paste(Image.open(N+'pope_eyes.png').convert('RGBA'),(ox,oy));e.save(N+'pope_big_eyes.png',optimize=True)
