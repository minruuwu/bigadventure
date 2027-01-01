# 石像四張圖 → 遊戲劇情背景 418×235（左右各裁 1 格、NEAREST 放大）
import os
from PIL import Image
H=os.path.dirname(os.path.abspath(__file__));B=H+'/bg/';O=H+'/../../../assets/story/'
MP={(67,86,77):(70,89,85),(58,74,70):(63,80,79),(51,65,62):(56,71,73),(45,56,56):(50,63,67),(38,47,51):(42,50,57),(32,39,45):(30,37,46),
    (60,45,45):(60,47,51),(25,22,29):(23,21,31),(30,30,33):(30,29,39),(30,218,159):(29,237,197)}   # 遠景顏色對齊近景
h=Image.open(B+'hall_src.png').convert('RGB');p=h.load()
for y in range(h.height):
    for x in range(h.width):p[x,y]=MP.get(p[x,y],p[x,y])
h.save(B+'hall.png')
for a,b in(('hall','demon_palace_hall_v2'),('statues_1','demon_palace_statues_1'),('statues_2','demon_palace_statues_2'),('statues_3','demon_palace_statues_3'),('side_room','demon_palace_side_room')):
    im=Image.open(B+a+'.png').convert('RGB');im.crop((1,0,im.width-1,im.height)).resize((418,235),0).save(O+b+'.png',optimize=True)
