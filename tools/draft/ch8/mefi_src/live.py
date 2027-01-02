# 梅菲斯托真身動作預覽：一階段漂浮 → 變身 → 二階段血翼。骨頭用 wing.py 的定案姿勢，只有關節會轉
import math,random,sys
import numpy as np
from PIL import Image
from multiprocessing import Pool
import wing
from wing import seg,ink,PAL,FOLD,OPEN
W,H=300,250;OX,OY=86,96;GY=236;F=48;M=56;TAU=2*math.pi
body0=np.array(Image.open('/tmp/mf/mefi.png').convert('RGBA'));bh,bw=body0.shape[:2]
S=lambda p,o=0:math.sin(TAU*(p+o))
cl=lambda v,a=0,b=1:max(a,min(b,v))
sm=lambda v:(lambda z:z*z*(3-2*z))(cl(v))
YY,XX=np.mgrid[0:H,0:W]
def over(o,mask,c,a):
    a=np.broadcast_to(a,mask.shape)[mask][:,None];o[mask]=o[mask]*(1-a)+np.array(c)*a
def dot(o,x,y,c,a):
    x,y=int(round(x)),int(round(y))
    if 0<=x<W and 0<=y<H and a>0:a=min(1,a);o[y,x]=o[y,x]*(1-a)+np.array(c)*a
# ---- 骨架：每根骨頭＝起始角度＋兩個關節的彎曲量 ----
def ang(P):return [math.atan2(b[1]-a[1],b[0]-a[0]) for a,b in zip(P,P[1:])],[math.dist(a,b) for a,b in zip(P,P[1:])]
wr=lambda d:(d+math.pi)%TAU-math.pi
def rel(P):
    A,L=ang(P);return [A[0]]+[wr(b-a) for a,b in zip(A,A[1:])],L
RIG={}
for k in 'LR':
    fo,op=FOLD[k],OPEN[k];RIG[k]=(fo['arm'][0],rel(fo['arm']),rel(op['arm']),[(rel(fo['f'][4-i]),rel(op['f'][i])) for i in range(5)])
def chain(p0,A,L):
    P=[p0];a=0
    for r,l in zip(A,L):a+=r;P.append((P[-1][0]+math.cos(a)*l,P[-1][1]+math.sin(a)*l))
    return P
def pose(k,u,fl,cu):
    """u(i)＝第 i 根張開程度（-1 是上臂）；fl(i)＝拍翅 -1~1；cu＝外側骨節往內彎的量。關節只能往內彎"""
    root,(fa,fL),(oa,oL),fs=RIG[k];sd=1 if k=='R' else -1;D=math.radians;v=u(-1);w=cl(v)
    mix=lambda a,b,t:a+wr(b-a)*t
    A=[mix(fa[0],oa[0],v)-sd*D(2.6)*fl(-1),mix(fa[1],oa[1],w)-sd*D(1.6)*fl(-1)]
    arm=chain(root,A,[a+(b-a)*w for a,b in zip(fL,oL)]);o=[]
    for i,((ga,gL),(ha,hL)) in enumerate(fs):
        v=u(i);w=cl(v);b0=mix(ga[0],ha[0],v)-sd*D(5.5-.7*i)*fl(i);R=[b0]
        for j in(1,2):
            r=ga[j]+(ha[j]-ga[j])*w;r+=sd*D(9 if j==1 else 11)*cu*(.5-.5*fl(i+1.5))
            R.append(max(0,r) if sd>0 else min(0,r)) if i==0 else R.append(r)
        o.append(chain(arm[-1],R,[a+(b-a)*w for a,b in zip(gL,hL)]))
    return arm,o
def at(P,t):
    P=np.array(P);l=np.hypot(*(P[1:]-P[:-1]).T);c=np.r_[0,np.cumsum(l)]/l.sum();return np.interp(t,c,P[:,0]),np.interp(t,c,P[:,1])
