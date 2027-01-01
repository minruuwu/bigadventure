# 艾瑞絲涅真身：漂浮＋發光＋動作預覽（圖層：地面光→腹部→光陣→身體光暈→人）
import math,random
from PIL import Image
import web
from rig import wings
F=48;W,H=220,228;BX,BY=web.BX,web.BY;GY=212
back=Image.open('/tmp/ar/arachne_abd.png').convert('RGBA');front=Image.open('/tmp/ar/arachne_girl.png').convert('RGBA');bw,bh=front.size
# 腳：大腿不動，小腿是一整塊硬殼，只繞膝蓋轉（膝蓋位置, 小腿範圍, 起始列）
LEG=[((46,97),[(42.5,93),(48.5,95),(48.6,101),(47.5,106),(43,114),(40,122),(37,136),(33,136),(33,109),(39,101)],97),
     ((55,92),[(47,107),(54.5,107),(54,118),(49,138),(46,138),(46.5,109)],107),
     ((66,106),[(63.5,110),(69.5,110),(69.5,138),(63.5,138)],110),
     ((95,93),[(91,92),(97,92),(98.4,100),(97.4,108),(99.6,112),(101.5,126),(101.5,147),(98.5,147),(93.5,121),(91.5,108)],95),
     ((108,95),[(106,96),(109.4,94),(111.4,104),(116.4,112),(118.4,118),(118.4,142),(114.5,142),(111.5,124),(109.5,112),(106.5,104)],97),
     ((117,95),[(114.5,95),(118.5,94),(121.4,100),(126,103),(130.4,111),(134,130),(134,140),(130,140),(127.5,127),(123.5,116),(118.6,108),(117.5,101)],98)]
LEGMOVE=False                                                    # 使用者：蛛腿不要動
def inside(P,x,y):
    c=False
    for (a,b),(d,e) in zip(P,P[1:]+P[:1]):
        if (b>y)!=(e>y) and x<(d-a)*(y-b)/(e-b)+a:c=not c
    return c
px={(x,y):front.getpixel((x,y)) for x in range(bw) for y in range(bh) if front.getpixel((x,y))[3]}
SH=[{q:c for q,c in px.items() if q[1]>=ys and inside(P,*q)} for _,P,ys in LEG];ALL=set().union(*SH)
S=lambda p,o=0:math.sin(2*math.pi*(p+o))
def girl(p):
    o=Image.new('RGBA',(bw,bh+8));b=1 if S(p,-.12)>.2 else 0                # 呼吸：上半身起伏 1 格
    for (x,y),c in px.items():
        if LEGMOVE and (x,y) in ALL:continue
        if y<92:
            if y==91 and b:o.putpixel((x,y+4),c)
            o.putpixel((x,y-b+4),c)
        else:o.putpixel((x,y+4),c)
    if not LEGMOVE:return o,b
    st={q for q in px if q not in ALL}
    for (x,y) in ALL:                                          # 小腿轉開後露出來的身體補暗色
        if y<114 and any((x-i,y) in st for i in range(1,8)) and any((x+i,y) in st for i in range(1,8)):o.putpixel((x,y+4),(20,17,26,255))
    for i in(2,1,0,5,4,3):
        s=max(-1,min(1,1.7*S(p,-.15-.13*i)));s=math.sin(s*math.pi/2);tn=math.tan(math.radians((5,4.5,4,4.5,5,5)[i]*s+(1,1,0,0,-1,-1)[i]));ky=LEG[i][0][1]
        for (x,y),c in SH[i].items():o.putpixel((x+round((y-ky)*tn),y+4),c)
    return o,b
def cast(k,n=0,j=0):                                               # 放技能：0.5 秒彈開→停住→收回（k 從 48 起算）
    z=k-F-4-.7*(5-n)*.4-1.1*j
    if z<=0:return 0
    if z<6:return 1-(1-z/6)**3*1.0+.06*math.sin(z/6*math.pi)
    if z<26:return 1+.02*math.sin(z*1.3)
    return max(0,1-((z-26)/12)**2*(3-2*(z-26)/12)) if z<38 else 0
