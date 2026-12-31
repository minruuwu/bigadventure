from PIL import Image,ImageDraw
M={'A':(37,[".##############.","##TTT#TTT#TTT#t#","#t#T###T###T#t##","##t##T###T###t##",".#t#TTT#TTT#tt#.","..############.."]),
'B':(37,[".##############.","#t#TT#TT#TT#TT#t","##tTT#TT#TT#Tt##","################",".#t#TT#TT#TT#t#.","..############.."]),
'C':(35,["##............##","#t##........##t#","#tT##########Tt#",".#TT#TT#TT#TTT#.","..#T#TT#TT#TT#..","...##TT#TT#T#...","....########...."])}
col={'#':(4,2,6,255),'T':(190,184,180,255),'t':(118,110,124,255)}
def put(s,k):
  y0,R=M[k];s=s.copy()
  for y in range(37,43):
    for x in range(63,74):
      if y in(39,40,41):s.putpixel((x,y),(20,17,28,255))        # 蓋掉原本的嘴線
  for j,r in enumerate(R):
    for i,c in enumerate(r):
      if c!='.':s.putpixel((60+i,y0+j),col[c])
  return s
if __name__=='__main__':
  b=Image.open('abaddon_body.png');o=Image.new('RGB',(1560,560),(58,54,70));d=ImageDraw.Draw(o)
  for i,k in enumerate('ABC'):
    c=put(b,k).transpose(Image.FLIP_LEFT_RIGHT).crop((26,18,77,70)).resize((510,520),0);o.paste(c,(5+i*520,36),c);d.text((12+i*520,4),k,fill='white',font_size=26)
  o.save('teeth.png')