NS,NT=190,250;sg,tg=np.meshgrid(np.linspace(0,1,NS),np.linspace(0,1,NT),indexing='ij')
def membrane(o,A,C,sag,seed,p,grow,dx,dy,lit):
    """血膜：血從翼腕沿著骨頭往翼尖流，下緣一直在融、滴血；grow 0→1 是血從骨頭長出來"""
    if grow<=0:return
    R=random.Random(seed);N=[R.uniform(-1,1) for _ in range(14)];V=[(R.uniform(.12,.88),R.uniform(-1,1)*3,R.uniform(.5,1)) for _ in range(3)]
    def lim(s):
        nz=sum(N[i]*np.sin(s*(5+i*3.1)+N[13-i]*6+.55*math.sin(TAU*(p+i*.21))) for i in range(5))*.022;b=np.sin(np.pi*s)
        return (1-sag*np.maximum(b,0)**.8+nz*b*2)*(.12+.88*sm(grow*1.25))
    def xy(s,t):
        a,c=at(A,t),at(C,t);b=np.sin(np.pi*s);rip=1.7*np.sin(TAU*(2*p-t*1.1)+seed)*b*t
        return a[0]+(c[0]-a[0])*s,a[1]+(c[1]-a[1])*s+b*2.2*t+rip
    s,t=sg,tg;L=lim(s);e=np.minimum(s,1-s)*2;ok=(t<=L)&(t>=.02)&(e<=sm(grow*1.15-.12+.0)*1.02+.02+.06*np.sin(t*17+seed))
    x,y=xy(s,t);ax,ay=at(A,t);cx,cy=at(C,t);gap=np.hypot(ax-cx,ay-cy)
    v=np.min([np.abs(s-(v0+.07*np.sin(t*6+ph)))*gap/k for v0,ph,k in V],0);f=L-t
    g=np.sin(s*23+seed+np.sin(t*5-TAU*p)*1.5)+.7*np.sin(t*13+s*4+seed-TAU*2*p)
    q=np.sin(t*16-TAU*3*p+seed+2*np.sin(s*7+seed))                      # 沿血管往外推的血
    col=np.empty(s.shape+(3,));al=np.empty(s.shape)
    def st(m,c,a):col[m]=c;al[m]=a
    st(ok,(138,15,27),.7);st(e<.45,(112,10,24),.78);st((g<-1.05),(92,7,20),.82);st((g>1.1)&(t>.12),(166,24,34),.78);st((g>1.5)&(t>.12),(198,40,44),.82)
    st(e<.16,(84,6,18),.88);st((v<.75)&(t>.1),(66,4,14),.88);st((v<.75)&(t>.1)&(q>.72),(214,36,42),.9);st(f<.075,(150,14,26),.9);st(f<.03,(206,36,44),.95)
    if lit:col+=(np.array((255,120,96))-col)*lit
    X=np.rint(x+dx).astype(int);Y=np.rint(y+dy).astype(int);ok&=(X>=0)&(X<W)&(Y>=0)&(Y<H)
    od=np.argsort(al[ok],kind='stable');X,Y,c,a=X[ok][od],Y[ok][od],col[ok][od],al[ok][od]
    lc=np.zeros((H,W,3));la=np.zeros((H,W));lc[Y,X]=c;la[Y,X]=a;o[:]=o*(1-la[...,None])+lc*la[...,None]
    if grow>.8 and DRIP:
        for i in range(5):                                          # 滴血：慢慢拉長→斷開→落下
            ss=R.uniform(.12,.88);ph=R.random();Lm=R.randint(4,10);z=(p+ph)%1;l=float(lim(np.array(ss)));ex,ey=xy(np.array(ss),np.array(l));ex,ey=float(ex)+dx,float(ey)+dy
            if z<.55:
                n=max(1,round(Lm*z/.55))
                for j in range(n+1):dot(o,ex,ey+j,(226,44,48) if j>n-2 else (140,12,24),.95)
            else:
                k=(z-.55)/.45;yy=ey+Lm+62*k*k
                if yy<GY:dot(o,ex,yy,(226,44,48),.95*(1-k*.5));dot(o,ex,yy-1,(160,16,28),.9*(1-k*.5))
