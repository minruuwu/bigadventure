# 蛛后新戰鬥圖：mix.py 合成：第一張的上半身＋第二張的蜘蛛身體；舊圖翻面朝右給人物圖鑑（Q 版）
import os
from PIL import Image
os.chdir(os.path.dirname(os.path.abspath(__file__)));A='../../../assets/'
os.system('python3 mix.py');i=Image.open('queen_mix.png');i.save(A+'monsters/monster_boss_03_v2.png',optimize=True);print(i.size)
q=Image.open(A+'monsters/monster_boss_03.png').convert('RGBA');q=q.crop(q.getbbox()).transpose(0);q.save(A+'npc/queen_big_body.png',optimize=True);print(q.size)
p=Image.new('RGBA',(40,40));p.paste(q.crop((9,0,49,37)),(0,3));p.save(A+'npc/queen_body.png',optimize=True)   # 小頭像取景
