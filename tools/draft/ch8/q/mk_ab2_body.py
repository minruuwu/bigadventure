# 亞巴頓真身（圖鑑 Q 版）：128 格原圖 → 去背、翻成朝右、縮 .62、手補眼睛牙齒面具
from PIL import Image,ImageFilter,ImageEnhance
import numpy as np
a=np.asarray(Image.open('abaddon2_q_src.jpg').convert('RGB')).astype(int);N=128;o=np.zeros((N,N,3),int)
for j in range(N):
    for i in range(N):o[j,i]=np.median(a[j*8+2:j*8+6,i*8+2:i*8+6].reshape(-1,3),axis=0)
d=np.abs(o-115).sum(2)<30;m=np.zeros((N,N),bool);st=[(0,0)]
while st:
    y,x=st.pop()
    if 0<=y<N and 0<=x<N and not m[y,x] and d[y,x]:m[y,x]=True;st+=[(y+1,x),(y-1,x),(y,x+1),(y,x-1)]
I=Image.fromarray(np.dstack([o,np.where(m,0,255)]).astype('uint8'),'RGBA').transpose(0);I=I.crop(I.getbbox())
f=.62;w,h=round(I.width*f),round(I.height*f);A=np.asarray(I).astype(float)
s=np.asarray(Image.fromarray(np.dstack([A[...,:3]*A[...,3:]/255,A[...,3]]).astype('uint8'),'RGBA').resize((w,h),Image.HAMMING)).astype(float)
al=s[...,3:]/255;M=al[...,0]>.5;rgb=np.where(al>.05,s[...,:3]/np.maximum(al,.05),0).clip(0,255).astype('uint8')
im=Image.fromarray(rgb).filter(ImageFilter.UnsharpMask(.8,70,0));im=ImageEnhance.Brightness(ImageEnhance.Color(im).enhance(1.5)).enhance(1.12)
flat=Image.fromarray(np.asarray(im)[M][None]).quantize(36,method=2);r=np.asarray(im.quantize(palette=flat,dither=0).convert('RGB')).copy()
# 單格雜點：四鄰都比它暗很多就拉平
L=r.sum(2).astype(int)
for y in range(h):
    for x in range(w):
        if M[y,x] and any(not(0<=y+b<h and 0<=x+c<w) or not M[y+b,x+c] for b,c in((1,0),(-1,0),(0,1),(0,-1))):r[y,x]=(20,14,28)
b=Image.fromarray(np.dstack([r,np.where(M,255,0)]).astype('uint8'),'RGBA').copy();p=b.load()
K=(20,14,28,255);D=(40,26,54,255);V=(104,66,150,255);BO=(226,216,206,255);WH=(232,228,238,255);SH=(176,166,190,255);CR=(38,30,48,255)
def row(x,y,t):
    for i,c in enumerate(t):
        if c!='.':p[x+i,y]={'k':K,'d':D,'v':V,'b':BO,'w':WH,'s':SH,'c':CR,'W':(255,255,255,255)}[c]
for y,t in enumerate(('.dvkddkvd.','kdddkkdddk','kWWkkkkWWk','kWWkddkWWk','kkkkddkkkk','dvkkkkkkvd','kbkbkbkbkd','kbbbbbbbbk','kkkkkkkkkk')):row(19,20+y,t)
for y,t in enumerate(('kkwwwkkk','kwwcwwsk','kwwwcwsk','kccwwccs','kwcwwcws','kkwwwwsk','kkwccwsk','kkkwwskk')):row(20,31+y,t[::-1])   # 面具左右翻
p[29,1]=p[30,2];p[30,2]=(0,0,0,0)   # 右角尖收尖：右上那格移到左上方
b.save('abaddon2_q_body.png');print(b.size)
