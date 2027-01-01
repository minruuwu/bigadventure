# 艾瑞絲涅＋兩隻深淵異蛛：左邊原色、右邊冷色＋紫光縫＋紅眼
import math,live
from PIL import Image
src=Image.open('/tmp/ar/abyss_spider_src.png').convert('RGBA')
P0={(x,y):src.getpixel((x,y)) for x in range(64) for y in range(64) if src.getpixel((x,y))[3]}
lum=lambda c:.3*c[0]+.59*c[1]+.11*c[2]
EYE=[q for q,c in P0.items() if c[0]>c[2]+50 and 13<=q[0]<=23 and 38<=q[1]<=42]
SEAM=[(x,y) for (x,y),c in P0.items() if 18<=x<=50 and 15<=y<=33 and lum(c)<14 and any(lum(P0.get((x-i,y-j),(0,)*4))>70 and lum(P0.get((x+i,y+j),(0,)*4))>70 for i,j in((1,0),(0,1),(1,1),(1,-1),(2,0),(0,2)))]
def spider(k,cool,o=0):
    p=(k%48)/48+o;im=Image.new('RGBA',(64,66));b=1 if math.sin(2*math.pi*2*p)>.1 else 0;g=.5+.5*math.sin(2*math.pi*2*p-.6)
    for (x,y),c in P0.items():
        c=c[:3]
        if cool:
            l=lum(c)
            if (x,y) in SEAM_:w=max(0,math.sin(2*math.pi*(p*2-(x+y)/60)));c=(int(46+104*w),int(20+50*w),int(78+140*w))
            elif (x,y) in EYE_:c=(255,70+int(50*g),70) if l>40 else (132,6,34)
            elif l>25:c=(int(l*.9),int(l*.87),int(l*.98))
        yy=y+2-(b if y<44 else 0)
        if y==44 and b:im.putpixel((x,yy-1),c+(255,))
        im.putpixel((x,yy),c+(255,))
    return im
SEAM_=set(SEAM);EYE_=set(EYE)
if __name__=='__main__':
    print('眼',EYE,'縫',len(SEAM));W,H=340,228
    bg=Image.open('/home/claude/bigadventure/tools/draft/ch8/bg/void.png').convert('RGBA');bg=bg.resize((int(bg.width*H/bg.height),H),0);print(bg.size)
    bx=max(0,(bg.width-W)//2);bg=bg.crop((bx,0,bx+W,H)) if bg.width>=W else bg.resize((W,H),0);fs=[]
    for k in range(48):
        c=bg.copy();c.alpha_composite(live.frame(k),(60,0))
        for x,y,cool,o in((18,152,0,0),(252,152,1,.3)):
            for yy in range(-5,6):
                for xx in range(-32,33):
                    if (xx/31)**2+(yy/4.5)**2<1:live_over(c,x+32+xx,y+62+yy) if 0 else c.putpixel((x+32+xx,y+62+yy),tuple(int(v*.5) for v in c.getpixel((x+32+xx,y+62+yy))[:3])+(255,))
            c.alpha_composite(spider(k,cool,o),(x,y))
        fs.append(c.convert('RGB'))
    m=Image.new('RGB',(W*2,H+40))
    for i,k in enumerate((0,24)):m.paste(fs[k],(i*W,0));m.paste(fs[k].crop((140,80,172,110)).resize((W,40),0),(i*W,H))
    q=m.quantize(244,dither=0).getpalette();red=[255,112,104,214,18,46,236,26,52,132,6,34,255,90,70,160,90,140,150,70,218,100,46,150,46,20,78,120,58,184,152,70,26]
    q=(q+[0]*768)[:768-len(red)]+red;pal=Image.new('P',(1,1));pal.putpalette(q)
    gs=[f.quantize(palette=pal,dither=0).resize((W*3,H*3),0) for f in fs]
    gs[0].save('/tmp/ar/艾瑞絲涅與深淵異蛛.gif',save_all=True,append_images=gs[1:],duration=90,loop=0);fs[10].resize((W*5,H*5),0).save('/tmp/ar/duo.png')
