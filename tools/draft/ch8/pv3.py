from PIL import Image
s=Image.open('/mnt/user-data/uploads/542a1bc7-image.png').convert('RGBA')
SK=(177,181,179,255);SH=(147,153,149,255);D=(7,8,10,255);G=(66,20,28,255);T=(236,228,200,255);T2=(196,182,146,255)
def base():
  b=s.copy();P=b.putpixel
  for x in range(25,30):
    for y in range(19,25):P((x,y),SK if x>25 else SH)
  for x,y in((26,25),(27,25)):P((x,y),SH)
  P((25,24),D);P((25,25),D);P((26,26),D);P((27,26),D);P((28,25),D);P((29,24),D);P((28,24),SH)
  return b
top={25:20,26:20,27:20,28:20,29:19,30:18}
def face(op=0):
  b=base();P=b.putpixel
  for x,t in top.items():
    P((x,t-1),D if x>27 else SH)
    if x<=27:P((x,t-1),D)
    col=[T,T,G] if x%2 else [G,T2,T]
    if op: col=[T,T,D,G] if x%2 else [G,D,T2,T]
    for k,c in enumerate(col):P((x,t+k),c)
    P((x,t+len(col)),D)
  P((31,17),D)
  return b
A=face();B=face(1);L=52
def fr(src,t,mv=True):
  bg=Image.new('RGBA',(70,70),(58,54,70,255));dy=1 if mv and (t//520)%2 else 0
  bg.alpha_composite(src.crop((0,L,64,64)),(3,4+L));bg.alpha_composite(src.crop((0,0,64,L)),(3,4+dy));return bg.convert('RGB')
if __name__=='__main__':
  A.save('guifu.png')
  o=Image.new('RGB',(1260,840),(30,28,36))
  for k,i in enumerate((s,A,B)):
    f=fr(i,0,False);o.paste(f.resize((420,420),0),(420*k,0));o.paste(f.crop((21,6,45,30)).resize((420,420),0),(420*k,420))
  o.save('慾孽貴婦_臉部比較.png')
  F=[fr(B if 3000<=t%3640<3380 else A,t).resize((420,420),0) for t in range(0,3640,130)]
  p=F[24].quantize(200);H=[f.quantize(palette=p,dither=0) for f in F]
  H[0].save('慾孽貴婦_動態預覽.gif',save_all=True,append_images=H[1:],duration=130,loop=0)
