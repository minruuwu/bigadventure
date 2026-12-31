# 三組石像背景的手修：妒煞截掉下巴、恐噩拿掉眼睛＋半圓裂開的角質頭冠＋翅膀上的眼睛
import math,os
from PIL import Image
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'bg')
BG=(2,2,16);K=(5,5,17)
T=[(18,17,26),(28,30,41),(34,40,50),(42,50,57),(50,63,67),(56,71,73),(63,80,79),(70,89,85)]
def lum(c):return c[0]*.3+c[1]*.59+c[2]*.11
def tone(c):
    if lum(c)<14:return -1
    return min(range(len(T)),key=lambda i:abs(lum(T[i])-lum(c)))
def eye(p,x,y):
    H=(84,106,100);M=T[5]
    for dy,row in enumerate(['.kkkkk.','kkHHHkk','kHkWkHk','kkMMMkk','.kkkkk.']):
        for dx,c in enumerate(row):
            if c!='.':p[x-3+dx,y-2+dy]={'k':K,'H':H,'M':M,'W':(120,146,136)}[c]
def jaw(im):
    """妒煞：照使用者圈的範圍截掉下巴，露出來的地方補回壁龕的暗處和磚牆"""
    o=im.copy();p=o.load()
    M=p[143,66];B=p[143,56]                        # 磚縫、磚面
    keep={(x,y) for x in(153,154) for y in range(39,44)}      # 上排獠牙
    for y in range(40,66):
        for x in range(148,162):
            if (x,y) in keep:continue
            if y<41 and x>=155:continue             # 上顎
            if y>=62 and x>=161 or y>=64 and x>=160:continue  # 鬍子
            if y<55:p[x,y]=BG;continue
            brick=(55<=y<=57 and x not in(148,156)) or (59<=y<=60 and x not in(149,157)) or (62<=y<=65 and x not in(147,155))
            p[x,y]=B if brick else M
    # 蛇嘴左右兩片邊照使用者畫的線：右邊包到人臉右上，左邊接到人頭左上，中間是上顎內側
    red=im.getpixel((158,40));dr=im.getpixel((149,37))
    R=[(159,40),(162,42),(165,44),(169,45),(172,46),(174,48),(174,50)]
    L=[(148,41),(151,44),(155,46),(158,48),(161,50)]
    def at(P,x):
        for (ax,ay),(bx,by) in zip(P,P[1:]):
            if ax<=x<=bx and bx>ax:return ay+(by-ay)*(x-ax)/(bx-ax)
    face={(x,y) for y in range(46,56) for x in range(162,175) if not(x<=164 and y<=47)}
    top={148:38,149:38,150:38,151:38,152:38,153:39,154:39,155:39,156:40,157:40,158:41,159:41,160:41}
    for x in range(148,166):
        t=top.get(x) or int(round(at(R,x)))
        b=at(L,x) if x<=161 else 50
        for y in range(t,int(round(b))+1):
            if (x,y) in keep or (x,y) in face:continue
            d=(x-148)/17                              # 越靠近人頭越深
            c=(44,22,32) if (x+y//2)%4==0 else (31,17,27)
            p[x,y]=tuple(int(v*(1-.45*d)) for v in c)
    def line(P,c):
        for (ax,ay),(bx,by) in zip(P,P[1:]):
            n=max(abs(bx-ax),abs(by-ay))
            for k in range(n+1):
                q=(round(ax+(bx-ax)*k/n),round(ay+(by-ay)*k/n))
                if q not in keep:p[q]=c
    line(R,red)
    line(L,red)
    SK=[(56,71,73),(63,80,79),(50,63,67)]
    for x in range(149,162):                          # 左邊那片嘴皮
        y=int(round(at(L,x)))+1;p[x,y]=SK[1] if x<156 else SK[0] if x<160 else SK[2]
    for x in(151,156):                                # 左排小牙
        y=int(round(at(L,x)))+1;p[x,y]=(70,89,85);p[x,y+1]=(70,89,85);p[x,y+2]=(56,71,73)
    return o
def fear(im):
    o=im.copy();p=o.load()
    for y in range(29,51):
        for x in range(274,299):p[x,y]=BG
    cx,cy=286,51
    # 角質頭冠：一整塊半圓的角質殼，從半張臉往上長，中間裂開一大道、旁邊幾道細裂縫
    RX,RY=18.5,21.5;cyc=cy
    # 裂縫用折線手排（相對臉中心，x 右、y 上），寬度往外變大
    CR=[([(0,4),(1,8),(-1,12),(1,16),(0,23)],[.6,.8,1.2,1.9,2.6]),
        ([(-5,7),(-8,9),(-9,13),(-13,17)],[.4,.6,.8,1.3]),
        ([(6,6),(8,10),(11,11),(14,16)],[.4,.6,.8,1.3]),
        ([(-10,4),(-14,5),(-19,8)],[.4,.5,1.0]),
        ([(11,3),(15,5),(20,6)],[.4,.5,1.0])]
    def crack(X,Y):
        best=9
        for P,W in CR:
            for k in range(len(P)-1):
                (ax,ay),(bx,by)=P[k],P[k+1];vx,vy=bx-ax,by-ay;t=max(0,min(1,((X-ax)*vx+(Y-ay)*vy)/(vx*vx+vy*vy)))
                best=min(best,math.hypot(X-ax-vx*t,Y-ay-vy*t)-(W[k]+(W[k+1]-W[k])*t))
        return best
    chip={0:.0,1:-.03,2:.02,3:-.05,4:.0,5:.03,6:-.02,7:-.06,8:.01,9:.03,10:-.04,11:.0}
    def edge(a):return 1+chip[int(max(0,min(179,a))/15)]
    inside=set()
    for y in range(26,54):
        for x in range(264,309):
            X,Y=x-cx,cyc-y
            if Y<-1+max(0,abs(X)-6)*.34:continue      # 底邊往外斜上去，像從半張臉長出來
            r=math.hypot(X/RX,Y/RY);a=math.degrees(math.atan2(max(0,Y),X))
            if r<=edge(a):inside.add((x,y))
    for x,y in list(inside):
        for ddx,ddy in((1,0),(-1,0),(0,1),(0,-1)):
            q=(x+ddx,y+ddy)
            if q not in inside:p[q]=K
    for x,y in inside:
        X,Y=x-cx,cyc-y;r=math.hypot(X/RX,Y/RY);d=crack(X,Y)
        if d<=0:p[x,y]=K;continue
        rim=any((x+a,y+b) not in inside for a,b in((1,0),(-1,0),(0,-1)))
        b=5 if X<-3 else 4 if X<7 else 3
        if .50<r<.56 or .76<r<.82:b-=1                # 兩道生長紋
        if rim:b=7 if X<4 else 5
        elif crack(X+1,Y)<=0:b=6 if X<8 else 5         # 裂口受光的邊
        elif crack(X-1,Y)<=0:b-=1
        if r<.24:b-=1
        p[x,y]=T[max(1,min(7,b))]
    # 下半臉：平滑、沒有眼睛，只有一道嘴；跟頭冠是同一塊，中間沒有接縫，顏色從殼慢慢過渡到臉
    rows={46:(284,289),47:(283,290),48:(282,290),49:(281,291),50:(281,291),51:(281,291),52:(281,291),53:(282,290),54:(283,289),55:(283,289),56:(284,288),57:(285,287)}
    for y,(a,b) in rows.items():
        for x in range(a-1,b+2):
            if x<a or x>b:
                if (x,y) not in inside:p[x,y]=K
                continue
            X=x-cx
            if y<49 and crack(X,cyc-y)<=0:continue     # 中央裂縫的尾巴留著
            shell=5 if X<-3 else 4 if X<4 else 3
            face=6 if X<=-4 else 7 if X<2 else 5 if X<4 else 3
            w=max(0,min(1,(y-46)/6))
            p[x,y]=T[int(shell+(face-shell)*w+.5)]
    for x in range(284,289):p[x,55]=K
    for ex,ey in [(255,34),(263,40),(268,47),(257,46),(265,55),(253,71),(262,73),(249,80),(257,80),(247,89),(259,97),(265,94),(259,107),(265,104),(258,117)]:
        eye(p,ex,ey);eye(p,571-ex,ey)
    return o
def bone(im):
    """第三張：誑詭拿掉骨盆改成一節一節的脊椎、清掉右手雜點，顏色對齊前兩張"""
    o=im.copy();p=o.load()
    M=(2,2,16);B=(25,21,26)
    p[316,106]=B
    for y in range(99,110):                        # 清掉骨盆，補回磚牆
        for x in range(277,297):
            if y>=107 and x<=287:continue
            p[x,y]=M if y in(99,104,109) or (y<104 and x==286) or (y>104 and x in(281,291)) else B
    H,A,C,D=(106,132,104),(93,117,93),(76,93,78),(45,56,53)
    # 每一節：上緣 y、左邊 x、寬；中間亮、右邊暗，節與節之間留一格黑
    for y,x,w in((99,284,6),(102,283,7),(105,282,7)):
        for i in range(w):
            p[x+i,y]=C if i in(0,w-1) else H if i<w//2 else A
            if 0<i<w-1:p[x+i,y+1]=A if i<w//2 else D
        for i in range(-1,w+1):
            if p[x+i,y+2] in(M,B) or 0<=i<w:p[x+i,y+2]=(5,5,17)
        for yy in(y,y+1):
            for xx in(x-1,x+w):p[xx,yy]=(5,5,17)
    mp={(106,132,104):(84,106,100),(93,117,93):(70,89,85),(85,106,86):(63,80,79),(76,93,78):(56,71,73),(66,81,70):(50,63,67),
        (56,69,62):(42,50,57),(59,61,54):(42,50,57),(45,56,53):(34,40,50),(38,46,47):(28,37,46),(25,21,26):(18,17,26),
        (34,25,32):(25,22,34),(70,45,45):(65,49,54),(82,52,51):(74,59,56),(93,63,57):(80,71,65),(60,46,44):(52,42,46),(90,224,174):(29,237,197)}
    for y in range(o.height):
        for x in range(o.width):p[x,y]=mp.get(p[x,y],p[x,y])
    return o
def thick(im):
    """第三張：誑詭的骨頭加粗、肋骨裡面填實，才像石雕（使用者選 A，不加翼膜）"""
    S=[(28,37,46),(34,40,50),(42,50,57),(50,63,67),(56,71,73),(63,80,79),(70,89,85),(84,106,100)]
    o=im.copy();p=o.load();q=im.load();X=range(242,331);Y=range(42,143)
    m={(x,y) for x in X for y in Y if q[x,y] in S[1:]}
    skull={(x,y) for x in range(277,293) for y in range(57,76)}
    th={}
    for x in X:
        for y in Y:
            if (x,y) in m or (x,y) in skull:continue
            if (x-1,y) in m:th[x,y]=S[2]
            elif (x,y-1) in m or (x-1,y-1) in m:th[x,y]=S[1]
    for k,c in th.items():p[k]=c
    for y in range(77,95):
        for x in range(278,295):
            if p[x,y] not in S and (x-286)**2/72+(y-85)**2/90<1:p[x,y]=S[0]
    body=m|set(th)
    for x in X:
        for y in Y:
            if (x,y) in body or (x,y) in skull or p[x,y] in S:continue
            if any((x+a,y+b) in body for a,b in((1,0),(-1,0),(0,1),(0,-1))):p[x,y]=K
    return o
if __name__=='__main__':
    Image.open(D+'/statues_1_src.png').convert('RGB').save(D+'/statues_1.png')
    fear(jaw(Image.open(D+'/statues_2_src.png').convert('RGB'))).save(D+'/statues_2.png')
    thick(bone(Image.open(D+'/statues_3_src.png').convert('RGB'))).save(D+'/statues_3.png')
