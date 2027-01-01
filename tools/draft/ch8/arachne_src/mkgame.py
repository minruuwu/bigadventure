# 遊戲用圖：慾念色后 192×184 ×53 格（平常 32、展翼 5、全開 16，每格 130 毫秒）；深淵異蛛 64×62 ×24；蛛卵 34×36 ×20（16 格脈動＋4 格裂開）
import math,random
from PIL import Image
import live,web,duo
from live import S,over,girl,wings,flame,openness,IDLE,back,bw,bh,BX,BY
CX0,CY0,CW,CH=20,8,192,184
def frame(p,wf,cs,blink=False):
    W,H=live.W,live.H;ab=back.copy();lay=Image.new('RGBA',(W,H))
    for x in range(bw):
        for y in range(bh):
            c=back.getpixel((x,y))
            if c[3] and c[2]-c[1]>34 and c[2]>55:
                g=max(0,S(2*p,-(x-60)/70));ab.putpixel((x,y),tuple(int(c[i]+((214,140,255)[i]-c[i])*(.2+.7*g)) for i in range(3))+(255,))
    l2=round(1.4*S(p,-.2));lay.alpha_composite(ab.crop((0,0,104,bh)),(BX,BY));lay.alpha_composite(ab,(BX,max(0,BY-l2)))
    g,b=girl(p);sh=Image.new('RGBA',(W,H))
    for D in wings(wf):
        for (x,y),c in D.items():
            x+=BX+20;y+=BY+13-b
            if 0<=x<W and 0<=y<H:sh.putpixel((x,y),c)
    full=lay;wb=web.web_only((2*p)%1);full.alpha_composite(wb)
    if cs>.3:full.alpha_composite(wb)
    body=sh.copy();body.alpha_composite(g,(BX,BY-4));sb={(x,y) for x in range(W) for y in range(H) if body.getpixel((x,y))[3]};ring=set(sb);pu=.5+.5*S(2*p,-.1)
    for c,a in (((226,172,255),.62),((168,96,236),.4),((118,58,186),.24)):
        new={(x+i,y+j) for x,y in ring for i,j in((1,0),(-1,0),(0,1),(0,-1))}-ring
        for x,y in new:over(full,x,y,c,a*(.62+.38*pu))
        ring|=new
    full.alpha_composite(sh);R=10+round(2*cs)
    flame(full,BX+41,BY+86-b,p,R,34+round(12*cs),.0);flame(full,BX+106,BY+71-b,p,R,36+round(12*cs),.45);full.alpha_composite(g,(BX,BY-4));ey=BY-b
    for x0 in(69,76):
        if blink:
            for i in(0,1):full.putpixel((BX+x0+i,ey+51),(114,95,162,255));full.putpixel((BX+x0+i,ey+52),(13,3,40,255))
        else:
            for i in range(-3,5):
                for j in range(-3,5):
                    d=math.hypot(i-.5,j-.5)
                    if d>1:over(full,BX+x0+i,ey+51+j,(255,30,50),max(0,.42-.11*d)*(.7+.3*pu))
    for n,(x,y) in enumerate(((70,45),(71,44),(74,47),(70,47))):
        q=max(0,S(2*p,-n/4))
        if q>.3:over(full,BX+x,ey+y,(255,224,255),q)
    return full.crop((CX0,CY0,CX0+CW,CY0+CH))
def quant(im,n=220):                                              # 半透明分 12 階再量化，顏色才夠
    px=im.load()
    for x in range(im.width):
        for y in range(im.height):
            r,g,b,a=px[x,y]
            px[x,y]=(0,0,0,0) if a<14 else (r,g,b,min(255,round(a/23)*23) if a<245 else 255)
    return im
