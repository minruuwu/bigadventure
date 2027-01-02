# 梅菲斯托骨翼：一階段收在背後、二階段張開＋血液翼膜（靜態）。座標＝本體圖的格子
from PIL import Image
import math,random
B=Image.open('/tmp/mf/mefi.png').convert('RGBA');OX,OY=62,80;W,H=264,206;O=(8,4,8,255)
PAL=[(176,142,84),(134,102,58),(98,72,44),(64,45,32),(30,18,16)]
def seg(P,w,E,dim=1,spike=True,side=1,tip=True):
    """P＝關節點：節與節之間是直的硬骨頭，兩端粗、中間細；關節外側有往上鉤的刺"""
    S={}
    def dot(cx,cy,r,nx,ny):
        for x in range(int(cx)-5,int(cx)+6):
            for y in range(int(cy)-5,int(cy)+6):
                d=math.hypot(x-cx,y-cy)
                if d<=r or (x,y)==(round(cx),round(cy)):
                    s=((x-cx)*nx+(y-cy)*ny)/max(r,.6);k=0 if s<-.55 else 1 if s<.05 else 2 if s<.6 else 3
                    if (x,y) not in S or S[x,y][0]>d:S[x,y]=(d,k)
    n=len(P)-1
    for i,(a,b) in enumerate(zip(P,P[1:])):
        L=math.dist(a,b);tx,ty=(b[0]-a[0])/L,(b[1]-a[1])/L;nx,ny=(-ty,tx)
        if nx*.5+ny<0:nx,ny=-nx,-ny
        bw=w*(1-.2*i);last=i==n-1 and tip
        for j in range(int(L*2)+1):
            z=j/(L*2);r=bw*(.62+.38*abs(2*z-1)**2.2)
            if last:r=bw*(1-z)**.7*.85+.1
            bow=math.sin(z*math.pi)*L*.035*side;dot(a[0]+tx*L*z+ty*bow,a[1]+ty*L*z-tx*bow,r,nx,ny)
    for (x,y),(d,k) in S.items():E[x,y]=tuple(int(v*dim) for v in PAL[k])+(255,)
    for i in range(1,len(P)-1):                                   # 關節：圓球＋一圈暗縫
        cx,cy=P[i];a,b=P[i-1],P[i+1];r=w*(1.28-.16*i)
        for x in range(int(cx)-5,int(cx)+6):
            for y in range(int(cy)-5,int(cy)+6):
                d=math.hypot(x-cx,y-cy)
                if d<=r:E[x,y]=tuple(int(v*dim) for v in PAL[0 if (x-cx)+(y-cy)*1.3<-.6 else 1 if (x-cx)+(y-cy)<1.2 else 3])+(255,)
                elif d<=r+.8 and (x,y) in S:E[x,y]=tuple(int(v*dim) for v in PAL[4])+(255,)
        if spike:
            l=math.dist(a,b) or 1;ux,uy=(b[1]-a[1])/l,-(b[0]-a[0])/l      # 手背方向（關節外側）
            if uy>0 or (abs(uy)<.2 and ux*side<0):ux,uy=-ux,-uy
            for j in range(16):
                z=j/15;q=(1-z)*1.1
                X=cx+ux*(r+5.5*z);Y=cy+uy*(r+4*z)-3.6*z*z
                for o in(-1,0,1):
                    if abs(o)<=q:E[round(X+o),round(Y)]=tuple(int(v*dim) for v in PAL[0 if z>.5 else 1])+(255,)
def ink(E):
    for (x,y) in list(E):
        for i,j in((1,0),(-1,0),(0,1),(0,-1)):
            if (x+i,y+j) not in E:E[x+i,y+j]=O
    return E
def put(im,E):
    for (x,y),c in E.items():
        X,Y=x+OX,y+OY
        if 0<=X<W and 0<=Y<H:im.putpixel((X,Y),c)
def over(im,X,Y,c,a):
    if 0<=X<W and 0<=Y<H and a>0:
        p=im.getpixel((X,Y));A=a+p[3]/255*(1-a);im.putpixel((X,Y),tuple(int((c[i]*a+p[i]*p[3]/255*(1-a))/A) for i in range(3))+(int(A*255),))
def at(P,t):
    L=[math.dist(a,b) for a,b in zip(P,P[1:])];s=t*sum(L)
    for (a,b),l in zip(zip(P,P[1:]),L):
        if s<=l:return a[0]+(b[0]-a[0])*s/l,a[1]+(b[1]-a[1])*s/l
        s-=l
    return P[-1]
