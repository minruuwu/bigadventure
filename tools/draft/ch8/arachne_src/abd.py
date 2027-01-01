# 腹部：一節節疊起來的角質甲片（不用骷髏、不長大刺）
def abdomen(D):
    seed=(20+70,4+70);dark=lambda p:sum(p[:3])<24
    reg={seed};q=[seed]
    for c in q:
        for i,j in((1,0),(-1,0),(0,1),(0,-1)):
            n=(c[0]+i,c[1]+j)
            if n in D and n not in reg and not dark(D[n]) and n[0]>=20+44:reg.add(n);q.append(n)
    cx,cy,rx,ry=20+68,4+76,23.5,23.;ax,ay=20+40,4+80      # 腹部中心、甲片環繞的起點（腰）
    PAL=((20,17,26),(31,30,40),(44,45,57),(62,63,78),(88,88,106));RIM=((74,72,90),(112,110,130),(158,154,176))
    def band(x,y):
        r=math.hypot(x-ax,(y-ay)*.92);a=math.atan2(y-ay,x-ax)
        r+=1.5*abs(math.sin(a*7))                           # 甲片邊緣微微的波浪缺口
        return (r-13)/9.2
    for (x,y) in reg:
        b=band(x,y);k=math.floor(b);v=b-k
        nx,ny=(x-cx)/rx,(y-cy)/ry;nz=math.sqrt(max(0,1-nx*nx-ny*ny));l=-.35*nx-.72*ny+.5*nz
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
    # 輪廓：每片甲的外緣翹出來疊在下一片上，側面看是一階一階的
    add={}
    for (x,y) in reg:
        b=band(x,y);v=b-math.floor(b)
        for dx,dy in((0,-1),(1,-1),(1,0)):
            if (x+dx,y+dy) in D and sum(D[x+dx,y+dy][:3])<24 and (x+2*dx,y+2*dy) not in D and x>=20+62:
                h=3 if .66<v<.8 else 2 if .5<v<=.66 else 1 if .34<v<=.5 else 0
                for s in range(h):add[x+dx*(1+s),y+dy*(1+s)]=(RIM[2] if s==h-1 and dy else RIM[1] if s==h-1 else PAL[3])+(255,)
    near=lambda x,y:any((x+a,y+b) in D and (x+a,y+b) not in reg and sum(D[x+a,y+b][:3])>45 for a in range(-3,4) for b in range(-3,4))
    add={c:p for c,p in add.items() if not near(*c)}            # 不要黏到骨翼尖
    for c,p in add.items():D[c]=p
    for (x,y) in add:
        for a,b in((1,0),(-1,0),(0,1),(0,-1)):D.setdefault((x+a,y+b),O)
    print('腹部格數',len(reg))
abdomen(new)
