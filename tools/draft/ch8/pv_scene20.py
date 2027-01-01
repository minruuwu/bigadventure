from PIL import Image,ImageDraw,ImageFilter,ImageEnhance
import numpy as np,math,random,sys,subprocess
Z=6;VW,VH=160,140;BAND=97;FPS=30
def load(p,n,cs=56):
    s=Image.open(p).convert('RGB').resize((192,140),Image.LANCZOS).filter(ImageFilter.UnsharpMask(1,70,2));s=ImageEnhance.Contrast(s).enhance(1.08);s=s.quantize(cs,dither=0).convert('RGB');s.save(n);return s
TOP=Image.open('/tmp/w/bg_top.png').convert('RGB');VO=load('/mnt/user-data/uploads/1bde12b8-image.jpg','/tmp/w/bg_void.png')
VO=ImageEnhance.Brightness(VO).enhance(1.18)
X0T,X0V=32,20
def crop(b,x):return b.crop((x,0,x+VW,VH)).resize((VW*Z,VH*Z),0).convert('RGBA')
BT=crop(TOP,X0T);BV0=VO.crop((X0V,0,X0V+VW,VH))
k=192/1184
poly=[(600,622),(700,660),(660,700),(590,742),(690,785),(745,802),(830,815),(872,863),(1184,863),(1184,622)]
wm=Image.new('L',(VW,VH));ImageDraw.Draw(wm).polygon([(x*k-X0V,y*k) for x,y in poly],fill=255);WM=np.asarray(wm)>0;BVA=np.asarray(BV0).astype(float)
cache={}
def spr(n,t):
    key=(n,t)
    if key not in cache:
        im=Image.open(f'/tmp/w/sp/{n}{t}.png');sc=.72 if n!='b' else .55;cache[key]=im.resize((round(im.width*sc*Z),round(im.height*sc*Z)),0)
    return cache[key]
D={n:[Image.open(f'/tmp/w/dl/{n}_{t}.png').convert('RGBA').resize((48*Z,48*Z),0) for t in range(40)] for n in('p','serin','gale','vesra')}
PARTY=sorted([((51,24),'p',0),((39,3),'serin',7),((25,37),'gale',15),((11,15),'vesra',24)],key=lambda q:q[0][1])
P1=(124,BAND+8);P2=(120,117)
def a2s(x,y):return P1[0]+(x-172)*.72,P1[1]+(y-176)*.72
def b2s(x,y,fl=0):return P2[0]+(x-169)*.55,P2[1]+fl+(y-232)*.55
ORB=a2s(137,107);C1=a2s(177,86);HEAD=b2s(166,78);C2=b2s(174,91)
ease=lambda u:u*u*(3-2*u);cl=lambda v:max(0,min(1,v))
def paste(v,im,x,y):l=Image.new('RGBA',v.size);l.paste(im,(round(x*Z),round(y*Z)));v.alpha_composite(l)
def ell(v,x,y,rx,ry,c):l=Image.new('RGBA',v.size);ImageDraw.Draw(l).ellipse([(x-rx)*Z,(y-ry)*Z,(x+rx)*Z,(y+ry)*Z],fill=c);v.alpha_composite(l)
def party(v,T,kick=0):
    for (x,dy),n,ph in PARTY:
        y=BAND+dy;ell(v,x-kick,y,8,2,(0,0,0,130));paste(v,D[n][(int(T/100)+ph)%40],x-kick-24,y-40)
G=2;yy,xx=np.mgrid[0:VH*G,0:VW*G];xx=(xx+.5)/G;yy=(yy+.5)/G
def up(a):return Image.fromarray(a.astype(np.uint8),'RGBA').resize((VW*Z,VH*Z),0)
def disc(v,c,r,T,seed):   # 黑日＋日冕
    dx,dy=xx-c[0],yy-c[1];d=np.hypot(dx,dy);an=np.arctan2(dy,dx);a0=2*math.pi*T/3000
    ray=(1.6*np.sin(an*11+a0*3)+1.4*np.sin(an*17-a0*4)+1.2*np.sin(an*5+a0*6))*seed
    g=np.zeros(d.shape+(4,));gl=np.clip(1-(d-r)/(16+4*seed),0,1)**1.7*(d>=r);g[...]=(124,54,226,0);g[...,3]=gl*190
    cor=(d>=r)&(d<r+1.6+np.maximum(0,ray)*1.3);g[cor]=(150,84,232,240);rim=(d>=r-.6)&(d<r+.9);g[rim]=(238,216,255,255);g[d<r-.6]=(5,3,10,255);v.alpha_composite(up(g))
