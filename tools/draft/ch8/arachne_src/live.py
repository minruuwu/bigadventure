# 艾瑞絲涅真身：漂浮＋發光＋動作預覽（圖層：地面光→腹部→光陣→身體光暈→人）
import math,random
from PIL import Image
import web
F=48;W,H=220,228;BX,BY=web.BX,web.BY;GY=212
back,front=web.back,web.front;bw,bh=front.size
SEG=[(8,23,104),(25,35,106),(42,50,105),(72,81,109),(90,99,107),(103,112,106)];LEG=[(a+18,b+22,y+10) for a,b,y in SEG]
JL,JR=57,101
px={(x,y):front.getpixel((x,y)) for x in range(bw) for y in range(bh) if front.getpixel((x,y))[3]}
wing=lambda x,y:-1 if x<JL and y<=76 else 1 if x>JR and y<=88 and not(x<=111 and y>=61) else 0
S=lambda p,o=0:math.sin(2*math.pi*(p+o))
def girl(p):
    o=Image.new('RGBA',(bw,bh+8));b=1 if S(p,-.12)>.2 else 0                # 呼吸：上半身起伏 1 格
    f=S(p,-.18);late=[]
    for (x,y),c in px.items():
        w=wing(x,y)
        if w:
            d=(JL-x)/38 if w<0 else (x-JR)/55
            late.append((x,y-round(3.4*f*d)-b,c));continue
        dx=0
        for i,(a,z,ys) in enumerate(LEG):
            if a<=x<=z and y>ys:dx=round(2.4*S(p,-.3-.07*i)*((y-ys)/24)**1.3)   # 腳離地後微微擺
        if y<92:
            if y==91 and b:o.putpixel((x,y+4),c)
            o.putpixel((x,y-b+4),c)
        else:o.putpixel((x+dx,y+4),c)
    for x,y,c in late:
        if 0<=y+4<bh+8:o.putpixel((x,y+4),c)
    return o,b
rnd=random.Random(9);MOTE=[(rnd.randint(40,178),rnd.random(),rnd.randint(30,80),rnd.choice((1,1,2))) for _ in range(26)]
def over(o,x,y,c,a):
    if 0<=x<W and 0<=y<H and a>0:
        p=o.getpixel((x,y));A=a+p[3]/255*(1-a);o.putpixel((x,y),tuple(int((c[i]*a+p[i]*p[3]/255*(1-a))/A) for i in range(3))+(int(A*255),))
def frame(k):
    p=k/F;fl=round(3.2*S(p));o=Image.new('RGBA',(W,H));hi=(fl+3)/6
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
    g,b=girl(p);body=Image.new('RGBA',(W,H));body.alpha_composite(g,(BX,BY-4-fl))
    # 光暈：沿著人和腹部的外緣
    sil={(x,y) for x in range(W) for y in range(H) if body.getpixel((x,y))[3] or lay.getpixel((x,y))[3]}
    full=o;full.alpha_composite(lay)
    wb=web.web_only((2*p)%1);full.alpha_composite(wb,(0,-round(3.2*S(p,-.06))) if 3.2*S(p,-.06)<=0 else (0,0),(0,max(0,round(3.2*S(p,-.06)))))
    sb={(x,y) for x in range(W) for y in range(H) if body.getpixel((x,y))[3]}
    ring=sb;pu=.5+.5*S(2*p,-.1)
    for n,(c,a) in enumerate((((226,172,255),.62),((168,96,236),.4),((118,58,186),.24),((96,44,150),.13))):
        new={(x+i,y+j) for x,y in ring for i,j in((1,0),(-1,0),(0,1),(0,-1))}-ring
        for x,y in new:over(full,x,y,c,a*(.62+.38*pu))
        ring=ring|new
    full.alpha_composite(body)
    ey=BY-fl-b;blink=k in(30,31,32)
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
    for k in range(F):
        c=bg.copy();c.alpha_composite(frame(k));fs.append(c.convert('RGB'))
    m=Image.new('RGB',(W*4,H+40))                                     # 全部畫面共用一組色盤，並保留紅眼的顏色
    for i,k in enumerate((0,12,24,36)):
        m.paste(fs[k],(i*W,0));e=fs[k].crop((BX+66,BY+40,BX+82,BY+64)).resize((W,40),0);m.paste(e,(i*W,H))
    pal=m.quantize(256,Image.Quantize.MAXCOVERAGE if 0 else Image.Quantize.MEDIANCUT,dither=0);q=pal.getpalette()
    red=[255,112,104,214,18,46,236,26,52,132,6,34,120,50,80,160,90,140];q=(q+[0]*768)[:768-len(red)]+red
    pal=Image.new('P',(1,1));pal.putpalette(q)
    gs=[f.quantize(palette=pal,dither=0).resize((W*4,H*4),0) for f in fs];fs=[g.convert('RGB') for g in gs]
    gs[0].save('/tmp/ar/艾瑞絲涅_漂浮.gif',save_all=True,append_images=gs[1:],duration=90,loop=0,optimize=False)
    s=Image.new('RGB',(W*8,H*4));s.paste(fs[13],(0,0));s.paste(fs[37],(W*4,0));s.save('/tmp/ar/live.png')
