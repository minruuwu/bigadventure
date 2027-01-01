# 艾瑞絲涅背後的蛛網光陣（程式畫，之後搬進遊戲）：圓心在兩翼關節之間，光沿著絲線往外跑
from PIL import Image
import math,random
import sys
back=Image.open('/tmp/ar/arachne_abd.png').convert('RGBA');front=Image.open('/tmp/ar/arachne_front.png').convert('RGBA')   # 蜘蛛屁股在光陣後面，人和骨翼在前面
W,H=220,202;BX,BY=24,46;CX,CY=BX+84,BY+66;R=95;NS=14;NR=7;F=24
rnd=random.Random(5);ANG=[(i+rnd.uniform(-.17,.17))*2*math.pi/NS-.1 for i in range(NS)];LEN=[R*rnd.uniform(.9,1.06) for _ in ANG]
RR=[.14,.27,.41,.55,.69,.83,.96]
def sx(c):return .86+.14*c                                    # 左邊離得遠：最左壓到 72%，最右不變
def pt(a,r):c=math.cos(a);return CX+c*r*sx(c),CY+math.sin(a)*r
def rad(x,y):
    dx,dy=x-CX,y-CY;c=dx/(math.hypot(dx,dy) or 1)
    for _ in range(4):q=dx/sx(c);c=q/(math.hypot(q,dy) or 1)
    return math.hypot(dx/sx(c),dy)
def line(f,a,b,sag=0):
    mx,my=(a[0]+b[0])/2,(a[1]+b[1])/2;mx+=(CX-mx)*sag;my+=(CY-my)*sag;n=int(math.dist(a,b)*1.6)+1
    for i in range(n+1):
        t=i/n;f(a[0]*(1-t)**2+mx*2*t*(1-t)+b[0]*t*t,a[1]*(1-t)**2+my*2*t*(1-t)+b[1]*t*t,t)
def frame(k):
    o=web_only(k/F)
    f=Image.new('RGBA',(W,H));f.alpha_composite(back,(BX,BY));f.alpha_composite(o);f.alpha_composite(front,(BX,BY));return f
def web_only(ph):
    L={}
    def dot(x,y,v):
        q=(round(x),round(y));v*=max(0,min(1,1-(y-CY-24)/30))    # 靠近地面淡掉
        if v>L.get(q,0):L[q]=v
    def glow(r):                                              # 光波：兩圈往外擴散
        g=0
        for o in(0,.5):
            d=r/R-((ph+o)%1)*1.15;g=max(g,math.exp(-(d/.07)**2)*(1-.5*r/R))
        return g
    for i,a in enumerate(ANG):
        line(lambda x,y,t,a=a:dot(x,y,(.42+.62*glow(t*LEN[a_i(a)]))*(1-.55*max(0,t-.55)/.45)),pt(a,3),pt(a,LEN[i]))
        b=ANG[(i+1)%NS]+(2*math.pi if i==NS-1 else 0)
        for j,f in enumerate(RR):
            if (i*7+j*5)%23==0 and j>2:continue               # 有幾段是斷的
            r0,r1=f*LEN[i],f*LEN[(i+1)%NS]
            line(lambda x,y,t:dot(x,y,(.36+.64*glow(rad(x,y)))*(1-.35*f)),pt(a,r0),pt(b,r1),.13)
    o=Image.new('RGBA',(W,H))
    halo=Image.new('RGBA',(W,H))
    for y in range(H):
        for x in range(W):
            d=rad(x,y)/R
            if d<1.05:
                v=(1-d/1.05)**1.5*(.34+.06*math.sin(ph*2*math.pi));v*=max(0,min(1,1-(y-CY-24)/30));v=round(v*9)/9
                halo.putpixel((x,y),(96,44,150,int(v*255)))
    o.alpha_composite(halo)
    for (x,y),v in L.items():
        if 0<=x<W and 0<=y<H:
            c=(246,232,255) if v>.86 else (206,160,250) if v>.66 else (150,92,214) if v>.42 else (98,58,150)
            p=o.getpixel((x,y));a=min(1,v*1.35);o.putpixel((x,y),tuple(int(p[i]*(1-a)*(p[3]/255)+c[i]*a+ (c[i]*(1-a)*(1-p[3]/255))) for i in range(3))+(int(255*min(1,a+p[3]/255*(1-a))),))
    for i,a in enumerate(ANG):                                # 交點上偶爾亮一下的露珠
        for j in(2,4,6):
            s=math.sin(2*math.pi*(ph+((i*5+j*3)%12)/12))
            if s>.8 and (i+j)%3==0:
                x,y=pt(a,RR[j]*LEN[i]);x,y=round(x),round(y)
                if y>CY+30:continue
                for dx,dy in((0,0),(1,0),(-1,0),(0,1),(0,-1)):
                    if 0<=x+dx<W and 0<=y+dy<H:o.putpixel((x+dx,y+dy),(255,246,255,255) if (dx,dy)==(0,0) else (206,160,250,255))
    return o
def a_i(a):return ANG.index(a)
if __name__=='__main__':
    try:bg=Image.open('/home/claude/bigadventure/tools/draft/ch8/bg/void.png').convert('RGBA');bg=bg.resize((int(bg.width*H/bg.height),H),0).crop((0,0,W,H))
    except Exception as e:print(e);bg=Image.new('RGBA',(W,H),(30,24,40,255))
    fs=[]
    for k in range(F):
        c=bg.copy();c.alpha_composite(frame(k));fs.append(c.convert('RGB').resize((W*4,H*4),0))
    fs[0].save('/tmp/ar/蛛網光陣.gif',save_all=True,append_images=fs[1:],duration=110,loop=0)
    s=Image.new('RGB',(W*8,H*4));s.paste(fs[2],(0,0));s.paste(fs[9],(W*4,0));s.save('/tmp/ar/web.png')