def flash(v,c,r,k,col=(238,222,255)):
    d=np.hypot(xx-c[0],yy-c[1])/r;a=np.zeros(d.shape+(4,));a[...,:3]=col;a[...,3]=np.where(d<1,255*min(1,k)*np.round(np.clip(1-d,0,1)**1.5*22)/22,0);v.alpha_composite(up(a))
def dust(v,T,t0):   # 紫火由手上衝向頭頂
    l=Image.new('RGBA',v.size);q=ImageDraw.Draw(l);u0=(T-t0)/900
    for j in range(90):
        r=random.Random(j*13+7);u=u0*1.5-r.random()*.6
        if not 0<=u<=1:continue
        e=ease(u);x=ORB[0]+(HEAD[0]-ORB[0])*e-15*math.sin(math.pi*u)+r.uniform(-5,5);y=ORB[1]+(HEAD[1]-ORB[1])*e-14*math.sin(math.pi*u)+r.uniform(-5,5)
        n=r.choice((.7,1.2,1.5,2));c=r.choice(((104,42,190),(150,80,236),(206,160,255),(255,255,255)));x,y=round(x*1.5)/1.5,round(y*1.5)/1.5
        q.rectangle([x*Z,y*Z,(x+n)*Z,(y+n)*Z],fill=c+(255,))
    g=l.filter(ImageFilter.GaussianBlur(10));v.alpha_composite(g);v.alpha_composite(l)