IDLE=.24                                                           # 平常只微微張合
def openness(p,n,j=0):                                                 # 慢慢張開→停一下→收回；上面的骨頭先動，翼根先轉、外側骨節後轉
    q=(p-.025*n-.035*j-.02)%1;e=lambda z:z*z*z*(z*(6*z-15)+10)
    return e(q/.36) if q<.36 else 1+.035*math.sin((q-.36)/.2*2*math.pi) if q<.56 else 1-e((q-.56)/.36) if q<.92 else 0
def flame(o,hx,hy,p,R,H_,sd):                                      # 手上的紫色氣焰：三條火舌往上捲，底部包住手
    for y in range(hy-H_-3,hy+7):
        for x in range(hx-R-7,hx+R+8):
            v=(hy+4-y)/H_;best=0
            if v<0:continue
            for i,(ox,hh,ww) in enumerate(((0,1,1),(-.55,.72,.62),(.58,.62,.6))):
                h=hh*(.84+.16*math.sin(2*math.pi*(3*p+i*.37+sd)));z=v/h
                if z>=1:continue
                cx=hx+ox*R*(1-.35*z)+math.sin(2*math.pi*(4*p+i*.31+sd)-z*5.2)*3.1*z
                w=R*ww*(1-z)**.8*(.55+1.25*min(1,z*3.2+.25)*(1-.45*z))*.85*min(1,(v/.2+.02))**.55
                best=max(best,(1-abs(x-cx)/max(.5,w))*(1-.5*z)*(.55+.45*min(1,v/.3)))
            if best>.02:
                c,a=((250,228,255),.96) if best>.62 else ((206,130,255),.9) if best>.38 else ((140,62,220),.78) if best>.17 else ((82,32,150),.55)
                over(o,x,y,c,a)
    for i in range(5):                                            # 從火焰飛出去的火星
        u=(2*p+i/5+sd)%1;over(o,hx+round((i-2)*R*.45+3*math.sin(6*u+i)),hy-round(6+u*(H_+10)),(226,170,255),(1-u)*.95*min(1,u*5))
rnd=random.Random(9);MOTE=[(rnd.randint(40,178),rnd.random(),rnd.randint(30,80),rnd.choice((1,1,2))) for _ in range(26)]
def over(o,x,y,c,a):
    if 0<=x<W and 0<=y<H and a>0:
        p=o.getpixel((x,y));A=a+p[3]/255*(1-a);o.putpixel((x,y),tuple(int((c[i]*a+p[i]*p[3]/255*(1-a))/A) for i in range(3))+(int(A*255),))
