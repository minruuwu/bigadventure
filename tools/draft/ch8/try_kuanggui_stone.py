import sys
from PIL import Image,ImageDraw
S=[(28,37,46),(34,40,50),(42,50,57),(50,63,67),(56,71,73),(63,80,79),(70,89,85),(84,106,100)]
K=(5,5,17)
def stone(im,memb):
    o=im.copy();p=o.load();q=im.load()
    X0,X1,Y0,Y1=242,331,42,143
    m={(x,y) for x in range(X0,X1) for y in range(Y0,Y1) if q[x,y] in S[1:]}
    skull={(x,y) for x in range(277,293) for y in range(57,76)}
    fill=set()
    if memb:
        for f in(lambda x:x,lambda x:573-x):
            M=Image.new('1',im.size);d=ImageDraw.Draw(M)
            P=[(271,51),(258,59),(248,70),(244,94),(248,86),(254,95),(258,82),(265,83),(269,76),(277,76),(272,62)]
            d.polygon([(f(x),y) for x,y in P],fill=1);l=M.load()
            fill|={(x,y) for x in range(X0,X1) for y in range(Y0,Y1) if l[x,y]}
        fill-=m|skull
        for x,y in fill:
            c=S[1] if (x+y)%7 and y<80 else S[0]
            p[x,y]=c
        # 膜上的裂痕
        for ck in([(252,66),(253,67),(253,68),(254,69),(254,70),(255,71)],[(315,63),(314,64),(314,65),(313,66),(312,67),(312,68)],[(266,64),(267,65),(267,66),(268,67)]):
            for c in ck:
                if c in fill:p[c]=K
    th={}
    for x in range(X0,X1):
        for y in range(Y0,Y1):
            if (x,y) in m or (x,y) in skull:continue
            if (x-1,y) in m:th[x,y]=S[2]
            elif (x,y-1) in m or (x-1,y-1) in m:th[x,y]=S[1] if not memb or (x,y) not in fill else S[0]
    for k,c in th.items():p[k]=c
    # 肋骨裡面是實心的石頭
    for y in range(77,95):
        for x in range(278,295):
            if p[x,y] not in S and (x-286)**2/72+(y-85)**2/90<1:p[x,y]=S[0]
    body=m|set(th)|fill
    for x in range(X0,X1):
        for y in range(Y0,Y1):
            if (x,y) in body or (x,y) in skull or p[x,y] in S:continue
            if any((x+a,y+b) in body for a,b in((1,0),(-1,0),(0,1),(0,-1))):p[x,y]=K
    return o
im=Image.open('bg/statues_3.png').convert('RGB')
z=Image.new('RGB',(1560,1020))
for i,o in enumerate((im,stone(im,0),stone(im,1))):
    c=o.crop((236,30,338,172));z.paste(c.resize((510,710),0),(i*520,0));z.paste(o.resize((516,288),0),(i*520,722))
    if i:o.save('/tmp/s3_%d.png'%i)
z.save('/tmp/f.png')