def save(im,path,keep):
    op=Image.new('RGB',im.size);op.paste(im.convert('RGB'));q=im.quantize(256,method=2);q.save(path,optimize=True)
    import os;print(path,im.size,os.path.getsize(path)//1024,'KB')
def egg(ph,crack):
    im=Image.new('RGBA',(34,36));cx,cy=16.5,20;pu=.5+.5*math.sin(2*math.pi*ph)
    def px(x,y,c,a=255):
        if 0<=x<34 and 0<=y<36:im.putpixel((int(x),int(y)),c+(a,))
    for k in range(9):                                            # 底座蛛絲
        x1=2+k*3.75;
        for i in range(12):u=i/11;px(round(x1+(cx-x1)*u*.5),round(34-u*6),(150,132,190) if k%2 else (206,196,228))
    for y in range(36):
        for x in range(34):
            dy=(y-cy)/(13.2 if y<cy else 12.4);dx=(x-cx)/(10.2*(1-.16*max(0,-dy)));d=math.hypot(dx,dy)
            if d>1:continue
            l=-.5*dx-.6*dy+.35
            if d>.9:c=(10,6,18)
            else:
                v=math.hypot((x-cx)/6.4,(y-cy-1)/7.6);g=max(0,1-v)*(.55+.45*pu)
                base=(42,20,70) if l<.3 else (64,32,104) if l<.75 else (96,54,150)
                c=tuple(int(base[i]+((226,140,255)[i]-base[i])*g*.9) for i in range(3))
                a=math.atan2(y-cy-1,x-cx)                           # 裡面縮著腳的幼蛛
                r=math.hypot(x-cx,(y-cy-1)*1.05)
                if r<2.8 or (r<6.3 and abs(math.sin(a*4+.5*math.sin(2*math.pi*ph)))<.3):c=(18,8,30)
                if abs(x-cx)==1.5 and y==int(cy):c=(255,60,70)
            im.putpixel((x,y),c+(255,))
    B=[(232,228,240),(196,190,210),(140,133,158),(84,78,102)]
    for side in(-1,1):                                             # 骨爪一樣抱住卵的骨甲
        for s0,(ya,yb,r) in enumerate(((33,7,11.4),(34,15,12.6))):
            for i in range(40):
                u=i/39;y=ya+(yb-ya)*u;e=math.sqrt(max(0,1-((y-cy)/15)**2));x=cx+side*(r*e-(u**5)*3.2)+.0;w=1.5*(1-u)**.6+.35
                for j in range(-2,3):
                    if abs(j)<=w+.9:
                        X,Y=round(x+j),round(y)
                        if abs(j)>w:
                            if im.getpixel((min(33,max(0,X)),min(35,max(0,Y))))[3]==0 or abs(j)<=w+.9:px(X,Y,(8,5,14))
                        else:px(X,Y,B[0] if j*1<0 and u>.3 else B[1] if j<=0 else B[2])
            for hk in(.35,.62):                                    # 倒鉤
                y=ya+(yb-ya)*hk;e=math.sqrt(max(0,1-((y-cy)/15)**2));x=cx+side*(r*e+2)
                for z in range(3):px(round(x+side*z*.8),round(y-z),B[1] if z<2 else B[0])
    if crack:
        rnd=random.Random(3)
        for n in range(crack*2):
            x,y=cx+rnd.uniform(-3,3),cy-9+n*2.2;dx=rnd.choice((-1,1))
            for i in range(3+crack*2):
                px(round(x),round(y),(255,246,255));px(round(x)+1,round(y),(214,130,255));x+=dx*rnd.choice((0,1,1));y+=rnd.choice((0,1,1))
                if rnd.random()<.35:dx=-dx
    return im
if __name__=='__main__':
    N=8;S_=Image.new('RGBA',(CW*N,CH*7));L=[]
    for k in range(32):L.append(frame(k/32,lambda n,j,p=k/32:IDLE*openness(p,n,j),0,k in(20,)))
    for u in(.34,.62,.88,1.07,1.02):L.append(frame(.1,lambda n,j,u=u:max(0,u-.05*j*(u<1)),min(1,u)))
    for k in range(16):L.append(frame(k/16,lambda n,j,p=k/16:1+.03*math.sin(2*math.pi*(p*2+n*.13)),1,False))
    for i,f in enumerate(L):S_.paste(f,(i%N*CW,i//N*CH))
    S_.save('/tmp/ar/g_full.png');save(quant(S_),'/tmp/ar/ch8_arach_fr.png',0)
    T=Image.new('RGBA',(64*8,62*3))
    for k in range(24):T.paste(duo.spider(k*2,1).crop((0,4,64,66)),(k%8*64,k//8*62))
    save(T,'/tmp/ar/ch8_abspider_fr.png',0)
    E=Image.new('RGBA',(34*10,36*2))
    for k in range(20):E.paste(egg(k/16 if k<16 else .25,0 if k<16 else k-15),(k%10*34,k//10*36))
    save(E,'/tmp/ar/ch8_abegg_fr.png',0)
    q=Image.open('/tmp/ar/ch8_arach_fr.png').convert('RGBA');v=Image.new('RGBA',(1160,1150),(40,34,52,255))
    for i,k in enumerate((0,34,40)):a=q.crop((k%8*CW,k//8*CH,k%8*CW+CW,k//8*CH+CH)).resize((CW*2,CH*2),0);v.alpha_composite(a,(i*386,0))
    a=Image.open('/tmp/ar/ch8_abegg_fr.png').convert('RGBA')
    for i,k in enumerate((0,4,12,17,19)):b=a.crop((k%10*34,k//10*36,k%10*34+34,k//10*36+36)).resize((204,216),0);v.alpha_composite(b,(i*210,390))
    b=Image.open('/tmp/ar/ch8_abspider_fr.png').convert('RGBA').crop((64,0,128,62)).resize((512,496),0);v.alpha_composite(b,(10,640));v.save('/tmp/ar/chk.png')