def frame(k):
    p=(k%F)/F;cs=cast(k);fl=round(3.2*S(p));o=Image.new('RGBA',(W,H));hi=(fl+3)/6
    for y in range(GY-11,GY+12):                                     # 地面：光池＋影子，浮得越高越淡越小
        for x in range(W):
            d=math.hypot((x-112)/(80-4*hi),(y-GY)/10)
            if d<1:over(o,x,y,(112,52,176),round((1-d)*6)/6*(.42-.1*hi))
            d=math.hypot((x-114)/(50-5*hi),(y-GY)/5)
            if d<1:over(o,x,y,(6,3,12),.5-.12*hi)
    lay=Image.new('RGBA',(W,H));ab=back.copy()
    for x in range(bw):                                              # 甲片縫的紫光往尾端跑
        for y in range(bh):
            c=back.getpixel((x,y))
            if c[3] and c[2]-c[1]>34 and c[2]>55:
                g=max(0,S(2*p,-(x-60)/70));ab.putpixel((x,y),tuple(int(c[i]+((214,140,255)[i]-c[i])*(.2+.7*g)) for i in range(3))+(255,))
    l2=round(1.4*S(p,-.2))
    lay.alpha_composite(ab.crop((0,0,104,bh)),(BX,BY-fl));lay.alpha_composite(ab,(BX,BY-fl-l2))
    g,b=girl(p);body=Image.new('RGBA',(W,H));gl=g;sh=Image.new('RGBA',(W,H))
    for D in wings(lambda n,j:max(IDLE*openness(p,n,j),cast(k,n,j))):
        for (x,y),c in D.items():
            x+=BX+20;y+=BY+13-fl-b
            if 0<=x<W and 0<=y<H:sh.putpixel((x,y),c)
    body.alpha_composite(sh);body.alpha_composite(gl,(BX,BY-4-fl))
    # 光暈：沿著人和腹部的外緣
    sil={(x,y) for x in range(W) for y in range(H) if body.getpixel((x,y))[3] or lay.getpixel((x,y))[3]}
    full=o;full.alpha_composite(lay)
    wb=web.web_only((2*p)%1);wy=round(3.2*S(p,-.06));wo=((0,-wy),(0,0)) if wy<=0 else ((0,0),(0,wy));full.alpha_composite(wb,*wo)
    if cs>.3:full.alpha_composite(wb,*wo)                 # 放技能時光陣變亮
    sb={(x,y) for x in range(W) for y in range(H) if body.getpixel((x,y))[3]}
    ring=sb;pu=.5+.5*S(2*p,-.1)
    for n,(c,a) in enumerate((((226,172,255),.62),((168,96,236),.4),((118,58,186),.24),((96,44,150),.13))):
        new={(x+i,y+j) for x,y in ring for i,j in((1,0),(-1,0),(0,1),(0,-1))}-ring
        for x,y in new:over(full,x,y,c,a*(.62+.38*pu))
        ring=ring|new
    full.alpha_composite(sh)
    flame(full,BX+41,BY+86-fl-b,p,10+round(2*cs),34+round(12*cs),.0);flame(full,BX+106,BY+71-fl-b,p,10+round(2*cs),36+round(12*cs),.45)
    full.alpha_composite(gl,(BX,BY-4-fl))
    ey=BY-fl-b;blink=k%F in(30,31,32)
    for x0 in(69,76):
        if blink:
            for i in(0,1):full.putpixel((BX+x0+i,ey+51),(114,95,162,255));full.putpixel((BX+x0+i,ey+52),(13,3,40,255))
        else:
            for i in range(-3,5):
                for j in range(-3,5):
                    d=math.hypot(i-.5,j-.5)
                    if d>1:over(full,BX+x0+i,ey+51+j,(255,30,50),max(0,.42-.11*d)*(.7+.3*pu))
    for n,(x,y) in enumerate(((70,45),(71,44),(74,47),(70,47))):      # 額頭複眼輪流亮
        g=max(0,S(2*p,-n/4))
        if g>.3:over(full,BX+x,ey+y,(255,224,255),g)
    for x,t,h,s in MOTE:                                             # 往上飄的光點
        u=(p+t)%1;y=round(GY-u*(h+30));a=min(1,u*6)*(1-u)**.8;xx=x+round(2*S(u,t))
        if (xx,y) in sb:continue
        over(full,xx,y,(222,170,255),a)
        if s==2:over(full,xx,y-1,(160,96,230),a*.7)
    return full
if __name__=='__main__':
    bg=Image.open('/home/claude/bigadventure/tools/draft/ch8/bg/void.png').convert('RGBA');bg=bg.resize((int(bg.width*H/bg.height),H),0).crop((0,0,W,H));fs=[]
    for k in range(2*F):
        c=bg.copy();c.alpha_composite(frame(k));fs.append(c.convert('RGB'))
    m=Image.new('RGB',(W*4,H+40))                                     # 全部畫面共用一組色盤，並保留紅眼的顏色
    for i,k in enumerate((0,24,64,70)):
        m.paste(fs[k],(i*W,0));e=fs[k].crop((BX+66,BY+40,BX+82,BY+64)).resize((W,40),0);m.paste(e,(i*W,H))
    pal=m.quantize(256,Image.Quantize.MAXCOVERAGE if 0 else Image.Quantize.MEDIANCUT,dither=0);q=pal.getpalette()
    red=[255,112,104,214,18,46,236,26,52,132,6,34,120,50,80,160,90,140];q=(q+[0]*768)[:768-len(red)]+red
    pal=Image.new('P',(1,1));pal.putpalette(q)
    gs=[f.quantize(palette=pal,dither=0).resize((W*3,H*3),0) for f in fs];fs=[g.convert('RGB') for g in gs]
    gs[0].save('/tmp/ar/艾瑞絲涅_漂浮.gif',save_all=True,append_images=gs[1:],duration=90,loop=0,optimize=False)
    s=Image.new('RGB',(W*8,H*8));[s.paste(fs[k].resize((W*4,H*4),0),(i%2*W*4,i//2*H*4)) for i,k in enumerate((0,22,56,68))];s.save('/tmp/ar/live.png')
