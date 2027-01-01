from PIL import Image
import numpy as np
a=np.asarray(Image.open('/mnt/user-data/uploads/89f52a5f-image.jpg').convert('RGB')).astype(int)
N=128;o=np.zeros((N,N,3),int)
for j in range(N):
    for i in range(N):o[j,i]=np.median(a[j*8+2:j*8+6,i*8+2:i*8+6].reshape(-1,3),axis=0)
bg=np.median(np.concatenate([o[:6].reshape(-1,3),o[:,:6].reshape(-1,3)]),axis=0);d=np.abs(o-bg).sum(2)<30
m=np.zeros((N,N),bool);st=[(0,0),(0,127),(127,0),(127,127)]
while st:
    y,x=st.pop()
    if 0<=y<N and 0<=x<N and not m[y,x] and d[y,x]:m[y,x]=True;st+=[(y+1,x),(y-1,x),(y,x+1),(y,x-1)]
# 封閉的洞：成片 3 格以上才算背景
lab={};
for y in range(N):
    for x in range(N):
        if d[y,x] and not m[y,x] and (y,x) not in lab:
            q=[(y,x)];c=[]
            lab[(y,x)]=1
            while q:
                p=q.pop();c.append(p)
                for dy,dx in((1,0),(-1,0),(0,1),(0,-1)):
                    r=(p[0]+dy,p[1]+dx)
                    if r not in lab and 0<=r[0]<N and 0<=r[1]<N and d[r] and not m[r]:lab[r]=1;q.append(r)
            print(len(c),c[0][::-1],end='; ')
            if c[0][::-1]==(76,78):
                for p in c:m[p]=True
I=Image.fromarray(np.dstack([o,np.where(m,0,255)]).astype('uint8'),'RGBA').transpose(0);I=I.crop(I.getbbox());print('\n',bg,I.size);I.save('/tmp/ref/ab1_full.png')
def down(I,f):
    w,h=round(I.width*f),round(I.height*f);A=np.asarray(I).astype(float);al=A[...,3:]/255
    pre=Image.fromarray((np.dstack([A[...,:3]*al,A[...,3]])).astype('uint8'),'RGBA');s=np.asarray(pre.resize((w,h),Image.BOX if 0 else Image.HAMMING)).astype(float)
    from PIL import ImageFilter;aa=s[...,3]/255;rgb=np.where(aa[...,None]>.05,s[...,:3]/np.maximum(aa[...,None],.05),0).clip(0,255);M=aa>.5
    P=Image.fromarray(np.asarray(I.convert('RGB')));pal=Image.new('P',(1,1));C=np.asarray(P.quantize(26,method=0).convert('RGB')).reshape(-1,3)[np.asarray(I)[...,3].reshape(-1)>0];C=np.unique(C,axis=0).tolist()+[[150,104,178],[112,72,140],[74,46,98],[214,206,182],[176,164,138]];pal.putpalette(sum(C,[])+[C[0][0],C[0][1],C[0][2]]*(256-len(C)))
    q=np.asarray(Image.fromarray(rgb.astype('uint8')).filter(ImageFilter.UnsharpMask(.8,90,0)).quantize(palette=pal,dither=0).convert('RGB'));r=np.dstack([q,np.where(M,255,0)]).astype('uint8')
    # 外框補黑
    E=M.copy()
    for y in range(h):
        for x in range(w):
            if M[y,x] and any(not(0<=y+b<h and 0<=x+c<w) or not M[y+b,x+c] for b,c in((1,0),(-1,0),(0,1),(0,-1))) and r[y,x,:3].sum()<330:r[y,x,:3]=(18,16,22)
    return Image.fromarray(r,'RGBA')
V=[('baal_big_body','baal_big_eyes')];B=Image.open('/home/claude/bigadventure/assets/npc/baal_big_body.png').convert('RGBA');B.alpha_composite(Image.open('/home/claude/bigadventure/assets/npc/baal_big_eyes.png').convert('RGBA'))
L=[(B,7),(down(I,.64),7),(down(I,.75),7),(I,7)]
for n,(v,_) in zip(('b','s','m','l'),L):v.save(f'/tmp/ref/ab1_{n}.png')
W=sum(v.width*s+50 for v,s in L);H=max(v.height*s for v,s in L)+30;z=Image.new('RGBA',(W,H),(211,180,128,255));x=20
for v,s in L:
    print(v.size);w=v.resize((v.width*s,v.height*s),0);z.alpha_composite(w,(x,H-15-w.height));x+=w.width+50
z.convert('RGB').save('/tmp/a2.png')
from PIL import ImageDraw,ImageFont
F=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-DemiLight.ttc',24)
P='/home/claude/bigadventure/assets/npc/'
Me=Image.open(P+'mephisto_big_body.png').convert('RGBA');Me.alpha_composite(Image.open(P+'mephisto_big_eyes.png').convert('RGBA'))
def skull(im,y0,y1):
    A=np.asarray(im).astype(int);L=(A[...,3]>0)&(A[...,0]>150)&(A[...,0]-A[...,2]<75)&(A[...,2]>110);r=[]
    for y in range(y0,y1):
        xs=np.where(L[y])[0];r.append((y,int(xs.min()),int(xs.max())) if len(xs) else (y,))
    return r
print(skull(Me,5,24))
K=[(Me,'梅菲斯托')]
for f,n in((.64,'A'),(.55,'D'),(.48,'E')):
    v=down(I,f);v.save(f'/tmp/ref/ab1_{n}.png');K.append((v,f'{n}　{v.width}×{v.height}'));print(n,skull(v,8,30))
K.append((B,'巴爾'))
s=5;W=sum(v.width*s+44 for v,_ in K)+10;H=62*s+60;z=Image.new('RGBA',(W,H),(211,180,128,255));D=ImageDraw.Draw(z);x=25
for v,n in K:
    w=v.resize((v.width*s,v.height*s),0);z.alpha_composite(w,(x,H-46-w.height));D.text((x+w.width//2,H-22),n,fill=(58,42,30),font=F,anchor='mm');x+=w.width+44
z.convert('RGB').save('/tmp/ref/亞巴頓第一階段_大小選擇.png');print(z.size)
