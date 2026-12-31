# 慾孽貴婦遊戲用圖：本體＋張嘴時不一樣的那幾格（偶爾疊上去）
from PIL import Image
a=Image.open('guifu.png').convert('RGBA');b=Image.open('guifu_open.png').convert('RGBA');m=Image.new('RGBA',a.size);n=0
for y in range(64):
  for x in range(64):
    if a.getpixel((x,y))!=b.getpixel((x,y)):
      assert b.getpixel((x,y))[3]==255;m.putpixel((x,y),b.getpixel((x,y)));n+=1
a.save('game/gf_body.png',optimize=True);m.save('game/gf_mouth.png',optimize=True);print(n)
