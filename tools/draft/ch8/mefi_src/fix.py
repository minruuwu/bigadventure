# 梅菲斯托真身：以使用者第一張圖為主，大角換成一節一節（去倒刺、角度不變）、下巴三根骨刺、去綠邊
from PIL import Image
import math
a=Image.open('/tmp/mf/a.png').convert('RGBA');W,H=a.size;PT=6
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
        ph=(S[i]/(ring*(1-.35*u)))%1;tip=u>.8;w=w0+(w1-w0)*u**.9
        if not tip:w+=.6*(ph>.5)-.35*(ph<.3)
        for x in range(int(cx)-5,int(cx)+6):
            for y in range(int(cy)-5,int(cy)+6):
                d=math.hypot(x-cx,y-cy)
                if d<=w and d<B.get((x,y),9):
                    B[x,y]=d;s=((x-cx)*-ty+(y-cy)*tx)/max(w,.5)   # 左側受光
                    if -ty<0:s=-s
                    k=1 if s<-.35 else 2 if s<.3 else 3
                    if not tip:k=4 if ph<.3 else max(0,k-1) if ph>.7 else k
                    else:k=max(0,k-1)
                    E[x,y]=C[k]+(255,)
    for (x,y) in list(E):
        for i,j in((1,0),(-1,0),(0,1),(0,-1)):
            if (x+i,y+j) not in E:E.setdefault((x+i,y+j),O)
    return E
def put(E,keep=lambda x,y:False):
    for (x,y),c in E.items():
        Y=y+PT
        if 0<=x<W and 0<=Y<H+PT and not(c==O and o.getpixel((x,Y))[3] and sum(o.getpixel((x,Y))[:3])>90 and keep(x,y)):o.putpixel((x,Y),c)
k=lambda x,y:y>24
put(horn([(49.5,30),(46.3,27),(44.6,22),(44.8,17),(46.3,12),(48,7),(48.5,3),(48.5,0)],2.3,.62,3.8,-1),k)
put(horn([(60.5,30),(64,26.5),(66,22),(66.2,17.5),(65,13),(63.4,8),(62.6,3),(62.3,0)],2.7,.62,4,1),k)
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
for s in((51,45,50,48.8,.5),(57.8,45,58.8,50.8,.85),(54.4,46,54,53,.85)):put(spike(*s))
o.save('/tmp/mf/mefi.png');print(o.size,o.getbbox())
z=7;bg=(44,34,46);v=Image.new('RGB',(W*z*2+10,(H+PT)*z),bg)
p=a.resize((W*z,H*z),0);v.paste(p,(0,PT*z),p);p=o.resize((W*z,(H+PT)*z),0);v.paste(p,(W*z+10,0),p);v.save('/tmp/mf/cmp.png')
