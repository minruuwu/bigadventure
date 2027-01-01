# 虛無騎士遊戲用圖：絲帶飄動 24 格（每格 130 毫秒）×3 段（平常／往後飄／用力往後甩），12×6 拼成一張；每格 108×82，身體中心在 x=54、腳底在 y=81
import math,random
from PIL import Image,ImageFilter
src=open('pv8f.py',encoding='utf-8').read().split('o0=s.transpose')[0].split("W,H=128,104")[1]
g={};exec("from PIL import Image,ImageFilter\nimport math,random\nW,H=128,104"+src,g)
R0=list(g['RIB']);k=.65;g['TT']=3120
up=Image.open('xuwu_up.png').convert('RGBA');ft=Image.open('xuwu_feet.png').convert('RGBA');OX,OY=g['OX'],g['OY']
def rib(lv):
    o=[]
    for x,y,a,L,c,ph in R0:
        q=lv*.62;b=6+(a-20)*.16                        # 往右後方被風扯直
        o.append((x,y,a+(b-a)*q,L*k*(1+.22*lv),c*(1-.75*lv),ph))
    return o
def fr(t,lv):
    g['RIB']=rib(lv);g['AMP']=3.4*(k*.8+.2)*(1-.25*lv);g['WID']=.85*(k*.55+.45)
    f=1 if (t//780)%2 else 0;o=Image.new('RGBA',(128,104));w=Image.new('RGBA',(128,104));g['wing'](w,t,f);al=w.getchannel('A')
    for r,m in((3.2,1.0),(1.4,.55)):
        z=al.filter(ImageFilter.GaussianBlur(r)).point(lambda v:int(min(150,v*m)))
        o.alpha_composite(Image.merge('RGBA',[Image.new('L',(128,104),c) for c in(6,6,10)]+[z]))
    o.alpha_composite(w);o.alpha_composite(ft,(OX,OY));o.alpha_composite(up,(OX,OY+f));return o.crop((9,10,117,92))
S=Image.new('RGBA',(108*12,82*6))
for l in range(3):
    for n in range(24):S.paste(fr(n*130,l/2),(n%12*108,(l*2+n//12)*82))
S=S.quantize(200,method=2);S.save('game/xw_fr.png',optimize=True);print(S.size)
