# 把地圖調成羊皮紙色調：灰黃漸層 55% + 原色 45% + 紙張紋理（產出 assets/worldmap/aethelan_v3.jpg）
import numpy as np
from PIL import Image
import sys
src=np.array(Image.open(sys.argv[1]).convert('RGB')).astype(np.float32)/255   # 已墊羊皮紙的完整地圖
paper=np.array(Image.open(sys.argv[2]).convert('RGB').resize((src.shape[1],src.shape[0]))).astype(np.float32)/255
L=src[...,0]*.3+src[...,1]*.59+src[...,2]*.11;L=np.clip((L-.5)*1.15+.52,0,1)
stops=[(0,(46,32,20)),(.35,(112,92,64)),(.65,(176,156,112)),(1,(236,222,182))]
xs=np.array([s[0] for s in stops]);cs=np.array([s[1] for s in stops],np.float32)/255
A=np.stack([np.interp(L,xs,cs[:,k]) for k in range(3)],-1)
pl=paper.mean(2,keepdims=True);tex=(pl-pl.mean())*.6
k=.45;o=np.clip(A*(1-k)+src*k+tex*(1-k),0,1)
Image.fromarray((o*255).astype(np.uint8)).resize((1080,1440),Image.LANCZOS).save(sys.argv[3],quality=88)
