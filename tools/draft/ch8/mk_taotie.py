# 饕噬魔獸遊戲用圖：四條觸手擺動＋呼吸，48 格（每格 130 毫秒），8×6 拼成一張；每格 64×57，原圖座標 +4,+1
from PIL import Image
src=open('pv6.py',encoding='utf-8').read()
src=src[:src.index('F=[fr(t)')].replace("/mnt/user-data/uploads/5eedb674-image.png","kongshi.png")
g={};exec(src,g)
o=Image.new('RGBA',(64*8,57*6))
for n in range(48):
  t=n*130;d=1 if (t//520)%2 else 0;q=g['tent'](t);f=Image.new('RGBA',(64,60))
  f.alpha_composite(q.crop((0,52,64,60)),(0,49));f.alpha_composite(q.crop((0,3,64,52)),(0,d));o.paste(f.crop((0,0,64,57)),(n%8*64,n//8*57))
o.save('game/tt_fr.png',optimize=True);print(o.size,f.getbbox())
