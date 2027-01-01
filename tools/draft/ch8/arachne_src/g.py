from PIL import Image,ImageDraw
F=dict(a='586cc497',b='e34d0f7d',c='b010434a')
def load(k):return Image.open(f'/mnt/user-data/uploads/{F[k]}-image.png').convert('RGBA')
def view(im,box,ox,oy,z):
    x0,y0,x1,y1=box;c=Image.new('RGBA',(x1-x0,y1-y0),(110,140,100,255));c.alpha_composite(im,(max(0,ox-x0),max(0,oy-y0)),(max(0,x0-ox),max(0,y0-oy)))
    c=c.resize((c.width*z,c.height*z),0);o=Image.new('RGBA',(c.width+24,c.height+16),(0,0,0,255));o.paste(c,(24,16));d=ImageDraw.Draw(o)
    for x in range((x0+4)//5*5,x1,5):d.line((24+(x-x0)*z,16,24+(x-x0)*z,o.height),fill=(255,255,255,255) if x%10==0 else (150,170,140,255));d.text((24+(x-x0)*z,2),str(x))
    for y in range((y0+4)//5*5,y1,5):d.line((24,16+(y-y0)*z,o.width,16+(y-y0)*z),fill=(255,255,255,255) if y%10==0 else (150,170,140,255));d.text((1,12+(y-y0)*z),str(y))
    return o
def row(L,f):
    o=Image.new('RGBA',(sum(i.width for i in L)+10*len(L),max(i.height for i in L)));x=0
    for i in L:o.paste(i,(x,0));x+=i.width+10
    o.save(f);print(o.size)
if __name__=='__main__':
    row([view(load('a'),(-15,0,45,75),0,0,11),view(load('b'),(-15,0,45,75),-17,0,11)],'/tmp/ar/g1.png')
    row([view(load('a'),(-15,72,95,122),0,0,8),view(load('b'),(-15,72,95,122),-17,0,8)],'/tmp/ar/g2.png')
    view(load('c'),(-15,72,95,122),-2,17,12).save('/tmp/ar/g3.png')
