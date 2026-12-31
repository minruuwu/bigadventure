# 魘夢惡魔遊戲用圖：眼睛轉動眨眼、呼吸、翅尖擺動、頭抽動，64 格（每格 130 毫秒），8×8 拼成一張；每格 64×64，座標同原圖
from PIL import Image
src=open('pvm.py',encoding='utf-8').read().replace("z=Image.new('RGBA',(76,72),BG);z.alpha_composite(o,(6,5));return z.convert('RGB')","return o")
g={'__name__':'x'};exec(src,g);o=Image.new('RGBA',(512,512))
for n in range(64):o.paste(g['fr'](n*130),(n%8*64,n//8*64))
o.save('game/ym_fr.png',optimize=True);print(o.size,o.getbbox())
