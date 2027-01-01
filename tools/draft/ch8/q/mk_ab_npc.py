# 亞巴頓人物圖鑑用圖：兩階段各 12 格（170 毫秒一格＝2 秒循環，第 4–9 格身體往下呼吸 1 格，翅膀自己飄），畫布都是 80×72、腳底同高；小頭像取第一階段
import os
from PIL import Image
os.chdir(os.path.dirname(os.path.abspath(__file__)));N='../../../../assets/npc/'
def rn(s,a):
    for x,y in(("W,H=","W1,H1="),("OX,OY=","OX1,OY1="),("(W,H)","(W1,H1)"),("X<W ","X<W1 "),("Y<H:","Y<H1:"),("q[0]<W ","q[0]<W1 "),("q[1]<H:","q[1]<H1:"),("+OX","+OX1"),("+OY","+OY1"),("(OX,OY)","(OX1,OY1)")):s=s.replace(x,y)
    return s
A={};exec(open('mk_ab1_wing.py').read().split("F=[frame(")[0].replace("ab1_E.png","ab1_E.png"),A)
B={'__name__':'x'};exec(open('mk_ab2_wing.py').read(),B)
def breath(im,k):
    o=Image.new('RGBA',im.size);o.paste(im.crop((0,k,im.width,im.height)),(0,k));o.paste(im.crop((0,0,im.width,k)),(0,1));return o
b1,b2=A['b'],B['b']
import builtins
for i in range(12):
    dn=3<=i<9
    for n,G,b,k,y0 in((1,A,b1,28,4),(2,B,b2,42,0)):
        G['b']=breath(b,k) if dn else b
        f=G['frame'](i/12);z=Image.new('RGBA',(80,72));z.alpha_composite(f,(0,y0));z.save(N+f'abaddon{n}_f{i+1:02d}.png',optimize=True)
DX,DY=-1,1                                             # 小頭像取景：第一階段身體貼進 40×40 的位置
p=Image.new('RGBA',(40,40));q=b1.crop((-DX,0,37,40-DY));p.paste(q,(0,DY));p.save(N+'abaddon_body.png',optimize=True)