def wing_draw(o,k,P,p,blood,hot,dx,dy,lit):
    arm,fs=P;sd=1 if k=='R' else -1;g=1 if k=='R' else .86
    for i in(3,2,1,0):membrane(o,fs[i],fs[i+1],(.34,.32,.3,.28)[i],3+i*9+ord(k),p,blood,dx,dy,lit)
    dim=(.74+.18*hot)*(1 if k=='R' else .94)
    def put(E):
        for (x,y),c in ink(E).items():
            X,Y=x+round(dx),y+round(dy)
            if 0<=X<W and 0<=Y<H:
                c=np.array(c[:3],float)
                if lit and c.sum()>80:c+=(np.array((255,70,56))-c)*lit
                o[Y,X]=c
    for i in(4,3,2,1,0):
        E={};seg(fs[i],(2,2,1.9,1.7,1.5)[i]*g,E,dim,side=sd);put(E)
    E={};seg(arm,2.7*g,E,dim,tip=False,side=sd);put(E)
    cx,cy=arm[-1];E={}
    for z in range(26):
        u=z/25;r=2.7*g*(1-u)**.8+.15;X=cx-sd*(-1.5+4*u*u);Y=cy-11*u
        for x in range(int(X)-4,int(X)+5):
            for y in range(int(Y)-4,int(Y)+5):
                if math.hypot(x-X,y-Y)<=r:E[x,y]=tuple(int(v*dim) for v in PAL[0 if x<X-.3 else 1 if x<X+1 else 2])+(255,)
    put(E)
# ---- 法陣：黑色火舌圍著的血紅圓陣，兩圈符文反向轉，中間七芒星 ----
rn=random.Random(21)
def glyph():
    q=[(-1,-1),(0,-1),(1,-1),(-1,0),(1,0),(-1,1),(0,1),(1,1),(0,0)];a=rn.sample(q,4);return [(a[0],a[1]),(a[1],a[2]),(a[2],a[3])]
GL=[glyph() for _ in range(40)]
def circle(o,CX,CY,R,p,pw,dark):
    SX=.94;dx=(XX-CX)/SX;dy=YY-CY;r=np.hypot(dx,dy);th=np.arctan2(dy,dx)
    tong=sum(a*np.sin(n*th+sgn*TAU*m*p+o_) for n,m,sgn,a,o_ in((7,1,1,.5,0),(13,2,-1,.32,1.3),(23,3,1,.24,2.1)))
    ed=R*(1.07+.085*np.maximum(tong,-.4)*(1+.5*pw))
    over(o,r<ed,(8,2,8),.62*dark);over(o,(r>=ed-2.2)&(r<ed),(120,8,22),.62*dark);over(o,(r<R*.78),(40,4,14),.5*dark)
    I=np.zeros((H,W))
    def ln(x0,y0,x1,y1,v):
        n=int(math.hypot(x1-x0,y1-y0)*1.5)+2;t=np.linspace(0,1,n);X=np.rint(CX+(x0+(x1-x0)*t)*SX).astype(int);Y=np.rint(CY+y0+(y1-y0)*t).astype(int)
        m=(X>=0)&(X<W)&(Y>=0)&(Y<H);np.maximum.at(I,(Y[m],X[m]),v)
    wave=.5+.5*np.cos(r/R*7-TAU*2*p)                                   # 亮光從中心一圈圈往外推
    for rr,wd,v in((1,1.1,1),(.95,.5,.5),(.78,.8,.8),(.43,.6,.65)):
        m=np.abs(r-R*rr)<wd;I[m]=np.maximum(I[m],v)
    pt=lambda a,q:(math.cos(a)*R*q,math.sin(a)*R*q)
    N=18;rot=TAU*p/6
    for i in range(N):                                               # 外圈符文
        a=TAU*i/N+rot;c,s=math.cos(a),math.sin(a);h=R*.052
        for (x0,y0),(x1,y1) in GL[i%3]:                               # 每 3 個一組，一個週期轉一組，接得回來
            f=lambda x,y:(c*(R*.868-y*h)-s*x*h,s*(R*.868-y*h)+c*x*h);ln(*f(x0,y0),*f(x1,y1),.95)
    st=-TAU*p/7-math.pi/2
    for i in range(7):
        ln(*pt(st+TAU*i/7,.78),*pt(st+TAU*(i+3)/7,.78),.62);a=st+TAU*i/7
        for j in range(12):                                            # 七芒尖往外穿出的刺
            u=j/11;q=.99+.15*u
            for w in np.linspace(-1,1,5):x,y=pt(a+w*.035*(1-u),q);ln(x,y,x,y,.9)
    I*=.62+.38*wave
    I*=.74+.26*pw
    for lo,c,a in((.12,(74,5,17),.8),(.38,(116,9,24),.88),(.62,(162,18,34),.92),(.9,(214,42,46),.95)):over(o,I>lo,c,a*dark)
