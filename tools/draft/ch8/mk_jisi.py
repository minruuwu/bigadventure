# 無面祭司遊戲用圖：24 格（每格 130 毫秒＝3.12 秒循環）×2 段（平常／祈禱舉手），12×4 拼一張；每格 136×112 裁成共用範圍
import math,os
from PIL import Image,ImageFilter
os.chdir(os.path.dirname(os.path.abspath(__file__)))
src=open('pv9.py',encoding='utf-8').read().split("if __name__=='__main__'")[0].replace("/mnt/user-data/uploads/16d7b512-image.png","jisi.png")
g={'__name__':'x'};exec(src,g);W,H,OX,OY,s=g['W'],g['H'],g['OX'],g['OY'],g['s']
def body(t,up):
    o=Image.new('RGBA',(80,72));px=o.load();S=lambda p,ph:math.sin(2*math.pi*(t/p+ph))
    for y in range(64):
        for x in range(64):
            c=s.getpixel((x,y))
            if not c[3]:continue
            dx=dy=0
            if y>=44:dx=round((1.7+.8*up)*((y-43)/16)*math.sin(2*math.pi*t/3120-(y-44)*.24))
            if x<=20:dy=round((1.5-.7*up)*((21-x)/17)*S(3120,.15)-up*9*((21-x)/17))      # 祈禱：左手整支繞肩膀往上抬
            if x>=50 and y<=22:dx=round((1.5-.7*up)*((23-y)/17)*S(3120,.6))
            if 0<=x+dx+8<80 and 0<=y+dy+4<72:px[x+dx+8,y+dy+4]=c
    return o
def fr(t,up):
    o=Image.new('RGBA',(W,H));f=round(2*math.sin(2*math.pi*t/3120));wl=Image.new('RGBA',(W,H));g['wing'](wl,t,f);al=wl.getchannel('A')
    for r,k in((3.2,1.0),(1.4,.55)):
        q=al.filter(ImageFilter.GaussianBlur(r)).point(lambda v:int(min(150,v*k)));o.alpha_composite(Image.merge('RGBA',[Image.new('L',(W,H),c) for c in(6,6,10)]+[q]))
    o.alpha_composite(wl);g['mist'](o,t,f);o.alpha_composite(body(t,up),(OX-8,OY-4+f));return o
F=[fr(n*130,u) for u in(0,1) for n in range(24)]
b=[f.point(lambda v:v).getchannel('A').point(lambda v:255 if v>24 else 0).getbbox() for f in F];B=(min(q[0] for q in b),min(q[1] for q in b),max(q[2] for q in b),max(q[3] for q in b))
cx=OX+36;hw=max(cx-B[0],B[2]-cx);B=(max(0,cx-hw),B[1],min(W,cx+hw),B[3]);w,h=B[2]-B[0],B[3]-B[1]
S_=Image.new('RGBA',(w*12,h*4))
for i,f in enumerate(F):S_.paste(f.crop(B),(i%12*w,i//12*h))
S_.quantize(220,method=2).save('../../../assets/monsters/ch8_js_fr.png',optimize=True);print('格',w,h,'裁切',B,'身體原點',OX-B[0],OY-B[1])
if os.environ.get('CHK'):
    o=Image.new('RGBA',(w*3*4,h*4),(70,66,84,255))
    for i,n in enumerate((0,12,24)):q=F[n].crop(B).resize((w*4,h*4),0);o.alpha_composite(q,(i*w*4,0))
    from PIL import ImageDraw
    d=ImageDraw.Draw(o)
    for x in range(0,w,10):d.text((x*4,0),str(x),fill='white')
    for y in range(0,h,10):d.text((0,y*4),str(y),fill='yellow')
    o.save('/tmp/js.png')
