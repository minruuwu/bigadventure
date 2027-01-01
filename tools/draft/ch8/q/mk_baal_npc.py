# 人物圖鑑的巴爾：刺縮短到七成（spk.py 的 mk(.7)）、左右翻面朝右、眼睛另成一層；小頭像用的 40×40 取景往下移，臉在正中間
import os
from PIL import Image
os.chdir(os.path.dirname(os.path.abspath(__file__)))
exec(open('spk.py').read().split("V=[I")[0])
b=mk(.7);N='../../../../assets/npc/'
eyes=Image.new('RGBA',(80,80));E=[(32,27),(37,27),(38,27)]
for p in E:eyes.putpixel(p,b.getpixel(p))
for p in E:b.putpixel(p,(70,14,22,255))
b=b.transpose(0);eyes=eyes.transpose(0);bb=b.getbbox();c=(22,18,62,58)
for n,im in(('body',b),('eyes',eyes)):
    im.crop(bb).save(N+f'baal_big_{n}.png',optimize=True);im.crop(c).save(N+f'baal_{n}.png',optimize=True)
print(bb)
