# 腹部：一節節疊起來的角質甲片（不用骷髏、不長大刺）
def abdomen(D):
    seed=(20+70,4+70);dark=lambda p:sum(p[:3])<24
    reg={seed};q=[seed]
    for c in q:
        for i,j in((1,0),(-1,0),(0,1),(0,-1)):
            n=(c[0]+i,c[1]+j)
            if n in D and n not in reg and not dark(D[n]) and n[0]>=20+44:reg.add(n);q.append(n)
    edge={(x+i,y+j) for x,y in reg for i in(-1,0,1) for j in(-1,0,1) if (x+i,y+j) in D and (x+i,y+j) not in reg and any((x+i+a,y+j+b) not in D for a in(-1,0,1) for b in(-1,0,1))}
    for c in edge:
        if c[0]>=90:del D[c]
    TOP=[(88,57.6),(94,58.2),(102,58.4),(110,58.9),(116,59.5),(120,58.9),(123,57.2),(125.6,54.6)];REAR=[(125.6,55),(124,58.6),(121.5,61.4),(117.8,63.8),(114.8,67.6),(112.9,72),(111.3,78),(109.8,85),(106,92)]
    def ip(T,v,a,b):
        for p,q in zip(T,T[1:]):
            lo,hi=sorted((p[a],q[a]))
            if lo<=v<=hi and hi>lo:return p[b]+(q[b]-p[b])*(v-p[a])/(q[a]-p[a])
    for y in range(54,92):
        for x in range(88,126):
            tp=ip(TOP,x,0,1);rr=ip(REAR,y,1,0) if y>=55 else 125.6
            if tp is not None and y>=tp and rr is not None and x<=rr and (x,y) not in D:reg.add((x,y))
    cx,cy,rx,ry=20+68,4+76,23.5,23.;ax,ay=20+40,4+80      # 腹部中心、甲片環繞的起點（腰）
    PAL=((20,17,26),(31,30,40),(44,45,57),(62,63,78),(88,88,106));RIM=((74,72,90),(112,110,130),(158,154,176))
    def band(x,y):
        r=math.hypot(x-ax,(y-ay)*.92);a=math.atan2(y-ay,x-ax)
        r+=1.5*abs(math.sin(a*7))                           # 甲片邊緣微微的波浪缺口
        return (r-13)/9.2
    for (x,y) in reg:
        b=band(x,y);k=math.floor(b);v=b-k
        nx,ny=(x-cx)/rx,(y-cy)/ry;nx=max(-1,min(1,nx));nz=math.sqrt(max(0,1-nx*nx-ny*ny));l=-.35*nx-.72*ny+.5*nz
        l+=.28*(v-.45)                                      # 每片往外緣翹起
        if v>.9:c=(70,40,104) if l>.05 else (40,24,62)       # 甲片之間的縫：透出暗紫光
        elif v<.1:c=(6,4,13)
        elif v>.76:c=RIM[2 if l>.62 else 1 if l>.2 else 0]
        else:
            g=min(4,max(0,int((l+.28)*3.6)))
            a=math.atan2(y-ay,x-ax)
            if math.sin(a*46+k*2)>.72 and g>0:g-=1          # 角質的細紋
            c=PAL[g]
        D[x,y]=c+(255,)
    for (x,y) in reg:                                         # 尾尖：硬的灰白角質，越尖越亮
        d=math.hypot(x-125,(y-57)*1.0)
        if d<12.5 and band(x,y)>0:D[x,y]=((8,5,15) if d>11.4 else (84,48,124) if d>10.4 else RIM[0] if y>61.5+(122-x)*.3 else RIM[2] if d<4.5 or y<60.5 else RIM[1])+(255,)
    for (x,y) in list(reg):
        for a,b in((1,0),(-1,0),(0,1),(0,-1)):D.setdefault((x+a,y+b),O)
    return reg

ABD=abdomen(new)                                          # 腹部的格子，給蛛網光陣分前後層用
