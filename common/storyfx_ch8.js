/* 第八章之三、之四的劇情演出（畫在劇情畫面的背景上）。劇本寫 "fx":"ch8" 才會載入；步驟 ["fx",名稱,{wait:毫秒}]
   畫面 418×235：石台中心 (209,166)、塔頂綠光圈 (211,16) */
(function(g){
'use strict';
var IM={},KC=['#4ae07a','#ffe04a','#7af0d8','#a85af0','#8adcff','#fff0b0','#ff6a2a'];
var SRC={ser:'npc/serin_body_v3.png',ser_e:'npc/serin_eyes_v2.png',ser_r:'npc/serin_eyes_red.png',staff:'npc/serin_staff.png',soul:'story/serin_soul.png',rey:'npc/reynard_body.png',rey_e:'npc/reynard_eyes.png',aba:'npc/abaddon1_f01.png',baal:'monsters/ch8_baal_fr.png',d1:'monsters/ch8_dz_body.png',d2:'monsters/ch8_kg_body.png',d3:'monsters/ch8_gf_body.png',d4:'monsters/ch8_fy_body.png'};
function load(base,q){return Promise.all(Object.keys(SRC).map(function(k){return new Promise(function(r){var im=new Image();var t=setTimeout(r,9000);im.onload=function(){IM[k]=im;clearTimeout(t);r()};im.onerror=function(){clearTimeout(t);r()};im.src=base+SRC[k]+(q||'')})}))}
function h(a,b){var x=Math.sin(a*127.1+b*311.7)*43758.5453;return x-Math.floor(x)}
function E(u){u=u<0?0:u>1?1:u;return u*u*(3-2*u)}
function C(u){return u<0?0:u>1?1:u}
function L(a,b,u){return a+(b-a)*u}
function mk(w,hh){var c=document.createElement('canvas');c.width=w;c.height=hh;return c}
var TC={};function tint(k,col,sx,sy,sw,sh){var id=k+col+(sx||0)+'_'+(sy||0);if(TC[id])return TC[id];var im=IM[k];if(!im)return null;sw=sw||im.width;sh=sh||im.height;var c=mk(sw,sh),x=c.getContext('2d');x.drawImage(im,sx||0,sy||0,sw,sh,0,0,sw,sh);x.globalCompositeOperation='source-atop';x.fillStyle=col;x.fillRect(0,0,sw,sh);return TC[id]=c}
function make(){var S={},T=0,cx=null,api={};
  function on(k){return S[k]!=null}function age(k){return T-S[k]}
  function glow(x,y,r,c0,c1,a){if(a<=0||r<=0)return;cx.save();cx.globalAlpha=Math.min(1,a);cx.globalCompositeOperation='lighter';var gr=cx.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,c0);gr.addColorStop(.45,c1);gr.addColorStop(1,'rgba(0,0,0,0)');cx.fillStyle=gr;cx.fillRect(x-r,y-r,r*2,r*2);cx.restore()}
  function px(x,y,w,c,a){if(a<=0)return;cx.globalAlpha=Math.min(1,a);cx.fillStyle=c;cx.fillRect(Math.round(x),Math.round(y),w,w);cx.globalAlpha=1}
  function ring(x,y,r,sq,c,a,w){if(a<=0)return;var n=Math.max(16,Math.round(r*4));for(var i=0;i<n;i++){var q=i/n*6.2832;px(x+Math.cos(q)*r,y+Math.sin(q)*r*sq,w||1,c,a)}}
  function img(im,x,y,s,a,o){if(!im||a<=0)return;o=o||{};cx.save();cx.globalAlpha=Math.min(1,a);cx.imageSmoothingEnabled=false;cx.translate(Math.round(x),Math.round(y));if(o.rot)cx.rotate(o.rot);if(o.flip)cx.scale(-1,1);if(o.sh){cx.shadowColor=o.sh;cx.shadowBlur=o.sb||8}var sw=o.sw||im.width,sh2=o.h||im.height;cx.drawImage(im,o.sx||0,o.sy||0,sw,sh2,-sw*s/2,-(o.sh0||im.height)*s/2,sw*s,sh2*s);cx.restore()}
  var shk=0;
  /* ---- 鑰石 ---- */
  function gem(x,y,s,c,a){cx.save();cx.globalAlpha=a;cx.fillStyle='#0c0814';for(var j=-5;j<=5;j++){var w=(5-Math.abs(j))*.62*s+1;cx.fillRect(Math.round(x-w-1),Math.round(y+j*s-0),Math.round(w*2+2),Math.ceil(s))}cx.fillStyle=c;for(j=-4;j<=4;j++){w=(4-Math.abs(j))*.62*s+.5;cx.fillRect(Math.round(x-w),Math.round(y+j*s),Math.round(w*2),Math.ceil(s))}cx.fillStyle='rgba(255,255,255,.8)';cx.fillRect(Math.round(x-1),Math.round(y-2*s),Math.ceil(s),Math.ceil(2*s));cx.restore()}
  function keyPos(i,c){var a=i/7*6.2832+T/2600;return[c[0]+Math.cos(a)*c[2],c[1]+Math.sin(a)*c[2]*.34,Math.sin(a)]}
  function keyC(){if(on('ascend')){var u=E(age('ascend')/3200);return[L(209,211,u),L(118,18,u),L(74,5,u),L(1.5,.35,u)]}return[209,118,74,1.5]}
  function keys(front){if(!on('ritual')||(on('ascend')&&age('ascend')>3200))return;var c=keyC(),a0=C(age('ritual')/700),fl=on('blast')?Math.max(0,1-age('blast')/900):0;for(var i=0;i<7;i++){var p=keyPos(i,c);if((p[2]>=0)!==front)continue;glow(p[0],p[1],(17+5*Math.sin(T/260+i)+fl*34)*c[3]/1.5,KC[i],'rgba(40,20,60,.35)',a0*(.75+fl));gem(p[0],p[1],c[3],KC[i],a0)}}
  /* ---- 瑟琳 ---- */
  function serin(){if(!on('ritual')&&!on('lie')&&!on('wake')&&!on('stand'))return;
    if(on('stand')){var us=C(age('stand')/500);img(IM.ser,209,154,2,1);img(IM.ser_e,209,154,2,(T%3800<130)?0:1);if(on('staff'))img(IM.staff,209,154,2,1);glow(234,130,20+4*Math.sin(T/300),'rgba(190,150,255,.9)','rgba(110,60,220,.35)',on('staff')?us:0);return}
    if(on('wake')){var k=E(age('wake')/700);if(k<.5){lie(1-k*2)}else{img(IM.ser,215,176,2,(k-.5)*2,{h:30});if(T%3800>130)img(IM.ser_e,215,176,2,(k-.5)*2,{h:30});if(on('staff')){var sg=C(age('staff')/600);img(IM.staff,215,176,2,sg);glow(240,152,(22+5*Math.sin(T/260))*sg,'rgba(200,165,255,.95)','rgba(110,60,220,.4)',sg)}}return}
    if(on('fall')){var u=age('fall')/620;if(u<1){var y=L(112,164,u*u);img(IM.ser,209,y,2,1,{rot:1.57*u});return}lie(1);var d=age('fall')-620;if(d<420)for(var i=0;i<16;i++)px(209+(h(i,1)-.5)*(50+d*.2),174-h(i,2)*d*.03,2,'#8a7a80',.6*(1-d/420));return}
    if(on('lie')){lie(1);return}
    var by=Math.sin(T/700)*3,x=209,yy=(on('shadow')?L(92,112,E(age('shadow')/1500)):92)+by,dr=on('drain')?C(age('drain')/4000):0;glow(x,yy,46,'rgba(255,60,60,.35)','rgba(120,10,40,.25)',.8);img(IM.ser,x,yy,2,1);if(dr>0)img(tint('ser','#e8e4f0'),x,yy,2,dr*.38);if(!on('fall'))img(IM.ser_r,x,yy,2,1,{sh:'#ff2030',sb:6})}
  function lie(a){var gx=on('ch4')?215:209,gy=on('ch4')?196:166;cx.save();cx.globalAlpha=.4*a;cx.fillStyle='#000';cx.beginPath();cx.ellipse(gx,gy+13,44,5,0,0,7);cx.fill();cx.restore();img(IM.ser,gx,gy,2,a,{rot:1.57});if(!on('healed'))img(tint('ser','#dfe4f4'),gx,gy,2,.3*a,{rot:1.57})}
  /* ---- 金色的精魄：胸口 → 七塊鑰石；被吸走時全湧進黑影 ---- */
  function drain(){if(!on('drain')||on('fall')&&age('fall')>300)return;var c=keyC(),x=209,y=on('shadow')?L(100,120,E(age('shadow')/1500)):100,ab=on('absorb'),g=C(age('drain')/500);glow(x,y,24+4*Math.sin(T/120),'rgba(255,240,170,1)','rgba(255,170,40,.45)',g);for(var i=0;i<7;i++){var p=keyPos(i,c),tx=ab?209:p[0],ty=ab?56:p[1];for(var k=0;k<20;k++){var u=((T/900+k/20+i*.13)%1),e=u*u*(3-2*u),s=Math.sin(u*3.14)*((i%2?1:-1)*16);px(L(x,tx,e)+s*.5,L(y,ty,e)-Math.abs(s)*.9,k%3?2:3,k%3?'#ffcf5a':'#fff6c8',g*Math.sin(u*3.14)*.95)}}if(ab)for(var q=0;q<80;q++){var v=((T/650+h(q,1))%1),an=h(q,2)*6.283,r=(1-v)*100;px(209+Math.cos(an)*r,60+Math.sin(an)*r*.8,2,q%3?'#ffcf5a':'#fff6c8',v)}}
  /* ---- 晦滅之神的黑影 ---- */
  function shadow(){if(!on('shadow'))return;var x=209,y=64,s=2.4,a=E(age('shadow')/1500),u=0;y+=30*(1-a);if(on('ascend')){u=E(age('ascend')/3200);x=L(209,211,u);y=L(64,18,u);s=L(2.4,.22,u);if(age('ascend')>4600)return;if(age('ascend')>3200)a*=1-C((age('ascend')-3200)/1200)}
    for(var i=0;i<30;i++){var v=((T/1800+h(i,1))%1),w=(h(i,2)-.5)*150*s/2;px(x+w*(1-v*.4),y+(50-v*130)*s/2,Math.max(1,Math.round(4*(1-v)*s/2+1)),i%3?'#0a0614':'#2a1446',a*.7*(1-v))}
    glow(x,y,78*s/2,'rgba(120,60,200,.35)','rgba(40,10,80,.3)',a);img(IM.aba,x,y+Math.sin(T/800)*2,s,a,{sh:'rgba(120,50,220,.8)',sb:10});img(tint('aba','rgba(6,3,14,.62)'),x,y+Math.sin(T/800)*2,s,a*(on('look')&&age('look')<1800?.55:1))}
  /* ---- 塔頂的光繭 ---- */
  function cocoon(){if(!on('cocoon'))return;var d=age('cocoon'),x=211,y=17,b=on('bright')?C(age('bright')/1500):0,g=C(d/2200),p=.8+.2*Math.sin(T/(b?260:520));glow(x,y,(26+40*b)*p*(.3+.7*g),'rgba(225,255,235,.95)','rgba(70,220,160,.35)',g);if(b)glow(x,y,120*b*p,'rgba(150,255,210,.4)','rgba(40,160,120,.2)',b);for(var k=0;k<5;k++){var u=(d-k*420)/900;if(u>0&&u<1)ring(x,y,L(30,7,E(u)),.9,k%2?'#8affd0':'#ffffff',Math.sin(u*3.14))}
    for(var j=-9;j<=9;j++){var w=6.5*Math.sqrt(Math.max(0,1-j*j/90))*g;for(var i=-Math.ceil(w);i<=w;i++){if(Math.abs(i)>w)continue;var q=((j*1.3+i*.7+40)%4);px(x+i,y+j,1,Math.abs(i)>w-1?'#2a8a68':q<1?'#ffffff':q<2?'#c8ffe4':'#78e0b4',g)}}}
  /* ---- 巴爾 ---- */
  function baal(){if(!on('leap'))return;var d=age('leap')+(on('ch4')?99999:0),x=212,y=130,s=1.5,f=Math.floor(T/130)%24,sx=f%6*136,sy=Math.floor(f/6)*128,a=1;
    if(d<620){/* 影子先蓋下來，接著從上面砸下 */var u=d/620;cx.save();cx.globalAlpha=.65*u;cx.fillStyle='#000';cx.beginPath();cx.ellipse(x,214,20+90*u,5+14*u,0,0,7);cx.fill();cx.restore();if(u>.55){var v=(u-.55)/.45;img(tint('baal','rgba(8,2,6,.85)',sx,sy,136,128),x,L(-150,y,v*v),s,1)}return}
    var l=d-620;if(l<900)shk=Math.max(shk,9*(1-l/900));
    if(l<1500){for(var i=0;i<10;i++){var q=(i-4.5)*.34,ll=30+h(i,3)*60;cx.strokeStyle='rgba(6,3,8,'+(1-l/1500)+')';cx.lineWidth=2;cx.beginPath();cx.moveTo(x,216);cx.lineTo(x+Math.sin(q)*ll*1.6,216+Math.cos(q)*ll*.25);cx.stroke()}if(l<500)ring(x,214,10+l*.34,.22,'#d8a890',1-l/500,2)}
    if(on('fallB')){var k=C(age('fallB')/1400);y+=26*k;if(on('ash'))a=1-C(age('ash')/2200)}
    if(on('roar')&&age('roar')<1500){var r=age('roar');shk=Math.max(shk,6*(1-r/1500));for(var n=0;n<4;n++){var ru=(r-n*220)/800;if(ru>0&&ru<1){ring(x-26,y-44,10+ru*190,.8,n%2?'#ff8a70':'#ff3a28',(1-ru)*.8,2)}}for(var m=0;m<30;m++){var mu=((T/800+h(m,1))%1);px(h(m,2)*418,mu*190,2+(m%2),'#6a5a60',.8*(1-mu))}}
    var mad=on('raise')?1:.45;glow(x,y,120,'rgba(255,40,30,.35)','rgba(120,0,10,.22)',a*mad*(.8+.2*Math.sin(T/200)));
    if(a>0){var jx=on('raise')&&age('raise')<900?Math.sin(T/22)*1.5:0;cx.save();cx.globalAlpha=.45*a;cx.fillStyle='#000';cx.beginPath();cx.ellipse(x+8,217,84,14,0,0,7);cx.fill();cx.restore();img(IM.baal,x+jx,y,s,a,{sx:sx,sy:sy,sw:136,h:128,sh0:128});var sil=l<1700&&!on('ch4')?1-C((l-700)/1000):0;if(sil>0)img(tint('baal','rgba(8,2,6,.9)',sx,sy,136,128),x,y,s,sil)}
    if(!on('ch4')&&l<2200)for(var c=0;c<46;c++){var cu=l/(1100+h(c,1)*1100);if(cu>1)continue;var si=h(c,2)<.5?-1:1,cxx=x+si*(20+h(c,3)*170*E(cu)),cy=218-h(c,4)*70*E(cu),cr=Math.round(6+14*h(c,5)*(1-cu*.4));cx.globalAlpha=.55*(1-cu);cx.fillStyle=c%3?'#2c2228':'#4a3c40';cx.fillRect(Math.round(cxx-cr/2),Math.round(cy-cr/2),cr,cr);cx.globalAlpha=1}
    if(on('ash')){var ad=age('ash');for(var z=0;z<110;z++){var zu=(ad-h(z,1)*1500)/1300;if(zu<0||zu>1)continue;var zx=x+(h(z,2)-.5)*170,zy=y+70-h(z,3)*150;px(zx+Math.sin(zu*5+z)*8,zy-zu*70,3+Math.floor(h(z,4)*6),z%4?'#0c070c':'#3a1418',Math.sin(zu*3.14)*.9)}}}
  /* ---- 圍上來的惡魔：只看得出黑影和紅光 ---- */
  function demons(){if(!on('demons'))return;var d=age('demons');[['d1',46,176,1.6,0,0],['d2',118,160,1.3,0,300],['d4',18,196,1.9,0,620],['d3',318,160,1.3,1,160],['d1',372,178,1.6,1,420],['d2',404,196,1.9,1,760]].forEach(function(q,i){var u=E((d-q[5])/900);if(u<=0)return;var si=q[4]?1:-1,x=q[1]+si*60*(1-u),y=q[2]+Math.sin(T/420+i)*1.5,im=tint(q[0],'rgba(7,3,9,.86)');if(!im)return;img(im,x,y,q[3],u,{flip:!q[4],sh:'rgba(255,30,30,.9)',sb:6})})}
  /* ---- 瑟琳的靈魂 ---- */
  function soul(){if(!on('soul'))return;var a=E(age('soul')/1200),x=300,y=130+Math.sin(T/800)*3,fl=.72+.16*Math.sin(T/340)+.08*Math.sin(T/91);if(on('soulDim'))fl*=.62;if(on('plead')&&!on('sink')){var w=Math.sin(T/170)*5;x=L(300,188,E(age('plead')/900))+w;y=128}if(on('sink')){var u=E(age('sink')/3200);x=L(188,215,u);y=L(128,190,u);a*=1-C((u-.45)/.55)}if(a<=0)return;glow(x,y,56,'rgba(120,150,230,.35)','rgba(70,100,210,.25)',a*fl);img(IM.soul,x,y,2,a*fl)}
  /* ---- 雷納德 ---- */
  function rey(){if(!on('rey'))return;var x=40,y=168,kn=0;if(on('reyWalk')){var u=C(age('reyWalk')/2200);x=L(40,148,u);y=168-(u<1?Math.abs(Math.sin(u*19))*3:0)}if(on('kneel'))kn=E(age('kneel')/600);var a=C(age('rey')/500),hh=Math.round(L(40,29,kn)),yy=y+kn*24,giv=on('give')?C(age('give')/900)*(on('out')?1-C(age('out')/1400):1):0;
    if(giv>0){glow(x,yy-8,62+6*Math.sin(T/150),'rgba(255,245,190,1)','rgba(255,190,70,.4)',giv);glow(215,190,44+5*Math.sin(T/180),'rgba(255,245,190,1)','rgba(255,190,70,.4)',giv)}
    img(IM.rey,x,yy,2,a,{h:hh});if(!on('give')&&T%4200>130)img(IM.rey_e,x,yy,2,a,{h:hh});
    if(on('chains')&&!on('kneel')){var sx=x+26,sy=yy-34;glow(sx,sy,30+5*Math.sin(T/110),'rgba(255,250,210,1)','rgba(255,200,80,.5)',1);ring(sx,sy,6,1,'#fff2b0',1);for(var k=0;k<8;k++){var q=k*.785+T/900;px(sx+Math.cos(q)*10,sy+Math.sin(q)*10,2,'#ffd860',1)}}
    if(giv>0)for(var i=0;i<60;i++){var v=((T/1500+h(i,1))%1),e=E(v);px(L(x+14,215+(h(i,4)-.5)*40,e),L(yy-4+(h(i,2)-.5)*24,190,e)-Math.sin(v*3.14)*(18+h(i,3)*22),i%4?2:3,i%3?'#ffd860':'#fffbe0',giv*Math.sin(v*3.14))}
    if(giv>0)for(var j=0;j<26;j++){var w=((T/2200+h(j,7))%1);px(x+(h(j,8)-.5)*50,yy+20-w*100,2,j%3?'#ffd860':'#fffbe0',giv*(1-w))}}
  /* ---- 光之鎖鏈：從四面八方拉過畫面前方 ---- */
  var CH=[[-10,30,150,250],[428,20,270,250],[-10,150,120,250],[428,140,310,250],[60,-10,-10,120],[350,-10,428,110],[-10,215,428,232]];
  function chains(){if(!on('chains'))return;var d=age('chains'),br=on('snap')?age('snap'):-1;if(br>1100)return;if(d<260){cx.globalAlpha=.55*(1-d/260);cx.fillStyle='#fff4c0';cx.fillRect(0,0,418,235);cx.globalAlpha=1}CH.forEach(function(c,i){var u=E((d-i*70)/380);if(u<=0)return;var dx=c[2]-c[0],dy=c[3]-c[1],ln=Math.hypot(dx,dy),n=Math.floor(ln/9),a=.95;for(var k=0;k<n*u;k++){var x=c[0]+dx*k/n,y=c[1]+dy*k/n+Math.sin(k*.5+T/240+i)*(br<0?.8:0),rot=Math.atan2(dy,dx);if(br>=0){x+=(h(k,i)-.5)*br*.09;y+=br*br*.00012*(.5+h(i,k))-br*.02;a=1-br/1100;rot+=br*.006*(h(k,i+3)-.5)}cx.save();cx.globalAlpha=a*(.82+.18*Math.sin(T/130+k));cx.translate(Math.round(x),Math.round(y));cx.rotate(rot);if(k%2){cx.fillStyle='#8a5a10';cx.fillRect(-6,-2,12,4);cx.fillStyle='#ffe890';cx.fillRect(-5,-1,10,2)}else{cx.strokeStyle='#8a5a10';cx.lineWidth=4;cx.strokeRect(-5,-3,10,6);cx.strokeStyle='#ffd24a';cx.lineWidth=2;cx.strokeRect(-5,-3,10,6)}cx.restore()}})}
  /* ---- 走廊石門透出的光 ---- */
  function door(){if(!on('door'))return;for(var i=0;i<7;i++){var p=.5+.5*Math.sin(T/520+i*.9);glow(316+i*2,80+i*19,40+12*p,KC[i],'rgba(30,20,50,.25)',.5*p+.18)}for(var k=0;k<26;k++){var u=((T/3000+h(k,1))%1);px(318-u*150,75+h(k,2)*140-u*12,2,KC[k%7],Math.sin(u*3.14)*.75)}}
  /* ---- 薇絲菈那一箭 ---- */
  function arrow(){if(!on('arrow'))return;var d=age('arrow'),u=d/240;if(u<1){var x=L(20,150,u),y=L(215,128,u);for(var k=0;k<14;k++)px(x-k*2.4,y+k*1.6,2,k<2?'#ffffff':'#b48cff',1-k/14);return}var a=(d-240)/900;if(a<1)for(var i=0;i<34;i++)px(150+(h(i,1)-.3)*34*a+h(i,3)*8,126+(h(i,2)-.5)*16+a*a*40,2,i%3?'#8a8490':'#d8d0e0',1-a)}
  function dark(k){if(k<=0)return;cx.globalAlpha=k;cx.fillStyle='#03020a';cx.fillRect(0,0,418,235);cx.globalAlpha=1}
  api.set=function(n){S[n]=performance.now();if(n==='reset')S={}};
  api.draw=function(c,t){cx=c;T=t;shk=0;if(!Object.keys(S).length)return;cx.save();
    if(on('ritual')&&!on('ch4')&&!on('leap'))dark(.28);if(on('leap')&&!on('ch4'))dark(.34*C(age('leap')/250)*(age('leap')<620?1.9:1));if(on('sad'))dark(.34*C(age('sad')/1500)*(on('calm')?1-.6*C(age('calm')/2000):1));
    door();cocoon();shadow();keys(false);if(on('ch4')){serin();baal();soul();rey()}else{drain();serin();keys(true);arrow();demons();baal()}
    if(on('blast')&&age('blast')<420){cx.globalAlpha=.6*(1-age('blast')/420);cx.fillStyle='#ffffff';cx.fillRect(0,0,418,235);cx.globalAlpha=1;shk=Math.max(shk,5*(1-age('blast')/420))}
    if(on('fall')&&age('fall')>620&&age('fall')<900)shk=Math.max(shk,2.5);chains();cx.restore();
    if(shk>.3){var sx=Math.round(Math.sin(T/13)*shk),sy=Math.round(Math.cos(T/17)*shk);var b=api._b||(api._b=mk(418,235)),x=b.getContext('2d');x.drawImage(cx.canvas,0,0);cx.fillStyle='#000';cx.fillRect(0,0,418,235);cx.drawImage(b,sx,sy)}};
  return api}
g.StoryFX=g.StoryFX||{};g.StoryFX.ch8={load:load,make:make};
})(window);
