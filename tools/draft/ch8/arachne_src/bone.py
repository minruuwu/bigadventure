# 骨翼加骨節、外側倒勾、鐮刀尖；畫在原本的骨翼上，弧度不變
def cut(D,rib,u0=.79,w=2.9):                                       # 把原本的翼尖切掉，換成鐮刀尖
    P=smooth(rib,16);S=[0]
    for a,b in zip(P,P[1:]):S.append(S[-1]+math.dist(a,b))
    T_=[p for p,s in zip(P,S) if s>=u0*S[-1]];e=P[-1]
    T_+= [(e[0]+(e[0]-P[-9][0])*k/8,e[1]+(e[1]-P[-9][1])*k/8) for k in(3,6)]
    for q in list(D):
        if min(math.dist(q,p) for p in T_)<=w and q[1]<66:del D[q]
def dress(rib,nodes,blade=True,big=1.):
    P=smooth(rib,16);N=len(P)-1;S=[0]
    for a,b in zip(P,P[1:]):S.append(S[-1]+math.dist(a,b))
    mid=((P[0][0]+P[-1][0])/2,(P[0][1]+P[-1][1])/2);o={}
    def at(u):
        i=min(range(N+1),key=lambda i:abs(S[i]-u*S[-1]));a=P[max(0,i-4)];b=P[min(N,i+4)];tx,ty=b[0]-a[0],b[1]-a[1];L=math.hypot(tx,ty) or 1;tx/=L;ty/=L
        nx,ny=-ty,tx
        if (P[i][0]-mid[0])*nx+(P[i][1]-mid[1])*ny<0:nx,ny=-nx,-ny
        return P[i],(tx,ty),(nx,ny)
    def ink(D):
        for q in list(D):
            for i,j in((1,0),(-1,0),(0,1),(0,-1)):D.setdefault((q[0]+i,q[1]+j),O)
        for q,p in D.items():
            if p!=O or q not in o or o[q]==O:o[q]=p
    if blade:                                                 # 鐮刀尖：先鼓起來再收細，往內彎
        D={};c0=.78
        for k in range(61):
            u=c0+(1-c0)*k/60;p,t,n=at(u);z=k/60;r=(.8+.85*math.sin(min(1,z*1.9)*math.pi/2)*(1-z)**.7)*big*(1-.65*z)
            cx,cy=p[0]-n[0]*2.6*z*z,p[1]-n[1]*2.6*z*z
            for y in range(int(cy)-4,int(cy)+5):
                for x in range(int(cx)-4,int(cx)+5):
                    if math.hypot(x-cx,y-cy)<=r+.15:s=(x-cx)*n[0]+(y-cy)*n[1];D[x,y]=BONE[0] if s>.5 else BONE[1] if s>-.4 else BONE[2]
        ink(D)
    for u,hook in nodes:
        p,t,n=at(u);D={}
        if hook:                                              # 倒勾：從骨節外側長出來、往翼根方向翹
            for k in range(25):
                z=k/24;cx=p[0]+n[0]*(1.2+4.6*z*hook)-t[0]*4.2*z*z*hook;cy=p[1]+n[1]*(1.2+4.6*z*hook)-t[1]*4.2*z*z*hook;r=.95*(1-z)+.3
                for y in range(int(cy)-3,int(cy)+4):
                    for x in range(int(cx)-3,int(cx)+4):
                        if math.hypot(x-cx,y-cy)<=r:D[x,y]=BONE[1] if z<.55 else BONE[0]
        for y in range(int(p[1])-5,int(p[1])+6):              # 骨節：兩端鼓起、中間一道黑縫
            for x in range(int(p[0])-5,int(p[0])+6):
                a=(x-p[0])*t[0]+(y-p[1])*t[1];s=(x-p[0])*n[0]+(y-p[1])*n[1]
                if (a/1.9)**2+(s/((2.15 if hook else 1.75)*big))**2<=1:D[x,y]=(66,58,82,255) if abs(a-.9)<.5 else BONE[0] if s>.9 and hook else BONE[1] if s>-.2 else BONE[2]
        ink(D)
    return o