def membrane(im,A,C,sag,seed):
    """A、C 兩根骨頭之間的血膜：靠骨頭厚而暗，中間薄而透，下緣破碎滴血"""
    R=random.Random(seed);N=[R.uniform(-1,1) for _ in range(14)];M={};edge={}
    nz=lambda s:sum(N[i]*math.sin(s*(5+i*3.1)+N[13-i]*6) for i in range(5))*.022
    V=[(R.uniform(.12,.88),R.uniform(-1,1)*3,R.uniform(.5,1)) for _ in range(3)]
    for si in range(161):
        s=si/160;lim=1-sag*math.sin(math.pi*s)**.8+nz(s)*math.sin(math.pi*s)*2
        for ti in range(241):
            t=ti/240
            if t>lim or t<.02:continue
            a,c=at(A,t),at(C,t);x=a[0]+(c[0]-a[0])*s;y=a[1]+(c[1]-a[1])*s+math.sin(math.pi*s)*2.2*t
            e=min(s,1-s)*2;v=min(abs(s-(v0+.07*math.sin(t*6+p)))*math.dist(a,c)*(1/k) for v0,p,k in V)
            f=lim-t;q=(round(x),round(y));g=math.sin(s*23+seed+math.sin(t*5)*1.2)+.7*math.sin(t*9+s*4+seed)
            if f<.03:z=((232,48,52),.95)
            elif f<.075:z=((150,14,26),.88)
            elif v<.75 and t>.1:z=((70,4,16),.86)
            elif e<.16:z=((88,6,18),.88)
            elif g>1.25 and t>.25:z=((190,30,40),.74)
            elif e<.45:z=((132,12,26),.74)
            else:z=((168,20,32),.62)
            if q not in M or z[1]>M[q][1]:M[q]=z
            if f<.02:edge[q[0]]=max(edge.get(q[0],-99),q[1])
    for (x,y),(c,a) in M.items():over(im,x+OX,y+OY,c,a)
    xs=sorted(edge)
    for x in xs[3:-3]:                                             # 滴下來的血
        if R.random()<.17:
            L=R.randint(3,10)
            for j in range(L):over(im,x+OX,edge[x]+j+OY,(220,40,46) if j>L-3 else (140,12,24),.95)
            over(im,x+1+OX,edge[x]+L-1+OY,(150,14,26),.95);over(im,x+1+OX,edge[x]+L-2+OY,(110,8,20),.95)
            if R.random()<.5:over(im,x+OX,edge[x]+L+3+OY,(200,30,40),.9)
def body(im,glow):
    c=(57+OX,65+OY)
    im.alpha_composite(B,(OX,OY))
    if glow:
        for x in range(W):
            for y in range(H):
                d=math.hypot(x-c[0],y-c[1])
                if 6.5<d<26 and im.getpixel((x,y))[3]:over(im,x,y,(255,40,44),round((1-d/26)**1.6*6)/6*.5)
FOLD=dict(R=dict(arm=[(69,56),(76,32),(79,4)],f=[[(79,4),(84,38),(80,66),(70,88)],[(79,4),(91,36),(90,68),(79,95)],[(79,4),(97,32),(98,68),(88,104)],[(79,4),(105,30),(110,69),(101,110)],[(79,4),(112,24),(124,63),(119,110)]]),
          L=dict(arm=[(47,56),(39,34),(35,10)],f=[[(35,10),(37,42),(41,68),(48,86)],[(35,10),(32,40),(35,68),(42,92)],[(35,10),(27,38),(28,68),(35,98)],[(35,10),(21,36),(19,70),(25,102)],[(35,10),(14,30),(7,65),(11,102)]]))
OPEN=dict(R=dict(arm=[(69,56),(92,38),(100,8)],f=[[(100.0, 8.0), (120.4, -17.2), (149.2, -42.4), (175.6, -65.2)], [(100.0, 8.0), (131.2, -0.4), (163.6, -4.0), (192.4, 0.8)], [(100.0, 8.0), (126.4, 26.0), (150.4, 48.8), (167.2, 75.2)], [(100, 8), (115, 32), (125, 60), (129, 86)], [(100, 8), (103.5, 34), (102.5, 60), (95, 81)]],end=[(100,8),(92,38),(78,58),(76,80)]),
          L=dict(arm=[(47,56),(29,40),(23,14)],f=[[(23.0, 14.0), (5.9, -9.2), (-18.3, -32.4), (-40.5, -53.3)], [(23.0, 14.0), (-3.2, 6.3), (-30.4, 3.0), (-54.6, 7.4)], [(23.0, 14.0), (0.8, 30.6), (-19.3, 51.5), (-33.4, 75.8)], [(23.0, 14.0), (10.4, 36.1), (2.0, 61.8), (-1.4, 85.8)], [(23.0, 14.0), (20.1, 37.9), (20.9, 61.8), (27.2, 81.2)]],end=[(23,14),(29,40),(40,58),(42,78)]))
def scene(P,blood):
    im=Image.new('RGBA',(W,H))
    for k in('L','R'):
        w=P[k];g=.86 if k=='L' else 1;sd=-1 if k=='L' else 1
        if blood:
            F=w['f']
            [membrane(im,F[i],F[i+1],(.34,.32,.3,.28)[i],3+i*9+ord(k)) for i in(3,2,1,0)]   # 最後一段停在最內側的骨頭，不接背部
        dim=.92 if blood else .74
        for fi,f in list(enumerate(w['f']))[::-1 if blood else 1]:
            E={};seg(f,(2,2,1.9,1.7,1.5)[fi if blood else 4-fi]*g,E,dim*(.94 if k=='L' else 1),side=sd);put(im,ink(E))
        E={};seg(w['arm'],2.7*g,E,dim*(.94 if k=='L' else 1),tip=False,side=sd);put(im,ink(E))
        cx,cy=w['arm'][-1];E={}                                     # 翼腕：大關節＋往上的長鉤
        for z in range(26):
            u=z/25;r=2.7*g*(1-u)**.8+.15;X=cx-sd*(-1.5+4*u*u);Y=cy-11*u
            for x in range(int(X)-4,int(X)+5):
                for y in range(int(Y)-4,int(Y)+5):
                    if math.hypot(x-X,y-Y)<=r:E[x,y]=tuple(int(v*dim) for v in PAL[0 if x<X-.3 else 1 if x<X+1 else 2])+(255,)
        put(im,ink(E))
    body(im,blood);return im
if __name__=='__main__':
    z=6;a=scene(FOLD,False);b=scene(OPEN,True);a.save('/tmp/mf/p1.png');b.save('/tmp/mf/p2.png')
    o=Image.new('RGB',(W*z,H*z*2+12),(38,30,42))
    for i,im in enumerate((a,b)):q=im.resize((W*z,H*z),0);o.paste(q,(0,i*(H*z+12)),q)
    o.save('/tmp/mf/梅菲斯托骨翼兩階段.png')
