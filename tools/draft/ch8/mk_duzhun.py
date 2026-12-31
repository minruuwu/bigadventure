# 暴刃督軍遊戲用圖：本體（眼睛先閉著）＋眼睛圖層
from PIL import Image
b=Image.open('baoren.png').convert('RGBA');e=Image.new('RGBA',b.size);e.putpixel((40,24),(255,48,40,255))
b.putpixel((40,24),(8,6,8,255));b.save('game/dz_body.png',optimize=True);e.save('game/dz_eyes.png',optimize=True)
