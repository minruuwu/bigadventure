# 誑詭魔遊戲用圖：本體（眼睛先閉著）、眼睛圖層、法球（紫）、法球（綠，邪焰隕星用）
from PIL import Image
b=Image.open('kuanggui_body.png').convert('RGBA');o=Image.open('kuanggui_orb.png').convert('RGBA')
b.putpixel((30,17),(5,3,10,255));b.save('game/kg_body.png',optimize=True)
e=Image.new('RGBA',b.size);e.putpixel((30,17),(196,96,255,255));e.save('game/kg_eyes.png',optimize=True)
P=o.crop((7,17,17,28));G=P.copy()
for y in range(P.height):
  for x in range(P.width):
    q=P.getpixel((x,y))
    if q[3] and sum(q)-255>60:
      l=sum(q[:3])/3
      P.putpixel((x,y),(235,215,255,255) if l>150 else (int(70+l*.9),int(22+l*.6),int(120+l*1.6)if l<84 else 255,255))
      G.putpixel((x,y),(244,255,208,255) if l>150 else (int(40+l*1.1),min(255,int(110+l*1.4)),int(12+l*.3),255))
P.save('game/kg_orb.png',optimize=True);G.save('game/kg_orb_g.png',optimize=True)
