/* 劇情播放器：全畫面蓋在頁面上，播 assets/data/story/<id>.json 的劇本（格式見該檔的 note）
   Story.play({
     id:'prologue', base:'../assets/', v:版本,
     name:玩家姓名, hero:主角外觀（Doll.draw 用的 look），
     battle:function(kind){ return Promise }  // 劇本走到 ["battle",kind]：隱藏劇情、交給頁面打戰鬥，打贏後 resolve
     onJoin:function(npcId){}                // ["join",npc01]
     onDone:function(skipped,ch){}           // 播完或跳過；ch = 劇本 ["choice",key,…] 選到的值 {key:標籤, key_v:值}
   })
   需要先載入 common/doll.js、common/npc.js（NPC.load 完成）；有 common/music.js 就會放音樂。 */
(function(g){
'use strict';
var CSS='.sty{position:fixed;inset:0;z-index:9000;background:#0b0a0d;color:#ece4d6;font-family:"PingFang TC","Noto Sans TC","Microsoft JhengHei",system-ui,sans-serif;overflow-y:auto;-webkit-user-select:none;user-select:none;cursor:pointer}'+
'.sty[hidden]{display:none!important}'+
'.sty-w{max-width:460px;margin:0 auto;display:flex;flex-direction:column;gap:10px;padding:calc(12px + env(safe-area-inset-top,0px)) max(16px,env(safe-area-inset-right,0px)) calc(16px + env(safe-area-inset-bottom,0px)) max(16px,env(safe-area-inset-left,0px))}'+
'.sty-h{display:flex;justify-content:space-between;align-items:center;gap:8px;min-height:30px}.sty-t{font-size:14px;font-weight:700;color:#e7c26b;letter-spacing:.06em}'+
'.sty-skip{font:inherit;font-size:12px;color:#ece4d6;background:#3d2414;border:2px solid #6e4528;padding:4px 12px;cursor:pointer}'+
'.sty-st{position:relative;border:3px solid #6e4528;box-shadow:0 0 0 2px #2a1709;background:#000;line-height:0;cursor:pointer}'+
'.sty-st canvas{width:100%;height:auto;image-rendering:pixelated;display:block}'+
'.sty-n{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:0 22px;text-align:center;white-space:pre-line;line-height:1.9;font-size:15px;color:#ece6dc;letter-spacing:.05em;opacity:0;transition:opacity .5s;pointer-events:none}'+
'.sty-n.on{opacity:1}.sty-n.tt{font-size:18px;color:#e7c26b;letter-spacing:.12em}'+
'.sty-d{position:relative;padding-top:40px;overflow:hidden;transition:opacity .35s;cursor:pointer}.sty-d.off{opacity:0;pointer-events:none}'+
'.sty-pt{position:absolute;bottom:-32px;width:128px;height:128px;image-rendering:pixelated;pointer-events:none;z-index:2;transition:filter .2s steps(2)}'+
'.sty-pl{left:-16px}.sty-pr{right:-16px}.sty-pt.idle{filter:grayscale(1) brightness(.62)}'+
'.sty-b{position:relative;z-index:1;background:#0c0a09;color:#f2ede6;border:3px solid #6e4528;box-shadow:0 0 0 2px #2a1709,inset 0 0 0 2px #3d2414,inset 0 0 0 3px #9a6a3e;padding:8px 84px;height:84px;display:flex;flex-direction:column;gap:2px}'+
'.sty-nm{font-weight:700;font-size:14px;color:#d39a5c;min-height:1.2em}.sty-b.r .sty-nm{text-align:right;padding-right:22px}/* 名字往左一點，不被頭像手上的武器（例如衛兵的長矛）蓋住 */'+
'.sty-l{font-size:14px;line-height:1.55;min-width:0;height:4.65em;overflow:hidden}'+
'.sty-nx{position:absolute;right:88px;bottom:4px;font-size:11px;color:#b07a45;animation:stybob 1s steps(2) infinite}'+
'.sty-d.narr .sty-pt{visibility:hidden}.sty-d.narr .sty-b{padding:10px 16px}.sty-d.narr .sty-nm{display:none}.sty-d.narr .sty-l{color:#cfc6b8}.sty-d.narr .sty-nx{right:12px}'+
'.sty-d.noL .sty-pl,.sty-d.noR .sty-pr{visibility:hidden}'+
'@keyframes stybob{50%{transform:translateY(2px)}}'+
'.sty-cf{position:fixed;inset:0;z-index:9100;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px}'+
'.sty-cf>div{background:#0c0a09;border:3px solid #6e4528;box-shadow:0 0 0 2px #2a1709,inset 0 0 0 2px #3d2414;padding:16px 18px;max-width:320px;display:flex;flex-direction:column;gap:12px;font-size:14px;line-height:1.6}'+
'.sty-cf .r{display:flex;gap:8px;justify-content:flex-end}.sty-cf button{font:inherit;font-size:13px;color:#ece4d6;background:#3d2414;border:2px solid #6e4528;padding:5px 14px;cursor:pointer}'+
'.sty-lt{position:fixed;inset:0;z-index:9050;background:rgba(0,0,0,.7);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:18px;opacity:0;transition:opacity .35s;cursor:pointer}.sty-lt.on{opacity:1}'+
'.sty-lt .w{position:relative;width:min(400px,100%);filter:drop-shadow(0 6px 12px rgba(0,0,0,.6))}.sty-lt .p{max-height:78vh;overflow:auto;background-color:#d3b480;background-image:var(--paperT,none);background-size:256px 256px;color:#3a2616;padding:36px 40px 32px;font-size:14px;line-height:1.8;font-weight:700}.sty-lt .eg{position:absolute;pointer-events:none;image-rendering:pixelated;z-index:2}.sty-lt .eg.l,.sty-lt .eg.r{top:0;bottom:0;width:30px;background-size:30px 192px;background-repeat:repeat-y}.sty-lt .eg.l{left:0;background-image:var(--edgeL2,none)}.sty-lt .eg.r{right:0;background-image:var(--edgeR2,none)}.sty-lt .eg.t,.sty-lt .eg.b{left:0;right:0;height:30px;background-size:192px 30px;background-repeat:repeat-x}.sty-lt .eg.t{top:0;background-image:var(--edgeT2,none)}.sty-lt .eg.b{bottom:0;background-image:var(--edgeB2,none)}.sty-lt .pin{position:absolute;top:12px;width:12px;height:12px;z-index:3;background:#9a3a2a;box-shadow:0 0 0 2px #2b120a,inset -3px -3px 0 #5a1a12,inset 2px 2px 0 #e07a5a}.sty-lt .pin.a{left:22px}.sty-lt .pin.b{right:22px}'+
'.sty-lt .p p{margin:0 0 8px}.sty-lt .p p.gap{height:4px;margin:0}.sty-lt .p p.sg{text-align:right;margin-top:12px;font-weight:900}.sty-lt .tip{margin-top:12px;color:#c9b48a;font-size:12px}'+
'.sty-ch{position:fixed;inset:0;z-index:9050;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px;cursor:default}'+
'.sty-ch>div{background:#0c0a09;border:3px solid #6e4528;box-shadow:0 0 0 2px #2a1709,inset 0 0 0 2px #3d2414;padding:14px;max-width:340px;width:100%;display:flex;flex-direction:column;gap:10px}'+
'.sty-ch h4{margin:0;font-size:14px;color:#e7c26b;text-align:center;letter-spacing:.06em}.sty-ch .g{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}'+
'.sty-ch button{font:inherit;font-size:12px;color:#ece4d6;background:#2a1709;border:2px solid #6e4528;padding:6px 2px 4px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:3px}.sty-ch button:hover,.sty-ch button:focus-visible{border-color:#e7c26b;outline:none}'+
'.sty-ch img{width:32px;height:38px;image-rendering:pixelated}'+
'@media (prefers-reduced-motion:reduce){.sty-nx{animation:none}}';
var SW=418,SH=235,BANDH=140,B4=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
var FR=['#5a1e12','#8c3418','#c0561f','#e08030','#f2aa4c','#ffd27e','#fff0c4'];
function mk(w,h){var c=document.createElement('canvas');c.width=w;c.height=h;return c}
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function loadImg(src,tr){tr=tr==null?1:tr;return new Promise(function(res){var im=new Image(),dn=false,t=setTimeout(function(){if(dn)return;dn=true;im.onload=im.onerror=null;if(tr>0)loadImg(src+(src.indexOf('?')<0?'?':'&')+'r='+tr,tr-1).then(res);else res(null)},10000);im.onload=function(){if(dn)return;dn=true;clearTimeout(t);res(im)};im.onerror=function(){if(dn)return;dn=true;clearTimeout(t);res(null)};im.src=src})}/* 10 秒沒回應重抓一次，再不行就略過（避免卡在讀取中） */
function anim(ms,fn){return new Promise(function(res){var t0=performance.now();(function f(t){var u=Math.min(1,(t-t0)/Math.max(1,ms));fn(u);if(u<1)requestAnimationFrame(f);else res()})(t0)})}
var sleep=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
/* 長句自動分格：超過 40 字就在句末標點處切開 */
function splitLong(t,max){max=max||40;if(t.length<=max)return[t];var out=[],cur='';(t.match(/[^。！？]+[。！？」]*|[^。！？]+$/g)||[t]).forEach(function(seg){if(cur&&(cur+seg).length>max){out.push(cur);cur=seg}else cur+=seg});if(cur)out.push(cur);return out}
var cssOn=false;
function play(o){
  if(!cssOn){var st=el('style');st.textContent=CSS;document.head.appendChild(st);cssOn=true}
  var base=o.base||'../assets/',q=o.v?'?v='+o.v:'';
  return Promise.all([fetch(base+'data/story/'+o.id+'.json'+q).then(function(r){if(!r.ok)throw new Error('劇本讀取失敗');return r.json()})]).then(function(r){var doc=r[0];return doc.fx?fxLoad(base,doc.fx,q).then(function(){return r}):r}).then(function(r){var doc=r[0],bgs=doc.bg||{},keys=Object.keys(bgs);
    var who=doc.who||{},wk=Object.keys(who);/* who：不是 NPC 的說話者（例如魔王）用圖片當頭像 {名字:{img:相對 assets 的路徑, crop:[x,y,w,h], flip}} */
    return Promise.all(keys.map(function(k){return loadImg(base+'story/'+bgs[k]+q)}).concat(wk.map(function(k){return loadImg(base+who[k].img+q)})).concat(wk.map(function(k){return who[k].eyes?loadImg(base+who[k].eyes+q):null}))).then(function(ims){var IMG={},WHO={},n0=keys.length+wk.length;keys.forEach(function(k,i){IMG[k]=ims[i]});wk.forEach(function(k,i){if(ims[keys.length+i])WHO[k]=Object.assign({im:ims[keys.length+i],eim:ims[n0+i]||null},who[k])});/* eyes：另一張眼睛圖層，會眨眼、可加 glow 光暈 */var fk=wk.filter(function(k){return WHO[k]&&who[k].frames&&who[k].frames.length});return Promise.all(fk.map(function(k){return Promise.all(who[k].frames.map(function(f){return loadImg(base+f+q)})).then(function(L){WHO[k].fr=[WHO[k].im].concat(L.filter(Boolean))})})).then(function(){return run(o,doc,IMG,WHO)})})})}
/* 特別的劇情演出：劇本寫 "fx":"ch8" → 載入 common/storyfx_ch8.js；載入失敗就照常播劇情，只是沒有演出 */
function fxLoad(base,n,q){return new Promise(function(res){if(g.StoryFX&&g.StoryFX[n])return res();var e=document.createElement('script'),t=setTimeout(res,8000);e.onload=e.onerror=function(){clearTimeout(t);res()};e.src=base+'../common/storyfx_'+n+'.js'+q;document.head.appendChild(e)}).then(function(){return g.StoryFX&&g.StoryFX[n]?g.StoryFX[n].load(base,q):null})}
function run(o,doc,IMG,WHO){WHO=WHO||{};return new Promise(function(done){
  var root=el('div','sty'),w=el('div','sty-w'),hd=el('div','sty-h'),tt=el('span','sty-t',doc.title||''),sk=el('button','sty-skip','跳過');sk.type='button';hd.appendChild(tt);hd.appendChild(sk);
  var st=el('div','sty-st'),cv=mk(SW,SH),narr=el('div','sty-n');st.setAttribute('role','button');st.tabIndex=0;st.appendChild(cv);st.appendChild(narr);
  var dw=el('div','sty-d off'),pL=mk(32,32),pR=mk(32,32),bx=el('div','sty-b'),who=el('div','sty-nm'),line=el('div','sty-l'),nx=el('div','sty-nx','▼');
  pL.className='sty-pt sty-pl';pR.className='sty-pt sty-pr';dw.setAttribute('role','button');dw.tabIndex=0;bx.appendChild(who);bx.appendChild(line);bx.appendChild(nx);dw.appendChild(pL);dw.appendChild(pR);dw.appendChild(bx);
  w.appendChild(hd);w.appendChild(st);w.appendChild(dw);root.appendChild(w);document.body.appendChild(root);
  var cx=cv.getContext('2d'),lx=pL.getContext('2d'),rx=pR.getContext('2d'),f48=mk(48,48);[cx,lx,rx].forEach(function(c){c.imageSmoothingEnabled=false});
  var STEPS=(doc.steps||[]).slice(),pend=[];
  var NM=o.name||'冒險者',M=g.Music,FX=doc.fx&&g.StoryFX&&g.StoryFX[doc.fx]?g.StoryFX[doc.fx].make():null;
  /* 狀態 */
  var pic=null,picS=3,picOn=false,picA=0,scene='black',weather='none',rainAmt=0,rainTarget=0,ship=false,bolt=0,nextBolt=0,cam=-1,fadeA=0,xfFrom=null,xfA=0,pc=0,waiting=false,busy=false,heroShown=false,lastNPC=null,alive=true,band=null;
  var drops=[];for(var i=0;i<130;i++)drops.push({x:Math.random()*SW,y:Math.random()*SH,v:6+Math.random()*3,l:9+(Math.random()*7|0)});
  var embers=[];for(var i=0;i<70;i++)embers.push({x:Math.random()*SW,y:Math.random()*SH,v:.25+Math.random()*.6,w:Math.random()*6.28,s:Math.random()<.25?2:1});/* weather:'embers'：往上飄的火星（回憶的火場） */
  var flakes=[];for(var i=0;i<110;i++)flakes.push({x:Math.random()*SW,y:Math.random()*SH,v:.3+Math.random()*.7,w:Math.random()*6.28,s:Math.random()<.3?2:1});/* weather:'snow' 飄雪／'blizzard' 暴風雪 */
  function drawSnow(t,hard){flakes.forEach(function(e,i){if(!hard&&i%2)return;e.y+=e.v*(hard?2.2:1);e.x+=hard?-e.v*2.6:Math.sin(t/900+e.w)*.3;if(e.y>SH+2||e.x<-4){e.y=-3;e.x=Math.random()*(SW+(hard?120:0))}cx.fillStyle='rgba(255,255,255,'+(.55+.4*(e.s-1))+')';cx.fillRect(Math.round(e.x),Math.round(e.y),e.s,e.s)});if(hard){cx.fillStyle='rgba(225,235,245,'+(.1+.06*Math.sin(t/1300))+')';cx.fillRect(0,0,SW,SH)}}
  function drawEmbers(t){embers.forEach(function(e){e.y-=e.v;e.x+=Math.sin(t/700+e.w)*.25;if(e.y<-4){e.y=SH+Math.random()*20;e.x=Math.random()*SW}var f=.5+.5*Math.sin(t/120+e.w*3);cx.fillStyle='rgba(255,'+(150+(f*70|0))+',70,'+(.35+.55*f)+')';cx.fillRect(Math.round(e.x),Math.round(e.y),e.s,e.s)})}
  function setWeather(x){weather=x||'none';rainTarget=weather==='storm'?1:weather==='drizzle'?.28:0}
  function buildBand(){var src=IMG.village;band=mk(SW,BANDH);if(!src)return;var t=mk(SW,1).getContext('2d');t.drawImage(src,0,0);var top=t.getImageData(0,0,SW,1).data,b=band.getContext('2d'),d=b.createImageData(SW,BANDH);
    for(var y=0;y<BANDH;y++){var tt2=(y+1)/BANDH;for(var x=0;x<SW;x++){var th=(B4[(y&3)*4+(x&3)]+.5)/16,s=Math.min(1,Math.floor(tt2*10+th)/10),k=(y*SW+x)*4;d.data[k]=top[x*4]*s;d.data[k+1]=top[x*4+1]*s;d.data[k+2]=top[x*4+2]*s;d.data[k+3]=255}}b.putImageData(d,0,0)}
  buildBand();
  /* 爐火：只重新上色艾德蒙家原圖的火焰像素 */
  var FIRE=[];(function(){var im=IMG.house;if(!im)return;var c=mk(SW,SH).getContext('2d');c.drawImage(im,0,0);var d=c.getImageData(0,0,SW,SH).data,L=function(x,y){var k=(y*SW+x)*4;return d[k]*.3+d[k+1]*.59+d[k+2]*.11},inF=function(x,y){return x>=42&&x<=62&&y>=115&&y<=154&&L(x,y)>95};
    for(var y=115;y<=154;y++)for(var x=42;x<=62;x++)if(inF(x,y))FIRE.push({x:x,y:y,l:Math.min(1,(L(x,y)-95)/110),e:!inF(x,y-1)||!inF(x-1,y)||!inF(x+1,y)})})();
  function drawRain(amt,clip){if(amt<=0)return;var n=Math.floor(drops.length*amt);cx.fillStyle=amt>.5?'rgba(150,168,200,.55)':'rgba(160,175,205,.38)';
    for(var i=0;i<n;i++){var d=drops[i];if(clip&&!(d.x>=clip[0]&&d.x<=clip[2]&&d.y>=clip[1]&&d.y<=clip[3]))continue;for(var k=0;k<d.l;k++)cx.fillRect(Math.round(d.x+k/3),Math.round(d.y-k),1,1)}}
  function stepRain(){drops.forEach(function(d){d.y+=d.v;d.x-=d.v/3;if(d.y>SH+6){d.y=-Math.random()*20;d.x=Math.random()*(SW+60)}})}
  function drawShip(a){cx.save();cx.globalAlpha=a;cx.fillStyle='#06060a';cx.beginPath();cx.moveTo(0,SH);for(var x=0;x<=SW;x+=6)cx.lineTo(x,168+Math.sin(x/26)*10+Math.sin(x/9)*3);cx.lineTo(SW,SH);cx.fill();
    cx.translate(222,150);cx.rotate(-.32);cx.beginPath();cx.moveTo(-46,0);cx.lineTo(44,0);cx.lineTo(34,13);cx.lineTo(-38,13);cx.fill();cx.fillRect(-3,-62,3,62);cx.fillRect(-28,-38,2,38);
    cx.beginPath();cx.moveTo(1,-58);cx.lineTo(30,-36);cx.lineTo(18,-14);cx.lineTo(1,-12);cx.fill();cx.beginPath();cx.moveTo(-26,-34);cx.lineTo(-8,-22);cx.lineTo(-26,-10);cx.fill();cx.restore();
    cx.save();cx.globalAlpha=a;cx.fillStyle='#06060a';cx.beginPath();cx.moveTo(150,SH);for(var x2=150;x2<=300;x2+=5)cx.lineTo(x2,158-Math.max(0,22-Math.abs(x2-232)/2.6)+Math.sin(x2/7)*2);cx.lineTo(300,SH);cx.fill();cx.restore()}
  function drawHouse(t){cx.drawImage(IMG.house,0,0);var f=.6+.2*Math.sin(t/90)+.12*Math.sin(t/37),gr=cx.createRadialGradient(51,138,2,51,138,40);gr.addColorStop(0,'rgba(255,140,60,'+(.22*f)+')');gr.addColorStop(1,'rgba(255,120,40,0)');cx.fillStyle=gr;cx.fillRect(5,95,95,80);
    FIRE.forEach(function(p){var n=Math.sin(p.x*1.3+t/110)*.5+Math.sin(p.y*.8+t/65+p.x*.5)*.5,v=p.l*.8+.12+n*(p.e?.3:.18),k=Math.max(0,Math.min(FR.length-1,Math.round(v*(FR.length-1))));cx.fillStyle=FR[k];cx.fillRect(p.x,p.y,1,1)});
    var c=.6+.4*Math.sin(t/55+Math.sin(t/23)),g2=cx.createRadialGradient(213,110,0,213,110,14);g2.addColorStop(0,'rgba(255,200,110,'+(.32*c)+')');g2.addColorStop(1,'rgba(255,180,90,0)');cx.fillStyle=g2;cx.fillRect(196,94,34,34);cx.fillStyle='#ffe2a0';cx.fillRect(213,108+(c>.8?0:1),1,2);
    stepRain();drawRain(.5,[178,34,244,101])}
  function bgImg(s){return s&&s!=='black'&&s!=='house'?IMG[s]||null:null}/* 劇本 bg 裡登記的背景都能用（village、vnight、dawn、forest…） */
  function draw(t){if(rainAmt!==rainTarget&&!busy)rainAmt+=(rainTarget-rainAmt)*.02;cx.fillStyle='#000';cx.fillRect(0,0,SW,SH);
    if(cam>=0){cx.drawImage(band,0,SH-cam);if(IMG.village)cx.drawImage(IMG.village,0,SH+BANDH-cam)}
    else if(scene==='house'&&IMG.house)drawHouse(t);else{var b=bgImg(scene);if(b)cx.drawImage(b,0,0)}
    if(xfFrom&&cam<0){var fb=bgImg(xfFrom);if(fb){cx.save();cx.globalAlpha=xfA;cx.drawImage(fb,0,0);cx.restore()}}
    if(weather==='storm'&&cam<0&&scene==='black'&&t>nextBolt){bolt=t;nextBolt=t+2600+Math.random()*4200}
    if(bolt&&cam<0&&scene==='black'){var dt=t-bolt,a=0;if(dt<90)a=.85;else if(dt<150)a=.15;else if(dt<230)a=.6;else if(dt<700)a=.6*(1-(dt-230)/470);if(a>0){cx.fillStyle='rgba(200,210,235,'+a+')';cx.fillRect(0,0,SW,SH);if(ship)drawShip(Math.min(1,a*1.6))}}
    if(scene!=='house'){stepRain();drawRain(rainAmt)}
    if(FX&&cam<0&&scene!=='black'){try{FX.draw(cx,performance.now())}catch(e){FX=null}}/* 劇情演出 */
    if(weather==='embers'&&cam<0)drawEmbers(t);if((weather==='snow'||weather==='blizzard')&&cam<0)drawSnow(t,weather==='blizzard');
    picA+=((picOn?1:0)-picA)*.08;if(pic==='@portal'&&picA>.01)drawPortal(t,picA);else if(pic&&picA>.01){var pw=pic.width*picS,ph=pic.height*picS,px=Math.round(SW/2-pw/2),py=Math.round(SH*.42-ph/2+Math.sin(t/700)*2),gl=.55+.25*Math.sin(t/480),gr=cx.createRadialGradient(SW/2,py+ph/2,4,SW/2,py+ph/2,pw*1.1);
      gr.addColorStop(0,'rgba(235,240,250,'+(.35*gl*picA)+')');gr.addColorStop(1,'rgba(235,240,250,0)');cx.fillStyle=gr;cx.fillRect(px-pw,py-ph,pw*3,ph*3);cx.save();cx.globalAlpha=picA;cx.imageSmoothingEnabled=false;cx.drawImage(pic,px,py,pw,ph);cx.restore()}/* pic：畫面中央的圖（例如神秘的蛋），帶微弱光暈 */
    if(fadeA>0){cx.fillStyle='rgba(0,0,0,'+fadeA+')';cx.fillRect(0,0,SW,SH)}}
  /* 幻境入口（程式畫）：紫色四芒星、中間白十字，跟地圖上的幻境門同一個樣子，放大到畫面高度的一半 */
  var PTC=mk(60,60),ptx=PTC.getContext('2d');
  function starGate(x,N,tt){var C=N/2,R=N*.47,img=x.createImageData(N,N),d=img.data,br=.82+.18*Math.sin(tt*Math.PI),fl=Math.pow(Math.max(0,Math.sin(tt*5.3)),12),cl=1+fl*.35,w=N>40?1.2:.7;
  function sd(dx,dy,Rr){var ax=Math.abs(dx)/Rr,ay=Math.abs(dy)/Rr;return Math.pow(Math.pow(ax,.62)+Math.pow(ay,.62),1/.62)}/* < 1：在四芒星裡 */
  for(var y=0;y<N;y++)for(var X=0;X<N;X++){var dx=X+.5-C,dy=y+.5-C,s=sd(dx,dy,R*br),r=0,g=0,b=0,a=0;
    if(s<1){r=40+s*60;g=10+s*20;b=80+s*110;a=255;if(s>.8){r=170;g=90;b=255}if(s>.9){r=215;g=160;b=255}}
    else{var s2=sd(dx,dy,R*br*1.25);if(s2<1){r=150;g=70;b=230;a=Math.round((1-s2)*200*br)}else{var s3=sd(dx,dy,R*1.5);if(s3<1){r=120;g=50;b=200;a=Math.round((1-s3)*110)}}}/* 外面兩層淡紫光暈 */
    var ax=Math.abs(dx),ay=Math.abs(dy),L=R*.95*cl;if((ay<w&&ax<L)||(ax<w&&ay<L*.8)){var t=1-Math.max(ax/L,ay/(L*.8)),m=Math.min(1,t*1.4);r+=(255-r)*m;g+=(240-g)*m;b+=(255-b)*m;a=Math.max(a,Math.round(255*Math.min(1,t*2)))}/* 中間白十字 */
    var dd=Math.abs(ax-ay)*.7071,dr=(ax+ay)*.7071,DL=R*.82*br*(1+fl*.25),dw=N>40?1.6:.9;if(dd<dw&&dr<DL){var t2=(1-dr/DL)*(1-dd/dw),m2=Math.min(1,t2*1.3);r+=(235-r)*m2;g+=(205-g)*m2;b+=(255-b)*m2;a=Math.max(a,Math.round(230*Math.min(1,t2*1.6)))}/* 四個對角的淡紫白光芒，比十字短、比較柔 */
    var dg=Math.max(0,1-Math.sqrt(dx*dx+dy*dy)/(R*.95))*Math.pow(Math.max(0,1-dd/(R*.3)),2)*.8;if(dg>0&&s>=1){r+=(200-r)*dg;g+=(150-g)*dg;b+=(255-b)*dg;a=Math.max(a,Math.round(200*dg))}/* 對角方向一層淡光暈，讓四芒星不會只有上下左右重 */
    var cg=Math.max(0,1-Math.sqrt(dx*dx+dy*dy)/(N*.12*cl));if(cg>0){r+=(255-r)*cg;g+=(255-g)*cg;b+=(255-b)*cg;a=Math.max(a,Math.round(255*cg))}
    var i=(y*N+X)*4;d[i]=r;d[i+1]=g;d[i+2]=b;d[i+3]=a}
  x.putImageData(img,0,0);
  for(var j=0;j<6;j++){var tw=Math.max(0,Math.sin(tt*2+j*1.7));if(tw<.3)continue;var h1=Math.sin((j+2)*127.1)*43758.5453,h2=Math.sin((j+9)*127.1)*43758.5453,px=Math.floor((h1-Math.floor(h1))*N),py=Math.floor((h2-Math.floor(h2))*N);if(sd(px-C,py-C,R)<1.3)continue;x.fillStyle=j%2?'rgba(170,255,240,'+tw+')':'rgba(255,255,255,'+tw+')';x.fillRect(px,py,1,1)}}/* 周圍忽亮忽滅的小星點 */
  function drawPortal(t,a){starGate(ptx,60,t/1000);var cy=Math.round(SH*.4),px=Math.round(SW/2-60),py=cy-60;var gr=cx.createRadialGradient(SW/2,cy,4,SW/2,cy,95);gr.addColorStop(0,'rgba(200,150,255,'+(.5*a)+')');gr.addColorStop(.5,'rgba(130,60,220,'+(.22*a)+')');gr.addColorStop(1,'rgba(90,30,180,0)');cx.fillStyle=gr;cx.fillRect(SW/2-100,cy-100,200,200);/* 房間裡的紫光 */cx.save();cx.globalAlpha=a;cx.imageSmoothingEnabled=false;cx.drawImage(PTC,px,py,120,120);cx.restore()}
  function portrait(ctx,lk,t,flip,wd){ctx.clearRect(0,0,32,32);if(!lk||!g.Doll)return;Doll.draw(f48,lk,t);ctx.save();if(flip){ctx.translate(32,0);ctx.scale(-1,1)}if(wd)ctx.drawImage(f48,8+wd[0],4,32-wd[0]-wd[1],32,0,0,32-wd[0]-wd[1],32);else ctx.drawImage(f48,8,4,32,32,0,0,32,32);ctx.restore()}/* wd：[往外側移幾格, 內側少畫幾格] */
  var heroLook=o.hero?Object.assign({},o.hero,{weapon:null,shield:null,halo:[]}):null,npcLook={};
  function lookOf(id){if(!(id in npcLook))npcLook[id]=g.NPC?NPC.look(id,/^npc_mob/.test(id)?true:false):null/* 路人（npc_mob_…）連手上的東西一起畫，例如衛兵的長矛 */;return npcLook[id]}
  var SL={L:null,R:null},slT={L:0,R:0},tick=0;/* 對話頭像左右兩格：主角固定左邊；其他人誰說話誰上，換掉比較久沒說話的那格 */
  function fit(c,ctx,n,h){h=h||n;if(c.width!==n||c.height!==h){c.width=n;c.height=h;ctx.imageSmoothingEnabled=false;c.style.height=h===n?'':(128*h/n)+'px'}}/* h：比較高的頭像（who.tall），往對話框上方長出去 */
  function dBr(rx,im,cr,RW,RH,DY,BR){var sy=RH/cr[3];if(!BR||!DY||BR<=cr[1]||BR>=cr[1]+cr[3]){rx.drawImage(im,cr[0],cr[1],cr[2],cr[3],0,DY,RW,RH);return}var h1=BR-cr[1],h2=cr[3]-h1;rx.drawImage(im,cr[0],BR,cr[2],h2,0,h1*sy,RW,h2*sy);rx.drawImage(im,cr[0],cr[1],cr[2],h1,0,DY*sy,RW,h1*sy)}/* 呼吸：下半（腳）不動、上半往下壓 */
  function drawWho(c,rx,w,t,flip){var RW=w.hd?(w.crop?w.crop[2]:w.im.width):32,RH=(w.tall&&w.crop)?Math.round(RW*w.crop[3]/w.crop[2]):RW;fit(c,rx,RW,RH);var IM=w.fr&&w.fr.length>1?w.fr[Math.floor(t/(w.fps||170))%w.fr.length]:w.im,DY=w.breath?(Math.sin(t/550)>0?1:0):0,BR=w.breath|0;/* who.frames：輪流播的畫格（例如火焰）；who.breath：呼吸，原圖這一列以上往下壓 1 格、以下（腳）不動 *//* who.hd：大圖（例如怪物）用原尺寸畫，不縮成 32 格 */
    rx.clearRect(0,DY,RW,RH);var cr=w.crop||[0,0,w.im.width,w.im.height];rx.save();if(w.ghost){var gt=t/1000,ga=.62+.2*Math.sin(gt*1.7)+.08*Math.sin(gt*4.3),gc=gt%5.3;if(gc<.5)ga-=.4*Math.sin(gc/.5*Math.PI);rx.globalAlpha=Math.max(.18,Math.min(.9,ga))}/* who.ghost：亡魂若隱若現 */if(flip){rx.translate(RW,0);rx.scale(-1,1)}if(w.aura){var ap=.6+.4*Math.sin(t/420);rx.shadowColor='rgba(230,24,36,'+(.65+.35*ap)+')';rx.shadowBlur=1.5+ap*2;dBr(rx,IM,cr,RW,RH,DY,BR);rx.shadowBlur=0}/* who.aura：被附身——輪廓一圈脈動的紅光 */dBr(rx,IM,cr,RW,RH,DY,BR);if(w.aura){for(var mi=0;mi<9;mi++){var ph=((t/2600)+mi*.113)%1,sx=Math.sin(mi*12.9898)*43758.5453;sx=sx-Math.floor(sx);var mx=Math.round(RW*(.22+sx*.56)+Math.sin(t/700+mi)*1.5),my=Math.round(RW*(1-ph*1.05)),ma=Math.sin(ph*Math.PI)*.55;rx.fillStyle=(mi%3?'rgba(70,24,58,':'rgba(20,6,16,')+(ma*1.4).toFixed(2)+')';rx.fillRect(mx,my,1+(mi%2),1+(mi%3===0?1:0))}}/* 黑氣：小黑點從下往上緩緩飄 */if(w.eim){var bk=(t+700)%3600<130;if(!bk){var gl=w.glow;if(gl){var pu=.55+.45*Math.sin(t/650);rx.shadowColor=gl;rx.shadowBlur=2+pu*3;rx.globalAlpha=.75+.25*pu}dBr(rx,w.eim,cr,RW,RH,DY,BR);rx.shadowBlur=0;rx.globalAlpha=1}}rx.restore()}
  function occDraw(c,ctx,occ,t,left){if(!occ){fit(c,ctx,32);ctx.clearRect(0,0,32,32);return}
    if(WHO[occ]){var w=WHO[occ];drawWho(c,ctx,w,t,left?!w.flip:!!w.flip);return}/* who 的 flip 是照右邊設計的，站左邊時反過來 */
    fit(c,ctx,32);if(occ==='P')portrait(ctx,heroLook,t+400,false);else portrait(ctx,lookOf(occ),t+700,!left,WIDE[occ])}
  function loop(t){if(!alive)return;if(!root.hidden){draw(t);occDraw(pL,lx,SL.L,t,true);occDraw(pR,rx,SL.R,t,false)}requestAnimationFrame(loop)}
  requestAnimationFrame(loop);
  /* 播放 */
  function showNarr(t,title){narr.classList.remove('on');narr.classList.toggle('tt',!!title);setTimeout(function(){narr.textContent=t;narr.classList.add('on')},280)}
  function hideNarr(){narr.classList.remove('on')}
  function showBox(v){dw.classList.toggle('off',!v)}
  function fadeTo(s,op){busy=true;showBox(false);hideNarr();return anim(500,function(u){fadeA=u}).then(function(){scene=s;cam=-1;setWeather(op&&op.weather);rainAmt=rainTarget;return sleep(150)}).then(function(){return anim(600,function(u){fadeA=1-u})}).then(function(){busy=false})}
  function isNpc(sp){return !!(g.NPC&&NPC.get(sp))}
  function fits(t){line.textContent=t;return line.scrollHeight<=line.clientHeight+1}
  /* 依對話框實際寬度分頁：放不下三行就換下一格，盡量在標點處斷開；對白的「」只包在頭尾 */
  function paginate(text,q){var out=[],i=0,n=text.length;while(i<n){var lo=i+1,hi=n,best=i+1;
      while(lo<=hi){var m=(lo+hi)>>1,t=(q&&i===0?'「':'')+text.slice(i,m)+(q&&m===n?'」':'');if(fits(t)){best=m;lo=m+1}else hi=m-1}
      if(best<n){for(var k=best;k>i+Math.floor((best-i)*.45);k--){if('。！？，、…；：」—'.indexOf(text[k-1])>=0){best=k;break}}}
      out.push((q&&i===0?'「':'')+text.slice(i,best)+(q&&best===n?'」':''));i=best}
    return out.length?out:['']}
  var WIDE={npc_baal:[2,2]};
  function speaker(sp,text,side,nm){var narrM=sp==='N';dw.classList.toggle('narr',narrM);
    who.textContent=nm?nm:sp==='P'?NM:isNpc(sp)?NPC.get(sp).name:narrM?'':sp;/* say 的第 4 欄 {name:'…'}：換顯示的名字（例如路人共用的村民頭像） */
    var act=null,pic=sp==='P'||!!WHO[sp]||isNpc(sp);
    if(!narrM){if(sp==='P'){if(SL.R==='P')SL.R=null;SL.L='P';act='L';heroShown=true}
      else if(pic){if(side==='L'||side==='R'){var ot=side==='L'?'R':'L';if(SL[ot]===sp)SL[ot]=null;SL[side]=sp;act=side}/* say 的第 4 欄 {side:'L'|'R'}：手動指定左右 */
        else if(SL.L===sp)act='L';else if(SL.R===sp)act='R';else{act=!SL.R?'R':!SL.L?'L':(slT.L<=slT.R?'L':'R');SL[act]=sp}}
      else act='R';if(pic)slT[act]=++tick}
    dw.classList.toggle('noL',!SL.L);dw.classList.toggle('noR',!SL.R);bx.classList.toggle('r',act==='R');bx.style.paddingLeft=!narrM&&WIDE[SL.L]?'100px':'';bx.style.paddingRight=!narrM&&WIDE[SL.R]?'100px':'';nx.style.right=!narrM&&WIDE[SL.R]?'102px':!narrM&&WIDE[SL.L]?'74px':'';who.style.paddingRight=act==='R'&&WIDE[SL.R]?'4px':'';pend=paginate(text,!narrM);line.textContent=pend.shift();/* 頭像特別寬的（巴爾）：文字多讓一點，不會被蓋住 */
    pL.classList.toggle('idle',!(pic&&act==='L'));pR.classList.toggle('idle',!(pic&&act==='R'))}
  function next(){
    while(pc<STEPS.length&&alive){var s=STEPS[pc],op=s[2]||{};
      if(s[0]==='mark'||s[0]==='start'){pc++;continue}
      if(s[0]==='scene'){scene=s[1];cam=-1;setWeather(op.weather);rainAmt=rainTarget;pc++;continue}
      if(s[0]==='pic'){if(s[1]==='@portal'){pic='@portal';picOn=true}else if(s[1]&&IMG[s[1]]){pic=IMG[s[1]];picS=op.s||3;picOn=true}else picOn=false;pc++;continue}
      if(s[0]==='letter'){showBox(false);hideNarr();busy=true;showLetter(fill(String(s[1])),op).then(function(){busy=false;pc++;next()});return}/* letter：羊皮紙信件（文字用 \n 分段，點一下關閉） */
      if(s[0]==='choice'){showBox(false);hideNarr();busy=true;askChoice(s[1],op).then(function(){busy=false;pc++;next()});return}
      if(s[0]==='fx'){if(FX)String(s[1]).split(',').forEach(function(n){FX.set(n)});if(FX&&op.wait){showBox(false);hideNarr();busy=true;sleep(op.wait).then(function(){busy=false;pc++;next()});return}pc++;continue}/* fx：演出（可用逗號一次下好幾個；wait：等幾毫秒再繼續） */
      if(s[0]==='bgm'){if(M)M.play(s[1],s[2]||1500);pc++;continue}
      if(s[0]==='bgmfade'){if(M)M.fade(s[1]||1500);pc++;continue}
      if(s[0]==='amb'){if(M&&M.amb)M.amb(s[1],s[2]||1500);pc++;continue}/* amb：環境音（assets/audio/<名稱>.m4a，循環，跟背景音樂一起播） */
      if(s[0]==='sfx'){if(M&&M.sfx)M.sfx(s[1]);pc++;continue}/* sfx：單次音效 */
      if(s[0]==='ambfade'){if(M&&M.ambFade)M.ambFade(s[1]||1500);pc++;continue}
      if(s[0]==='join'){if(o.onJoin)o.onJoin(s[1]);pc++;continue}
      if(s[0]==='stage'){showBox(false);if('ship' in op)ship=op.ship;if(op.bolt)setTimeout(function(){bolt=performance.now()},350);showNarr(fill(String(s[1])));waiting=true;return}
      if(s[0]==='notice'){showBox(false);showNarr('✦ '+fill(String(s[1]))+' ✦',true);waiting=true;return}
      if(s[0]==='say'){hideNarr();showBox(true);speaker(s[1],fill(String(s[2])),s[3]&&s[3].side,s[3]&&s[3].name);waiting=true;return}
      if(s[0]==='pan'){busy=true;hideNarr();sleep(600).then(function(){ship=false;var H=SH+BANDH;return anim(4200,function(u){var e=u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2;cam=Math.round(e*H);rainAmt=1-(1-.28)*e})}).then(function(){scene='village';cam=-1;setWeather('drizzle');rainAmt=rainTarget;busy=false;pc++;next()});return}
      if(s[0]==='fade'){fadeTo(s[1],op).then(function(){pc++;next()});return}
      if(s[0]==='xfade'){busy=true;showBox(false);xfFrom=scene;scene=s[1];anim(s[2]||3000,function(u){xfA=1-u}).then(function(){xfFrom=null;busy=false;pc++;next()});return}
      if(s[0]==='battle'){showBox(false);hideNarr();busy=true;root.hidden=true;var p=o.battle?o.battle(s[1]):Promise.resolve();Promise.resolve(p).then(function(){root.hidden=false;scene='black';setWeather('none');rainAmt=0;busy=false;pc++;next()});return}
      if(s[0]==='end')break;
      pc++}
    finish(false)}
  /* 劇本變數：{name} 玩家名字、{key} = ["choice",key] 選到的標籤 */
  var CH={};function fill(x){return x.replace(/\{(\w+)\}/g,function(m,k){return k==='name'?NM:CH[k]!=null?CH[k]:m})}
  function showLetter(t,op){return new Promise(function(res){var ov=el('div','sty-lt'),pp=el('div','p');t.split('\n').forEach(function(ln){pp.appendChild(el('p',ln?null:'gap',ln))});if(op.sign)pp.appendChild(el('p','sg',op.sign));var wr=el('div','w');wr.appendChild(pp);['l','r','t','b'].forEach(function(k){wr.appendChild(el('div','eg '+k))});wr.appendChild(el('div','pin a'));wr.appendChild(el('div','pin b'));ov.appendChild(wr);ov.appendChild(el('div','tip','點一下繼續'));
    requestAnimationFrame(function(){ov.classList.add('on')});ov.addEventListener('click',function(ev){ev.stopPropagation();ov.classList.remove('on');setTimeout(function(){ov.remove();res()},350)});root.appendChild(ov)})}
  function askChoice(key,op){return new Promise(function(res){var ov=el('div','sty-ch'),bx2=el('div'),g2=el('div','g');if(op.title)bx2.appendChild(el('h4',null,op.title));
    (op.opts||[]).forEach(function(c){var b=el('button');b.type='button';if(c[2]){var im=el('img');im.src=(o.base||'../assets/')+c[2];im.alt='';b.appendChild(im)}b.appendChild(el('span',null,c[1]));b.addEventListener('click',function(ev){ev.stopPropagation();CH[key]=c[1];CH[key+'_v']=c[0];ov.remove();res()});g2.appendChild(b)});
    bx2.appendChild(g2);ov.appendChild(bx2);ov.addEventListener('click',function(ev){ev.stopPropagation()});root.appendChild(ov)})}
  function advance(){if(busy||!waiting)return;if(pend.length){line.textContent=pend.shift();return}waiting=false;pc++;next()}
  function finish(skipped){if(!alive)return;alive=false;if(M&&M.ambFade)M.ambFade(600);root.remove();if(o.onDone)o.onDone(!!skipped,CH);done(!!skipped)}
  /* 劇情中點畫面任何地方都能前進（跳過按鈕與確認視窗除外） */
  root.addEventListener('click',function(ev){if(ev.target.closest&&ev.target.closest('.sty-skip,.sty-cf'))return;advance()});
  function onKey(ev){if(!alive){document.removeEventListener('keydown',onKey);return}if(root.hidden)return;if(ev.key==='Enter'||ev.key===' '){if(ev.target&&ev.target.closest&&ev.target.closest('.sty-skip,.sty-cf'))return;ev.preventDefault();advance()}}
  document.addEventListener('keydown',onKey);
  sk.addEventListener('click',function(){var cf=el('div','sty-cf'),bxx=el('div'),r=el('div','r'),no=el('button',null,'繼續觀看'),yes=el('button',null,'跳過');no.type=yes.type='button';
    bxx.appendChild(el('div',null,o.skipText||'確定要跳過「'+(doc.title||'劇情')+'」嗎？'));r.appendChild(no);r.appendChild(yes);bxx.appendChild(r);cf.appendChild(bxx);root.appendChild(cf);
    no.onclick=function(){cf.remove()};yes.onclick=function(){cf.remove();(STEPS.filter(function(s){return s[0]==='join'})).forEach(function(s){if(o.onJoin)o.onJoin(s[1])});if(M)M.fade(800);finish(true)}});
  if(o.noSkip)sk.hidden=true;
  next()})}
g.Story={play:play,splitLong:splitLong};
})(window);
