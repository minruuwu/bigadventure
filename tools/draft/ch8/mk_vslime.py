# 深淵史萊姆遊戲用圖：48 格（130ms 一格，6240ms 循環）排成 8 欄 6 列。身體跟日蝕分開兩張（日蝕不跟著呼吸縮放）
from pvs4 import *
B=Image.new('RGBA',(W0*8,H0*6));E=Image.new('RGBA',(OW*8,OH*6))
for i in range(48):
  B.paste(spr(i*130,'white'),(i%8*W0,i//8*H0));E.paste(eclipse(i*130),(i%8*OW,i//8*OH))
B.save('game/vslime_fr.png',optimize=True);E.save('game/veclipse_fr.png',optimize=True);print(W0,H0,B.size,E.size)
