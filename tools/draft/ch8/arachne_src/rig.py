# 骨翼骨架：每根骨頭照「收起」和「張開」兩個姿勢的角度轉，長度粗細不變，所以不會扭曲
import math
_v=open('/tmp/ar/v4.py').read()
exec(_v[_v.index('from PIL'):_v.index('# 腳：清掉')],globals())
M=40
def resample(pts,n=M):
    P=smooth(pts,16);S=[0]
    for a,b in zip(P,P[1:]):S.append(S[-1]+math.dist(a,b))
    o=[]
    for k in range(n+1):
        s=S[-1]*k/n;i=min(range(len(P)-1),key=lambda i:abs(S[i+1]-s) if S[i]<=s<=S[i+1] else 1e9);L=S[i+1]-S[i] or 1;u=(s-S[i])/L
        o.append((P[i][0]+(P[i+1][0]-P[i][0])*u,P[i][1]+(P[i+1][1]-P[i][1])*u))
    return o,S[-1]
def heads(pts):
    o,L=resample(pts);H=[math.atan2(b[1]-a[1],b[0]-a[0]) for a,b in zip(o,o[1:])]
    for i in range(1,len(H)):H[i]=H[i-1]+(H[i]-H[i-1]+math.pi)%(2*math.pi)-math.pi
    return H,L
class Rib:
    def __init__(s,closed,opened,side,nd,w0,w1,big):
        s.p=closed[0];s.a,s.L0=heads(closed);s.b,s.L1=heads(opened);d=round((s.a[0]-s.b[0])/(2*math.pi));s.b=[x+2*math.pi*d for x in s.b]
        s.side,s.nd,s.w0,s.w1,s.big=side,nd,w0,w1,big;s.jt=[v for v,h in nd if h]
        # 硬殼：整根只在翼根和有倒勾的骨節會轉，兩個骨節之間是一塊直的硬骨頭
        js=[0]+[round(v*M) for v in s.jt]+[M];s.seg=[]
        for a,b in zip(js,js[1:]):
            m=sum(s.a[a:b])/(b-a);q=sum(s.b[a:b])/(b-a);s.seg.append((a,b,m,q-m,[(x-m)*.35 for x in s.a[a:b]]))
    def pose(s,uf):                                           # uf(k)＝第 k 個關節轉了多少
        P=[s.p]
        for k,(a,b,m,d,cv) in enumerate(s.seg):
            u=uf(k);L=(s.L0+(s.L1-s.L0)*max(0,min(1,uf(0))))/M
            for c in cv:P.append((P[-1][0]+math.cos(m+d*u+c)*L,P[-1][1]+math.sin(m+d*u+c)*L))
        return P
def bone(P,side,w0,w1,nd,big,blade=True):
    Q=[]
    for a,b in zip(P,P[1:]):Q+=[(a[0]+(b[0]-a[0])*k/4,a[1]+(b[1]-a[1])*k/4) for k in range(2)]
    Q.append(P[-1]);N=len(Q)-1;D={}
    def fr(i):
        a=Q[max(0,i-4)];b=Q[min(N,i+4)];tx,ty=b[0]-a[0],b[1]-a[1];L=math.hypot(tx,ty) or 1;tx/=L;ty/=L
        return Q[i],(tx,ty),((-ty,tx) if side<0 else (ty,-tx))   # 法線固定朝外側
    def ink(E,force=False):
        for q in list(E):
            for i,j in((1,0),(-1,0),(0,1),(0,-1)):
                n=(q[0]+i,q[1]+j)
                if n not in E:E[n]=O
        for q,p in E.items():
            if force or p!=O or q not in D or D[q]==O:D[q]=p
    E={};best={}
    c0=.78 if blade else 1.01
    for i in range(N+1):
        u=i/N;p,t,n=fr(i);z=max(0,(u-c0)/(1-c0)) if blade else 0
        r=w0+(w1-w0)*u if z==0 else (.8+.85*math.sin(min(1,z*1.9)*math.pi/2)*(1-z)**.7)*big*(1-.65*z)
        cx,cy=p[0]-n[0]*2.6*z*z,p[1]-n[1]*2.6*z*z               # 鐮刀尖往內側彎
        for y in range(int(cy)-4,int(cy)+5):
            for x in range(int(cx)-4,int(cx)+5):
                d=math.hypot(x-cx,y-cy)
                if d<=r+.15 and d<best.get((x,y),9):
                    best[x,y]=d;s=(x-cx)*n[0]+(y-cy)*n[1];E[x,y]=BONE[1] if s>.3 else BONE[2] if s>-.75 else BONE[3]
                    if z>0:E[x,y]=BONE[0] if s>.5 else BONE[1] if s>-.4 else BONE[2]
    ink(E)
    for u,hook in nd:
        p,t,n=fr(round(u*N));E={}
        if hook:
            for k in range(25):
                z=k/24;cx=p[0]+n[0]*(1.2+4.6*z*hook)-t[0]*4.2*z*z*hook;cy=p[1]+n[1]*(1.2+4.6*z*hook)-t[1]*4.2*z*z*hook;r=.95*(1-z)+.3
                for y in range(int(cy)-3,int(cy)+4):
                    for x in range(int(cx)-3,int(cx)+4):
                        if math.hypot(x-cx,y-cy)<=r:E[x,y]=BONE[1] if z<.55 else BONE[0]
        for y in range(int(p[1])-5,int(p[1])+6):
            for x in range(int(p[0])-5,int(p[0])+6):
                a=(x-p[0])*t[0]+(y-p[1])*t[1];s=(x-p[0])*n[0]+(y-p[1])*n[1]
                if (a/1.9)**2+(s/((2.15 if hook else 1.75)*big))**2<=1:E[x,y]=(66,58,82,255) if abs(a-.9)<.5 else BONE[0] if s>.9 and hook else BONE[1] if s>-.2 else BONE[2]
        ink(E,True)                                           # 骨節的黑邊蓋在骨頭上，看得出一節一節
    return D
