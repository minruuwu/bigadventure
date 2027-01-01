from PIL import Image,ImageDraw
Z=7;BAND=97;bg=Image.open('/tmp/w/bg_top.png').convert('RGB')
I=lambda n:Image.open(f'/tmp/w/{n}.png').convert('RGBA')
def scene(x0,mons,walk=0):
    v=bg.crop((x0,0,x0+160,140)).resize((160*Z,140*Z),0).convert('RGBA')
    def sh(x,y,rx,ry):
        l=Image.new('RGBA',v.size);ImageDraw.Draw(l).ellipse([(x-rx)*Z,(y-ry)*Z,(x+rx)*Z,(y+ry)*Z],fill=(0,0,0,130));v.alpha_composite(l)
    def put(im,cx,fy,sc,x,y):
        q=im.resize((round(im.width*sc*Z),round(im.height*sc*Z)),0);l=Image.new('RGBA',v.size);l.paste(q,(round((x-cx*sc)*Z),round((y-fy*sc)*Z)));v.alpha_composite(l)
    P=[((51,24),'doll_p'),((39,3),'doll_serin'),((25,37),'doll_gale'),((11,15),'doll_vesra')]
    it=[(0,m) for m in mons]+[((dy),(I(n),24,40,1,x,BAND+dy-(abs((i%2)*2-walk*0)*walk),8,2,BAND+dy)) for i,((x,dy),n) in enumerate(P)]
    for k,m in sorted(it,key=lambda q:q[0]):sh(m[4]+(12 if m[6]==27 else 0),m[8],m[6],m[7]);put(*m[:6])
    return v.convert('RGB')
def M(n,cx,fy,sc,x,dy,rx,ry,fl=0):return(I(n),cx,fy,sc,x,BAND+dy-fl,rx,ry,BAND+dy)
bossm=[M('ab_p1',172,176,.72,124,8,27,5,3),M('pr',68,92,.7,85,14,11,2.6,2),M('pr',68,92,.7,147,19,11,2.6,2),M('kn',62,90,.68,94,37,15,3.2),M('kn',62,90,.68,134,41,15,3.2)]
scene(0,[],1).save('/tmp/w/sc2_walk.png');scene(32,bossm).save('/tmp/w/sc2_battle.png')
