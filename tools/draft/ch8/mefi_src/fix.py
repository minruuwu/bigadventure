# 梅菲斯托真身：以使用者第一張圖為主，大角換成一節一節（去倒刺、角度不變）、下巴三根骨刺、去綠邊
from PIL import Image
import math
a=Image.open('/tmp/mf/a.png').convert('RGBA');W0,H0=a.size;W,H=W0+20,H0+6;PT=6                       # 右邊、下面加大給尾巴
o=Image.new('RGBA',(W,H+PT));o.paste(a,(0,PT));O=(8,4,8,255)
for x in range(W):                                             # 去綠邊
    for y in range(H+PT):
        r,g,b,A=o.getpixel((x,y))
        if A and g>r+6 and g>b+6:o.putpixel((x,y),O if g<90 else (0,0,0,0))
def clr(f):
    for x in range(W):
        for y in range(H):
            if f(x,y):o.putpixel((x,y+PT),(0,0,0,0))
clr(lambda x,y:y<=27 and x<=(50 if y<12 else 48) and x>=39)
clr(lambda x,y:y<=28 and 61<=x<=72 and not(x<=62 and y>=26))
C=[(214,178,98),(178,140,76),(134,102,58),(88,64,42),(34,20,18)]
HC=[(158,124,70),(126,95,54),(92,67,41),(61,43,31),(24,14,14)]          # 大角：比身體深暗
def smooth(P,n=14):
    Q=[P[0]]+P+[P[-1]];r=[]
    for i in range(1,len(Q)-2):
        p0,p1,p2,p3=Q[i-1:i+3]
        for k in range(n):
            t=k/n;r.append(tuple(.5*(2*p1[j]+(p2[j]-p0[j])*t+(2*p0[j]-5*p1[j]+4*p2[j]-p3[j])*t*t+(3*p1[j]-p0[j]-3*p2[j]+p3[j])*t**3) for j in(0,1)))
    return r+[P[-1]]
def horn(P,w0,w1,ring,side):
    Q=smooth(P);S=[0]
    for p,q in zip(Q,Q[1:]):S.append(S[-1]+math.dist(p,q))
    T=S[-1];E={};B={}
    for i,(cx,cy) in enumerate(Q):
        u=S[i]/T;A=Q[max(0,i-4)];Z=Q[min(len(Q)-1,i+4)];l=math.dist(A,Z) or 1;tx,ty=(Z[0]-A[0])/l,(Z[1]-A[1])/l
        # 每節靠上緣凸出、交界收窄，越往角尖節越短
        ph=(S[i]/(ring*(1-.35*u)))%1;tip=u>.8;w=w0+(w1-w0)*u**.9;base=u<.16
        if not tip and not base:w+=.6*(ph>.5)-.35*(ph<.3)
        for x in range(int(cx)-5,int(cx)+6):
            for y in range(int(cy)-5,int(cy)+6):
                d=math.hypot(x-cx,y-cy)
                if (d<=w or (x,y)==(round(cx),round(cy))) and d<B.get((x,y),9):
                    B[x,y]=d;s=((x-cx)*-ty+(y-cy)*tx)/max(w,.5)   # 左側受光
                    if -ty<0:s=-s
                    k=1 if s<-.35 else 2 if s<.3 else 3
                    if base:k=max(1,min(2,k))                            # 角根不刻節，直接接上頭骨
                    elif not tip:k=4 if ph<.3 else max(0,k-1) if ph>.7 else k
                    else:k=max(0,k-1)
                    E[x,y]=HC[k]+(255,)
    for (x,y) in list(E):
        for i,j in((1,0),(-1,0),(0,1),(0,-1)):
            if (x+i,y+j) not in E:E.setdefault((x+i,y+j),O)
    return E
def put(E,keep=lambda x,y:False):
    for (x,y),c in E.items():
        Y=y+PT
        if 0<=x<W and 0<=Y<H+PT and not(o.getpixel((x,Y))[3] and keep(x,y) and (sum(o.getpixel((x,Y))[:3])>90 if c==O else 49<x<61.5 and y>26)):o.putpixel((x,Y),c)
k=lambda x,y:y>24                                       # 角的黑框不蓋到頭骨
for x,y in [(x,y) for x in(*range(47,52),*range(58,64)) for y in range(26,33)]:   # 接縫的黑影補成骨頭暗色
    p=o.getpixel((x,y+PT))
    if p[3] and sum(p[:3])<170:
        N=[q for q in(o.getpixel((x+a,y+PT+b)) for a in(-2,-1,0,1,2) for b in(-2,-1,0,1)) if q[3] and sum(q[:3])>230 and q[0]<220]
        if N:o.putpixel((x,y+PT),tuple(int(sum(q[v] for q in N)/len(N)*(.72 if (x in(47,48,62,63)) else .84)) for v in(0,1,2))+(255,))
