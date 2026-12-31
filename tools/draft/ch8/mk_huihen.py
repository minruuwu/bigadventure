# 悔恨化身遊戲用圖：16 格、60×56（左右各留 2 格給下襬擺動），上下飄由程式做
from PIL import Image
import math
s=Image.open('huihen.png').convert('RGBA');N=16;S=Image.new('RGBA',(60*8,56*2))
for n in range(N):
    o=Image.new('RGBA',(60,56));t=n/N
    o.alpha_composite(s.crop((0,0,56,38)),(2,0));o.alpha_composite(s.crop((0,38,22,56)),(2,38))
    for y in range(38,56):
        k=(y-37)/18;dx=round(1.8*k*math.sin(2*math.pi*t-(y-38)*.22));o.alpha_composite(s.crop((22,y,56,y+1)),(24+dx,y))
    S.paste(o,(n%8*60,n//8*56))
S.save('game/hh_fr.png',optimize=True)
