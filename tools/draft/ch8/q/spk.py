from PIL import Image,ImageDraw
I=Image.open('baal_q80.png').convert('RGBA')
for x,y in [(49,43),(48,44),(49,44),(50,44),(51,44),(30,45),(48,45),(49,45),(52,45),(53,45),(48,46),(52,46),(53,46),(54,46),(55,46),(52,47),(53,47),(25,26),(25,27),(26,28),(26,29)]:I.putpixel((x,y),(0,0,0,0))
S=[(9,18,13,26),(25,30,8,22),(33,37,10,21),(43,48,9,21),(50,58,7,24),(61,76,13,25)]
def mk(f):
    o=I.copy()
    for x0,x1,y0,yb in S:
        rows={}
        for y in range(y0,yb+1):
            r=[(x,I.getpixel((x,y))) for x in range(x0,x1+1) if I.getpixel((x,y))[3]]
            rows[y]=r
        for y in range(y0,yb):
            for x,c in rows[y]:o.putpixel((x,y),(0,0,0,0))
        cen=lambda y:sum(x for x,_ in rows[y])/max(1,len(rows[y]))
        n=round((yb-y0)*f);cb=cen(yb)
        for k in range(1,n+1):
            sy=y0 if k==n else round(yb-k*(yb-y0)/n);c=cen(sy);sh=round((c-cb)*f+cb-c)
            for x,col in rows[sy]:
                if not o.getpixel((x+sh,yb-k))[3]:o.putpixel((x+sh,yb-k),col)
    return o
V=[I,mk(.7),mk(.45)]
W=[]
for i,v in enumerate(V):
    print(v.getbbox());v.crop(v.getbbox()).save(f'/tmp/ref/baal_q_{"ABC"[i]}.png')
z=Image.new('RGB',(80*7*3,80*7+30),(128,128,128));D=ImageDraw.Draw(z)
for i,v in enumerate(V):
    b=Image.new('RGBA',(80,80),(128,128,128,255));b.alpha_composite(v);z.paste(b.convert('RGB').resize((560,560),0),(i*560,30));D.text((i*560+270,6),"ABC"[i],fill=(255,255,255),font_size=22)
z.save('/tmp/ref/巴爾Q版_刺長度比較.png')
