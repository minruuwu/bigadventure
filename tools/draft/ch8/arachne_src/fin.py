from PIL import Image
im=Image.open('/tmp/ar/arachne.png');W,H=im.size;P=im.load();O=(3,1,10,255)
N=((1,0),(-1,0),(0,1),(0,-1))
# 去掉孤立小點
seen=set()
for x in range(W):
    for y in range(H):
        if P[x,y][3] and (x,y) not in seen:
            q=[(x,y)];seen.add((x,y))
            for a,b in q:
                for i in(-1,0,1):
                    for j in(-1,0,1):
                        n=(a+i,b+j)
                        if 0<=n[0]<W and 0<=n[1]<H and n not in seen and P[n][3]:seen.add(n);q.append(n)
            if len(q)<12:
                print('去掉',q)
                for c in q:P[c]=(0,0,0,0)
# 接縫處缺的黑邊補起來
add=[(x+i,y+j) for x in range(W) for y in range(H) if P[x,y][3] and sum(P[x,y][:3])>45 for i,j in N if 0<=x+i<W and 0<=y+j<H and not P[x+i,y+j][3]]
print('補黑邊',len(set(add)))
for c in add:P[c]=O
im.save('/tmp/ar/arachne.png')
z=7;v=Image.new('RGBA',(W*z*2,H*z),(200,150,95,255));v.paste((34,28,44,255),(W*z,0,W*z*2,H*z));B=im.resize((W*z,H*z),0);v.alpha_composite(B,(0,0));v.alpha_composite(B,(W*z,0));v.save('/tmp/ar/艾瑞絲涅真身_合成.png')
