# 腹部：水滴形，一節節往後收細，末端往上勾成螫針；縫隙透暗紫光
def abdomen(D):
    seed=(90,74);dk=lambda p:sum(p[:3])<24
    reg={seed};q=[seed]
    for c in q:
        for i,j in((1,0),(-1,0),(0,1),(0,-1)):
            n=(c[0]+i,c[1]+j)
            if n in D and n not in reg and not dk(D[n]) and n[0]>=64:reg.add(n);q.append(n)
    edge=set()                                                # 原本圓腹最外圈的黑邊也拿掉
    for (x,y) in reg:
        for i in(-1,0,1):
            for j in(-1,0,1):
                n=(x+i,y+j)
                if n in D and n not in reg and any((n[0]+a,n[1]+b) not in D for a in(-1,0,1) for b in(-1,0,1)):edge.add(n)
    for c in reg|edge:del D[c]
    P=smooth([(66,82),(76,79),(88,77),(100,78),(112,82),(122,83.5),(131,80.5),(136,73.5),(135.5,66),(130.5,61),(125,59.5)],20);N=len(P)-1
    S=[0]
    for a,b in zip(P,P[1:]):S.append(S[-1]+math.dist(a,b))
    K=[(0,15),(.16,19.5),(.3,18.5),(.45,13),(.58,8.6),(.7,5.8),(.8,4.4),(.86,4.6),(.9,3.6),(1,.3)]
    def rad(u):
        for (a,p),(b,r) in zip(K,K[1:]):
            if u<=b:return p+(r-p)*(u-a)/(b-a)
        return .3
    G=[];g=0                                                  # 甲片：越後面越短
    for i in range(N+1):
        if i:g+=(S[i]-S[i-1])/(rad(S[i]/S[-1])*.38+2.6)
        G.append(g)
    PAL=((20,17,26),(31,30,40),(44,45,57),(62,63,78),(88,88,106));RIM=((74,72,90),(112,110,130),(158,154,176));o={}
    for y in range(40,110):
        for x in range(60,146):
            i=min(range(N+1),key=lambda i:(P[i][0]-x)**2+(P[i][1]-y)**2);u=S[i]/S[-1];d=math.dist(P[i],(x,y));v=G[i]%1;st=u>.87
            r=rad(u)*(1 if st else .95+.11*v)
            if d>r:continue
            a=P[max(0,i-3)];b=P[min(N,i+3)];tx,ty=b[0]-a[0],b[1]-a[1];L=math.hypot(tx,ty) or 1;nx,ny=ty/L,-tx/L
            s=((x-P[i][0])*nx+(y-P[i][1])*ny)/max(r,.8)
            l=-.3*nx*s-.62*ny*s+.42*math.sqrt(max(0,1-s*s))+.22*(v-.45)
            if st:c=(206,202,220) if l>.5 else (139,132,156) if l>.1 else (91,86,108)          # 螫針：骨色
            else:
                w=(rad(u)*.38+2.6);e=1/w
                if v>1-e:c=(84,48,124) if l>.0 else (44,26,68)
                elif v<e and r>5:c=(6,4,13)
                elif v>1-2.6*e:c=RIM[2 if l>.5 else 1 if l>.12 else 0]
                else:
                    g=min(4,max(0,int((l+.3)*4)))
                    if math.sin(s*9+math.floor(G[i])*2)>.8 and g:g-=1
                    c=PAL[g]
            o[x,y]=c+(255,)
    for q in list(o):
        for i,j in((1,0),(-1,0),(0,1),(0,-1)):o.setdefault((q[0]+i,q[1]+j),O)
    return o
tail=abdomen(new)