STAR=[(random.Random(i).uniform(0,160),random.Random(i+99).uniform(0,92),random.Random(i+7).uniform(900,2600)) for i in range(46)]
ROCK=[(random.Random(i+5).uniform(66,158),random.Random(i+55).random(),random.Random(i+3).choice((1,1,2,2,3)),random.Random(i+21).uniform(5200,9000)) for i in range(20)]
def fl(T):return 1.3*math.sin(2*math.pi*T/5200)
def b_frame(T):return spr('b',int(((T-4000)%6240)//104)*104)
def void(T):
    a=BVA.copy()                                              # 水面：倒影、漣漪
    rows=np.arange(VH);
    sh=np.round(1.1*np.sin(rows*.9+T/420)+.6*np.sin(rows*.37-T/700)).astype(int)
    for y in range(101,VH):a[y]=np.where(WM[y][:,None],BVA[y][(np.arange(VW)+sh[y])%VW],BVA[y])
    v=Image.fromarray(np.clip(a,0,255).astype(np.uint8)).resize((VW*Z,VH*Z),0).convert('RGBA')
    l=Image.new('RGBA',v.size);q=ImageDraw.Draw(l)
    for x,y,p in STAR:
        b=.5+.5*math.sin(2*math.pi*T/p+x)
        if b>.35:q.rectangle([int(x)*Z,int(y)*Z,int(x)*Z+Z-1,int(y)*Z+Z-1],fill=(206,200,230,int(150*b)))
    v.alpha_composite(l)
    im=b_frame(T);f=fl(T);SY=129                              # 倒影
    body=im.crop((0,0,im.width,round(232*.55*Z)));rf=body.transpose(Image.FLIP_TOP_BOTTOM).resize((im.width,int(body.height*.42)),0)
    R=Image.new('RGBA',v.size);R.paste(rf,(round((P2[0]-169*.55)*Z),round((SY-4-f*.4)*Z)));A=np.asarray(R).copy()
    for y in range(SY-6,VH):
        d=int(round(1.6*math.sin(y*1.1+T/300)*Z*.5));A[y*Z:(y+1)*Z]=np.roll(A[y*Z:(y+1)*Z],d,1)
    M=np.kron(WM,np.ones((Z,Z)));A[...,3]=(A[...,3]*.48*M).astype(np.uint8);v.alpha_composite(Image.fromarray(A,'RGBA'))
    ell(v,P2[0],SY,24,4,(0,0,0,120))
    d=np.zeros(xx.shape+(4,));ex=(xx-P2[0]);ey=(yy-SY)/.2;r=np.hypot(ex,ey);an=np.arctan2(ey,ex)             # 紫黑漩渦
    s=np.sin(an*3+r*.36+T/260);on=(r>6)&(r<34)&(s>.55);d[on]=(132,70,214,0);d[...,3]=np.where(on,(150*(1-np.abs(r-20)/16)).clip(0,150),0);hot=on&(s>.9);d[hot,:3]=(206,160,255);v.alpha_composite(up(d))
    return v,im,f
def rocks(v,T,front):
    l=Image.new('RGBA',v.size);q=ImageDraw.Draw(l)
    for i,(x,p,n,pr) in enumerate(ROCK):
        if (i%3==0)!=front:continue
        u=(T/pr+p)%1;y=134-u*120;X=x+3*math.sin(u*6+i);al=int(255*min(1,u*6)*min(1,(1-u)*3));X,Y=int(X),int(y)
        [q.rectangle([(X+a)*Z,(Y+b)*Z,(X+a+1)*Z-1,(Y+b+1)*Z-1],fill=((132,118,122) if b==0 else (88,76,84) if a<n-1 else (48,40,50))+(al,)) for a in range(n+1) for b in range(n) if not((a==n and b!=n//2) or (a==0 and b==n-1 and n>1))]
    v.alpha_composite(l)
def shake(v,dx,dy):
    o=Image.new('RGBA',v.size,(5,3,10,255));o.paste(v,(0,0));o.paste(v,(dx*Z//2,dy*Z//2));return o
def p1scene(T,orb=True):
    v=BT.copy();t=int(T//100)*100;im=spr('a' if orb else 'n',min(4000,t));ell(v,122,P1[1]+3,27,5,(0,0,0,130));paste(v,im,P1[0]-172*.72,P1[1]-176*.72);return v
def face(T):                                                  # 只留眼睛、獠牙、紫焰
    im=np.asarray(b_frame(T)).astype(float);s=.55*Z;out=np.zeros_like(im)
    def box(b,ok,kk):
        y0,y1,x0,x1=[int(max(0,q)*s) for q in(b[1],b[3],b[0],b[2])];p=im[y0:y1,x0:x1];m=ok(p)&(p[...,3]>200);o=out[y0:y1,x0:x1];o[m]=p[m];o[m,3]=255*kk
    if T>4400:box((159,99,174,103),lambda c:c[...,:3].min(-1)>235,cl((T-4400)/90))
    if T>5000:box((156,107,177,114),lambda c:c[...,:3].min(-1)>95,cl((T-5000)/300))
    if T>6150:
        g=cl((T-6150)/380);box((149,38,187,87),lambda c:((c[...,2]>c[...,1]+62)&(c[...,2]>120))|(c[...,:3].min(-1)>180),1)
        if g<1:                                                # 火舌參差往上竄
            px=round(s);x0,x1=int(149*s),int(187*s)
            for x in range(x0,x1,px):
                top=int((84-60*g*(.45+.75*random.Random((x-x0)//px).random()+.15*math.sin(x+T/40)))*s);out[:max(0,top),x:x+px]=0
    return out
def frame(T):
    R=random.Random(int(T//66))
    if T<4000:
        v=p1scene(T,T<2500);kick=0
        if 1700<=T<2500:u=(T-1700)/800;flash(v,ORB,8+24*u,.35+.6*u)
        if 1980<=T<2500:
            f=round(2.4*math.sin(2*math.pi*(T//100*100)/3120));l=Image.new('RGBA',v.size);q=ImageDraw.Draw(l)
            for x,y in((35.5,25),(41.5,24)):
                X,Y=a2s(x+126,y+72+f);q.rectangle([X*Z,Y*Z,(X+1.5)*Z,(Y+.8)*Z],fill=(255,255,255,255))
            v.alpha_composite(l.filter(ImageFilter.GaussianBlur(7)));v.alpha_composite(l)
        if T>=2500:kick=1.5*cl((T-2500)/200)
        party(v,T,kick)
        if T>=2500:
            if T<2760:flash(v,ORB,70,1-(T-2500)/260)
            dust(v,T,2500);w=cl((T-3000)/950)
            if w>0:disc(v,C1,22+(190-22)*w**2.2,T,1+w)
            return shake(v,R.choice((-2,-1,1,2)),R.choice((-1,0,1)))
        return shake(v,R.choice((-1,0,1)),0) if T>2000 else v
    if T<7700:                                                # 全黑：眼睛 → 獠牙 → 紫焰
        v=Image.new('RGBA',(VW*Z,VH*Z),(5,3,10,255));f=fl(T);out=face(T)
        o=Image.fromarray(out.astype(np.uint8),'RGBA');kz=1-ease(cl((T-7250)/450));zm=1+1.5*kz                       # 黑暗中臉放大，現身前鏡頭拉遠
        o=o.resize((round(o.width*zm),round(o.height*zm)),0);hx,hy=167*.55*zm,92*.55*zm;ax,ay=P2[0]-169*.55+167*.55,P2[1]-232*.55+f+92*.55
        x=ax+(80-ax)*kz-hx;y=ay+(84-ay)*kz-hy;L=Image.new('RGBA',v.size);L.paste(o,(round(x*Z),round(y*Z)))
        g=L.filter(ImageFilter.GaussianBlur(14));v.alpha_composite(g);v.alpha_composite(L)
        if 6150<T<6330:flash(v,(80,52),80,1-(T-6150)/180,(190,130,255))
        return shake(v,0,-1 if int(T//90)%2 else 0) if T>6150 else v
    u=cl((T-7700)/700);v,im,f=void(T);rocks(v,T,False);paste(v,im,P2[0]-169*.55,P2[1]-232*.55+f);kick=3*(1-cl((T-8300)/900)) if T>8000 else 3
    party(v,T,kick);rocks(v,T,True)
    if u<1:
        r=190+(33-190)*ease(u);dk=np.zeros(xx.shape+(4,));dk[...,:3]=(5,3,10);dk[...,3]=255*.8*(1-u**2);m=np.hypot(xx-C2[0],yy-C2[1])
        inside=m<r;h=np.zeros_like(dk);h[...,:3]=(5,3,10);h[...,3]=np.where(inside,255*(1-u)**.8,0);v.alpha_composite(up(h))
        g=np.zeros_like(dk);an=np.arctan2(yy-C2[1],xx-C2[0]);a0=2*math.pi*T/3000;ray=(1.6*np.sin(an*11+a0*3)+1.4*np.sin(an*17-a0*4)+1.2*np.sin(an*5+a0*6))*2
        g[...]=(124,54,226,0);g[...,3]=np.clip(1-np.abs(m-r)/20,0,1)**2*190;cor=(m>=r)&(m<r+1.6+np.maximum(0,ray)*1.3);g[cor]=(150,84,232,240);g[(m>=r-.6)&(m<r+.9)]=(238,216,255,255);v.alpha_composite(up(g))
        if u<.75:o=face(T);o[...,3]*=1-max(0,(u-.45)/.3);paste(v,Image.fromarray(o.astype(np.uint8),'RGBA'),P2[0]-169*.55,P2[1]-232*.55+f)
    if 8400<=T<8900:flash(v,C2,120,.6*(1-(T-8400)/500))
    if 8400<=T<9300:                                          # 現身衝擊波貼著地面推向隊伍
        w=(T-8400)/900;a=np.zeros(xx.shape+(4,));r=np.hypot(xx-P2[0],(yy-129)/.24);on=np.abs(r-w*150)<3.2*(1-w)+.6;a[on]=(196,150,255,int(220*(1-w)));v.alpha_composite(up(a))
    if T<9000:v=shake(v,R.choice((-3,-2,2,3)) if T<8750 else R.choice((-1,0,1)),R.choice((-1,0,1)))
    return v
if __name__=='__main__':
    if sys.argv[1]=='s':
        L=[int(x) for x in sys.argv[2].split(',')];z=Image.new('RGB',(480*4,420*((len(L)+3)//4)))
        for i,t in enumerate(L):z.paste(frame(t).convert('RGB').resize((480,420),0),(480*(i%4),420*(i//4)))
        z.save('/tmp/w/vs.png')
    else:
        a,b=int(sys.argv[1]),int(sys.argv[2])
        p=subprocess.Popen(['ffmpeg','-y','-v','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{VW*Z}x{VH*Z}','-r',str(FPS),'-i','-','-c:v','libx264','-crf','16','-preset','medium','-pix_fmt','yuv420p',sys.argv[3]],stdin=subprocess.PIPE)
        for i in range(a,b):p.stdin.write(frame(i*1000/FPS).convert('RGB').tobytes())
        p.stdin.close();p.wait()
