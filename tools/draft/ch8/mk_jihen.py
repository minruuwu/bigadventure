# 忌恨撕裂者遊戲用圖：觸手、蟲腳、眼珠、呼吸，72 格（每格 130 毫秒），9×8 拼成一張；每格 62×62，原圖座標 +0,-1
from PIL import Image
src=open('pv7.py',encoding='utf-8').read()
src=src[:src.index('F=[fr(t)')].replace('/mnt/user-data/uploads/91536e7a-image.png','jihen_open.png').replace("z=Image.new('RGBA',(72,72),(58,54,70,255))","z=Image.new('RGBA',(72,72))").replace(";return z.convert('RGB')",";return z")
g={};exec(src,g)
o=Image.new('RGBA',(62*9,62*8));B=None
for n in range(72):
    q=g['fr'](n*130);b=q.getbbox();B=b if not B else (min(B[0],b[0]),min(B[1],b[1]),max(B[2],b[2]),max(B[3],b[3]));o.paste(q.crop((4,5,66,67)),(n%9*62,n//9*62))
o.save('game/jh_fr.png',optimize=True);print(o.size,B)
