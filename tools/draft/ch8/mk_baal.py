# 巴爾遊戲用圖：24 格（130 毫秒一格、3.12 秒循環），裁 (14,8)-(150,136) → 136×128；光暈由程式畫
from PIL import Image
s=open('pvb.py').read().split("if __name__=='__main__':")[0].replace("(0,dy));z.alpha_composite(b)","(0,dy));return b").replace("shut=4300<=t%6240<4550","shut=2000<=t<2200")
g={};exec(s,g)
S=Image.new('RGBA',(136*6,128*4))
for n in range(24):S.paste(g['fr'](n*130).crop((14,8,150,136)),(n%6*136,n//6*128))
a=S.getchannel('A').point(lambda v:255 if v>127 else 0);q=S.convert('RGB').quantize(160,dither=0).convert('RGB');q=q.convert('RGBA');q.putalpha(a)
q=q.quantize(200,method=2,dither=0);q.save('game/baal_fr.png',optimize=True);print(S.size)