# ---- 本體：只有關節轉；呼吸時胸口以上起伏 1 格 ----
def figure(p,roar,lift):
    """回傳 dict：手肘以下、尾巴末端各自繞關節轉"""
    b=1 if S(p,-.12)>.2 else 0;T=lambda d:math.tan(math.radians(d));o=np.zeros((bh+16,bw,4),np.uint8);D=8
    aL=T(2.6*S(p,-.1)+6*lift);aR=T(-2.6*S(p,-.16)-6*lift);aD=T(2.2*S(p,-.25)-5*lift);aT=T(3.2*S(p,-.35)+5*lift)
    ys,xs=np.nonzero(body0[...,3]);it=[]
    for x,y in zip(xs,ys):
        c=body0[y,x];X,Y=x,y;z=0
        if x<=30 and y<73:X=x-round((64-y)*-aL)
        elif x>=90 and y<=72:X=x-round((65-y)*-aR)
        elif x<=42 and y>=71 and(x>30 or y>=78):Y=y+round((43-x)*aD)
        elif x>=101 and y>=97:Y=y+round((x-100)*aT);z=-1
        it.append((z,X,Y,y,c))
    it.sort(key=lambda q:q[0])
    for z,X,Y,y,c in it:
        if 0<=X<bw:
            up=b if y<80 else 0
            if 0<=Y+D-up<bh+16:o[Y+D-up,X]=c
            if b and y==79:o[Y+D,X]=c
    if roar:
        h=D-b;j=o[h+47:h+52,50:57].copy();o[h+47+roar:h+52+roar,50:57]=np.where(j[...,3:]>0,j,o[h+47+roar:h+52+roar,50:57])
        for r in range(roar):o[h+47+r,51:56]=(60,4,14,255) if r else (26,2,8,255)
    return o,b,D
mr=random.Random(5);EMB=[(mr.randint(50,246),mr.random(),mr.randint(50,120),mr.random(),mr.choice((1,1,2))) for _ in range(30)]
SUCK=[(mr.random()*TAU,mr.uniform(60,125),mr.uniform(0,.55)) for _ in range(70)]
BUR=[(mr.random()*TAU,mr.uniform(3,8.5),mr.choice((1,1,2))) for _ in range(90)]
def state(k):
    """k<F 一階段；F..F+M 變身；之後二階段"""
    d=dict(p=(k%F)/F,u=lambda i,k_:.055*(.5-.5*math.cos(TAU*((k%F)/F-.03*(i+1)))),fl=lambda i:0,cu=0,blood=0,hot=0,R=56,pw=.25,glow=.16,fy=3*S((k%F)/F),roar=0,lift=0,lit=0,sh=0,dk=1,m=None,cf=0)
    def two(p):
        d.update(u=lambda i,_:1,fl=lambda i:S(p,.25-.035*(i+1)),cu=1,blood=1,hot=1,R=96,pw=1,glow=.5,fy=4*S(p,.02))
    if k<F:return d
    if k>=F+M:d['p']=((k-M)%F)/F;two(d['p']);return d
    m=k-F;z=m/M;p=(m/M)%1;d.update(p=p,m=m)                               # 變身剛好走一個週期，兩頭接得上
    ch=sm(m/12);op=m-17
    def u(i,_=0):
        q=(op-.55*(i+1))/8
        if op<0:return .0-.0*ch+(1-ch)*.0
        if q<=0:return 0
        return 1-(1-min(1,q))**3+(.07*math.sin(min(1,(q-.55)/1.1)*math.pi) if q>.55 and q<1.65 else 0)
    e=sm((m-34)/20)
    d.update(u=lambda i,_:u(i),fl=lambda i:S(p,.25-.035*(i+1))*e+(-.9*ch*(1-sm(op/3)) if m<24 else 0)*.5,cu=e,blood=cl((m-21)/15),hot=sm(op/6),
      R=56+40*sm((m-18)/12)+(5*math.sin((m-26)/8*math.pi) if 26<m<34 else 0)-6*ch*(1-sm(op/4)),pw=.25+.75*sm((m-6)/14),glow=.16+.5*ch-.16*sm((m-36)/16),
      roar=0 if m<15 else 3 if m<32 else 2 if m<35 else 1 if m<38 else 0,lift=-.55*ch*(1-sm(op/4))+1.25*sm(op/5)*(1-sm((m-36)/14)),
      fy=3*S(0)*(1-ch)-5*ch*(1-sm(op/5))+9*sm(op/6)*(1-sm((m-32)/22))+4*S(p,.02)*e,
      lit=.55*sm((m-7)/9)*(1-sm((m-24)/14)),sh=(1 if 10<=m<17 else 2 if 17<=m<23 else 0),cf=ch*(1-sm(op/5)))
    return d