put(horn([(49.3,29.6),(45.4,27.3),(42.6,22.5),(42.4,17),(44.1,11.5),(46.4,6.5),(47.8,2.5),(48.4,-2)],2.3,.1,3.8,-1),k)
put(horn([(61,29.6),(65,27),(68,22.5),(68.6,17.5),(67.2,12),(64.8,7),(63.3,2.5),(62.6,-2)],2.7,.1,4,1),k)
def spike(x0,y0,x1,y1,w):                                     # 下巴骨刺
    E={};n=30
    for i in range(n+1):
        u=i/n;cx=x0+(x1-x0)*u;cy=y0+(y1-y0)*u;r=w*(1-u)+.2
        for x in range(int(cx)-3,int(cx)+4):
            if abs(x-cx)<=r:E[x,round(cy)]=C[1 if x<cx-.1 else 2] if u<.8 else C[0]+(255,)
    for (x,y) in list(E):
        for i,j in((1,0),(-1,0),(0,1)):
            if (x+i,y+j) not in E:E[x+i,y+j]=O
    return E
for s in((51.2,45,50.6,47.2,.4),(57.6,45,58.3,48.6,.75),(54.4,46,54.2,50.2,.8)):put(spike(*s))
# 尾巴：接在原本斷掉的地方，從手後面穿出去、微微往下收成尖（只補透明的格子，手不動）
Q=smooth([(84,99.5),(91,97.5),(99,97.8),(107,100.5),(114,104.5),(120,109),(125,114)],24);S=[0]
for p,q in zip(Q,Q[1:]):S.append(S[-1]+math.dist(p,q))
T=S[-1];E={};B={};J=[]
for i,(cx,cy) in enumerate(Q):
    u=S[i]/T;A=Q[max(0,i-5)];Z=Q[min(len(Q)-1,i+5)];l=math.dist(A,Z);tx,ty=(Z[0]-A[0])/l,(Z[1]-A[1])/l;K=(S[i]/5.2)*(1+.25*u);n=int(K);ph=K-n;w=2.7*(1-u)**.6+.05
    if u<.9:w+=.55*(.3<ph<.85)-.7*(ph<.22)
    if (not J or J[-1][0]!=n) and ph>.5 and u<.8:J.append((n,cx,cy,tx,ty,w,u))
    for x in range(int(cx)-5,int(cx)+6):
        for y in range(int(cy)-5,int(cy)+6):
            d=math.hypot(x-cx,y-cy)
            if (d<=w or (x,y)==(round(cx),round(cy))) and d<B.get((x,y),9):
                B[x,y]=d;s=((x-cx)*-ty+(y-cy)*tx)/max(w,.5);q=4 if ph<.22 and u<.85 else 1 if s<-.5 and ph>.4 else 2 if s<.15 else 3
                E[x,y]=C[q]+(255,)
for n,cx,cy,tx,ty,w,u in J:                                     # 每節往上鉤的刺
    for v in range(8):
        z=v/7;L=3.4*(1-.45*u);X=round(cx+ty*(w+L*z)+tx*L*.7*z*z);Y=round(cy-tx*(w+L*z)+ty*L*.7*z*z);E[X,Y]=C[1 if z>.5 else 2]+(255,)
for (x,y) in list(E):
    for i,j in((1,0),(-1,0),(0,1),(0,-1)):
        if (x+i,y+j) not in E:E[x+i,y+j]=O
E={q:tuple(int(v*.8) for v in c[:3])+(255,) for q,c in E.items()}   # 跟原本的脊椎同亮度
for (x,y),c in E.items():
    Y=y+PT
    if 86<=x<W and 0<=Y<H+PT and (o.getpixel((x,Y))[3]==0 or (x>=101 and c!=O and sum(o.getpixel((x,Y))[:3])<40 and o.getpixel((min(W-1,x+1),Y))[3]==0 and False)):o.putpixel((x,Y),c)
o.save('/tmp/mf/mefi.png');print(o.size,o.getbbox())
z=8;v=Image.new('RGB',(W*z,(H+PT)*z),(44,34,46));p=o.resize(v.size,0);v.paste(p,(0,0),p);v.save('/tmp/mf/梅菲斯托真身.png')