jl=LR[0];jr=RR[0]
def up(pts,j):return [(j[0]+a,j[1]+b) for a,b in pts]
RRc=RR[:-2]+[(118,51),(117,57)]
cl=lambda deg,sc:sq(fan(LR0,LR0[0],deg,sc));cr=lambda deg,sc:fan(RR,RR[0],-deg,sc)
# 張開姿勢（照使用者紅線）：先往上折一節，再往外伸直；下面兩根跟著扇形張開
OL_=[[(0,0),(-3,-11),(-9,-19),(-20,-23),(-36,-28),(-55,-34)],[(0,0),(-6,-7),(-15,-11),(-26,-11),(-40,-11),(-55,-13)],[(0,0),(-10,0),(-20,1),(-30,1),(-42,3),(-52,6)],[(0,0),(-7,8),(-16,14),(-25,18),(-34,24),(-42,31)],[(0,0),(-5,11),(-11,20),(-18,28),(-23,37),(-27,46)]]
OR_=[[(0,0),(4,-11),(11,-20),(23,-26),(40,-33),(58,-40)],[(0,0),(8,-7),(18,-11),(31,-12),(46,-13),(63,-17)],[(0,0),(11,0),(22,1),(35,3),(48,6),(61,11)],[(0,0),(9,8),(20,15),(31,21),(41,28),(50,37)],[(0,0),(6,11),(14,21),(21,29),(27,38),(31,47)]]
RIBS=[]
for j,side,cs,os,g in((jl,-1,[cl(77,.92),cl(39,.97),LR,L2,L3],OL_,.92),(jr,1,[cr(66,.92),cr(34,.97),RRc,R2,R3],OR_,1)):
    for n,(c,o) in enumerate(zip(cs,os)):
        RIBS.append((Rib([j]+c[1:] if n<3 else c,up(o,j),side,OUT if n<3 else INN,(1.5,1.5,1.5,1.35,1.25)[n]*g,.9*g,(1,1,1,.9,.85)[n]*g),n,side))
def wings(u):
    """u(n,j) 給第 n 根骨頭第 j 個關節的張開程度，回傳由後到前的圖層"""
    o=[]
    for n in(4,3,2,1,0):
        for R,k,side in RIBS:
            if k==n:o.append(bone(R.pose(lambda j:u(n,j)),side,R.w0,R.w1,R.nd,R.big))
    o.append(bone(resample(SL)[0],-1,1.3,1.5,[(.45,0)],.95,False));o.append(bone(resample(SR)[0],1,1.4,1.5,[(.45,0)],1,False))
    o.append(limb(HK,1.4,.5,BONE));o.append(limb([(jr[0]+1,jr[1]),(jr[0]-3,jr[1]-3),(jr[0]-7,jr[1]-4)],1.4,.5,BONE));return o