BG=None;DRIP=True                                                 # 算光暈時不算滴血
def frame(k):
    global BG,DRIP
    if BG is None:
        b=Image.open('/tmp/mf/bg.png').convert('RGB');b=b.resize((math.ceil(b.width*H/b.height),H),0);l=(b.width-W)//2;BG=np.array(b.crop((l,0,l+W,H)),float)*.55
    d=state(k);p=d['p'];o=BG.copy();m=d['m']
    if m is not None:o*=1-.45*d['cf']
    sx=((-1)**k)*d['sh'];fy=round(d['fy']);dx=OX+sx;dy=OY-fy
    circle(o,OX+67,OY+44-round(d['fy']*.5),d['R'],p,d['pw'],d['dk'])
    hi=(fy+5)/14
    gx=(XX-(OX+62))/(82 if d['hot'] else 62);g=np.hypot(gx,(YY-GY)/10);over(o,g<1,(150,12,28),np.floor((1-np.minimum(g,1))*6)/6*(.3+.2*d['hot']))
    g=np.hypot((XX-(OX+62))/(50-8*hi),(YY-GY)/5);over(o,g<1,(6,2,6),.6-.2*hi)
    fig,b,D=figure(p,d['roar'],d['lift'])
    def wings(t):
        for w in 'LR':wing_draw(t,w,pose(w,lambda i:d['u'](i,0),d['fl'],d['cu']),p,d['blood'],d['hot'],dx,dy-b,d['lit'])
    a=np.zeros((H,W,4),np.uint8);y0=dy-D;h=min(H,y0+fig.shape[0])-y0;a[y0:y0+h,dx:dx+bw]=fig[:h]
    sil=a[...,3]>0
    # 紅色光暈：沿著身體和骨翼外緣一圈圈往外淡，跟著心跳明暗
    t=np.full((H,W,3),-1.);DRIP=False;wings(t);DRIP=True;al=sil|(t!=-1).any(-1);ring=al;hp=.8+.2*S(2*p,-.1);hs=(.8+.2*d['hot'])*hp
    for n_ in range(11):
        n=ring.copy();n[1:]|=ring[:-1];n[:-1]|=ring[1:]
        if n_%3!=2:n[:,1:]|=ring[:,:-1];n[:,:-1]|=ring[:,1:]
        over(o,n&~ring,(208,24,38) if n_<3 else (176,14,30),hs*(.44,.39,.34,.29,.25,.2,.16,.12,.08,.05,.03)[n_]);ring=n
    wings(o)
    ring=sil;pu=.5+.5*S(2*p,-.1)                                      # 身體外緣暗紅光，讓骨頭跟翼膜、法陣分得開
    for c,al in(((10,2,6),.7),((150,14,28),.3+.15*d['hot'])):
        n=ring.copy();n[1:]|=ring[:-1];n[:-1]|=ring[1:];n[:,1:]|=ring[:,:-1];n[:,:-1]|=ring[:,1:];over(o,n&~ring,c,al*(.7+.3*pu) if c[0]>20 else al);ring=n
    o[sil]=a[sil][:,:3]
    if d['lit']:over(o,sil&(a[...,:3].sum(-1)>230),(255,64,52),d['lit']*.6)
    cx,cy=57+dx,65+dy-b;r=np.hypot(XX-cx,YY-cy);beat=max(0,S(2*p))**2
    G=d['glow']*(.75+.5*beat);over(o,sil&(r>5.5)&(r<27),(255,40,44),np.minimum(.85,np.rint(np.maximum(0,1-r/27)**1.5*6)/6*G*1.15))
    over(o,~sil&(r<34),(200,16,32),np.maximum(0,1-r/34)*.3*G)
    for x,y in((57,64),(56,64)):dot(o,dx+x,dy-b+y,(255,214,196),.35+.65*beat)
    fl=.55+.45*pu if m is None else .6+.4*min(1,d['cf']+d['hot'])         # 眼睛的紅光
    for ex in(50.5,56.5):
        q=np.hypot(XX-(dx+ex),YY-(dy-b+42));over(o,(q<4.6),(255,24,40),np.maximum(0,1-q/4.6)*.55*fl)
    dot(o,dx+56,dy-b+42,(255,150,130),.8*fl);dot(o,dx+50,dy-b+42,(255,110,100),.7*fl)
    if d['hot']:                                                   # 二階段眼睛拖出血光
        for j in range(9):
            for ex in(57,50):dot(o,dx+ex+j*.9,dy-b+42-j*.75-1.2*math.sin(TAU*2*p-j*.7),(255,48,52),d['hot']*(.75-.08*j))
    for x,t,hh,q,s in EMB:
        u=(p+t)%1;y=GY-u*(hh+30*d['hot']);X=x+3*S(u,q);al=min(1,u*6)*(1-u)**.8*(.55+.45*d['hot'])
        if 0<=int(y)<H and 0<=int(X)<W and sil[int(y),int(X)]:continue
        dot(o,X,y,(244,60,54),al);s==2 and dot(o,X,y-1,(140,12,26),al*.8)
    if m is not None:
        if m<18:                                                   # 蓄力：血光被吸進核心
            for a_,R_,t in SUCK:
                u=(m/17-t)/.45
                if 0<u<1:
                    for j in range(5):rr=R_*(1-u*u)+j*2.2*u+5;dot(o,cx+math.cos(a_+.9*u)*rr,cy+math.sin(a_+.9*u)*rr*.9,(255,90,76) if j<2 else (170,16,32),.9-.17*j)
        q=m-17
        if 0<=q<12:                                                # 爆開：一圈血紅衝擊波、血珠飛散
            R_=16+150*(1-(1-q/12)**2.2);r=np.hypot((XX-cx)/1.05,YY-cy);al=(1-q/12);an=np.arctan2(YY-cy,XX-cx);R_=R_+5*np.sin(an*9+1)+4*np.sin(an*17+q)+3*np.sin(an*31);rim=(np.abs(r-R_)<1.1*al+.5)&(np.sin(an*13+q*.6)+np.sin(an*5)>-.7)&~sil
            over(o,rim,(226,44,48),.9*al);over(o,(r<R_-1)&(r>R_-12)&~sil,(110,6,20),.45*al)
            if q<2:over(o,np.ones((H,W),bool),(255,70,60),(.42,.18)[q])
        if 0<=q<22:
            for a_,v,s in BUR:
                t=q*(1-.02*q);x=cx+math.cos(a_)*v*t;y=cy+math.sin(a_)*v*t*.9+.16*q*q
                if y<GY:
                    for j in range(s+1):dot(o,x-j*math.cos(a_),y-j*math.sin(a_),(236,52,50) if j==0 else (140,10,24),1-q/24)
    return Image.fromarray(np.clip(o,0,255).astype(np.uint8))
if __name__=='__main__':
    if sys.argv[1:]:
        ks=[int(v) for v in sys.argv[1:]];
        with Pool(2) as P:fs=P.map(frame,ks)
        n=min(3,len(ks));s=Image.new('RGB',(W*3*n,H*3*math.ceil(len(ks)/n)))
        for i,f in enumerate(fs):s.paste(f.resize((W*3,H*3),0),(i%n*W*3,i//n*H*3))
        s.save('/tmp/mf/chk.png')
    else:
        N=F+M+2*F
        with Pool(2) as P:fs=P.map(frame,range(N-F),chunksize=4)
        fs+=fs[F+M:]
        mo=Image.new('RGB',(W*3,H*2));[mo.paste(fs[i],(j%3*W,j//3*H)) for j,i in enumerate((0,24,F+14,F+18,F+30,F+M+12))]
        pal=mo.quantize(255,Image.Quantize.MEDIANCUT,dither=0);gs=[f.quantize(palette=pal,dither=0).resize((W*2,H*2),0) for f in fs]
        gs[0].save('/tmp/mf/梅菲斯托真身_動作.gif',save_all=True,append_images=gs[1:],duration=[80]*N,loop=0,optimize=False)
