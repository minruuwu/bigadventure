# 腐疫魔遊戲用圖：眼睛塗黑的本體＋眼睛圖層（平常疊上去、眨眼時藏起來）
from PIL import Image
a=Image.open('fuyi.png').convert('RGBA');e=Image.new('RGBA',a.size)
for p in((31,17),(25,16)):e.putpixel(p,a.getpixel(p));a.putpixel(p,(16,14,8,255))
a.save('game/fy_body.png',optimize=True);e.save('game/fy_eyes.png',optimize=True)
