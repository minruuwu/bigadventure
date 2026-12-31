/* Paper-doll renderer shared by the login page and the camp page.
   Based on assets/character_test/weapon_tune.html (same layer order, cut line, hair tint). */
(function(global){
'use strict';
var PAD=4,N=48,CUTROW=31,PERIOD=2000,WAX=[5/Math.hypot(5,11),-11/Math.hypot(5,11)],WG=[25,26];
var HAIR=[{n:'棕',h:0,s:112,l:11},{n:'紅',h:-13,s:160,l:17},{n:'金',h:37,s:141,l:44},{n:'藍',h:-152,s:190,l:39},{n:'綠',h:130,s:110,l:-3},{n:'黑',h:0,s:20,l:-30},{n:'白',h:0,s:0,l:90},{n:'粉',h:-36,s:170,l:54}];
var SKINN=['普通','淺色','深色'];
/* index 5 is 光頭 (kept for saved data). hair_06.png, hair_07.png ... are detected automatically and use index 6, 7 ... */
var STYLEN=['髮型 1','髮型 2','髮型 3','髮型 4','髮型 5','光頭'];
var STYLE_ORDER=[0,1,2,3,4,5];
function pad2(n){return (n<10?'0':'')+n}
function probeSeq(url,from,out){return loadImg(url(from)).then(function(im){if(!im||from>60)return out;out.push({n:from,im:im});return probeSeq(url,from+1,out)})}
/* numbered extras (hair_06…, job06…): remember how many exist (per browser session), load those in parallel, then probe onward */
function probeRun(url,key,from){var k=0,out=[];try{k=+(localStorage.getItem(key)||sessionStorage.getItem(key))||0}catch(e){}
 var ns=[];for(var n=from;n<=Math.max(from,k+1);n++)ns.push(n);
 return Promise.all(ns.map(function(n){return loadImg(url(n))})).then(function(ims){var i=0;for(;i<ims.length&&ims[i];i++)out.push({n:ns[i],im:ims[i]});
  return i===ims.length?probeSeq(url,ns[ns.length-1]+1,out):out}).then(function(list){try{localStorage.setItem(key,String(list.length?list[list.length-1].n:from-1))}catch(e){}return list})}
function probeHairs(base,q,from){return probeRun(function(n){return base+'character/hair_'+pad2(n)+'.png'+q},'hairMax',from)}
/* job names / serials from data/job_info.csv (index 0 = job01) */
var JOBN=['戰士','魔法師','遊蕩者','牧師','鍊金士'],JOBSN=['job01','job02','job03','job04','job05'];
function loadJobs(base,q){return fetchTO(base+'data/job_info.csv'+q).then(function(r){return r.ok?r.text():''}).then(function(t){
  t.replace(/^\uFEFF/,'').split(/\r?\n/).slice(1).forEach(function(line){var c=line.split(','),m=/^job(\d+)$/.exec(c[0]||'');if(m&&c[1]){JOBN[+m[1]-1]=c[1].trim();JOBSN[+m[1]-1]=c[0]}})}).catch(function(){})}

function mk(w,h){var c=document.createElement('canvas');c.width=w;c.height=h;return c}
var LATE=0;function lateFix(){clearTimeout(LATE);LATE=setTimeout(function(){try{rebuildCaches()}catch(e){}},300)}/* 晚到的圖：重做染色、武器快取 */
function loadImg(src,tr,late){tr=tr==null?1:tr;return new Promise(function(res){var im=new Image(),dn=false,t=setTimeout(function(){if(dn)return;dn=true;if(tr>0){im.onload=im.onerror=null;loadImg(src+(src.indexOf('?')<0?'?':'&')+'r='+tr,tr-1,late).then(res)}else{im.onerror=null;im.onload=function(){if(late){late(im);lateFix()}};res(null)}},15000);/* 15 秒沒回應就重抓；最後一次還沒到就先讓頁面繼續，圖之後到了再補上（不會一直卡在讀取中，也不會從此缺圖） */im.onload=function(){if(dn)return;dn=true;clearTimeout(t);res(im)};im.onerror=function(){if(dn)return;dn=true;clearTimeout(t);res(null)};im.src=src})}/* 圖片 10 秒沒回應就重抓一次，再不行就當沒有（避免整頁卡在讀取中） */
function rgb2hsl(r,g,b){r/=255;g/=255;b/=255;var mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,h=0,s=0,dl=mx-mn;if(dl){s=l>.5?dl/(2-mx-mn):dl/(mx+mn);if(mx===r)h=((g-b)/dl+(g<b?6:0));else if(mx===g)h=(b-r)/dl+2;else h=(r-g)/dl+4;h*=60}return[h,s,l]}
function hue2rgb(p,q,t){if(t<0)t+=1;if(t>1)t-=1;if(t<1/6)return p+(q-p)*6*t;if(t<1/2)return q;if(t<2/3)return p+(q-p)*(2/3-t)*6;return p}
function hsl2rgb(h,s,l){h/=360;if(!s){var v=Math.round(l*255);return[v,v,v]}var q=l<.5?l*(1+s):l+s-l*s,p=2*l-q;return[Math.round(hue2rgb(p,q,h+1/3)*255),Math.round(hue2rgb(p,q,h)*255),Math.round(hue2rgb(p,q,h-1/3)*255)]}
function tintRGB(r,g,b,t){var a=rgb2hsl(r,g,b),h=(a[0]+t.h+720)%360,s=Math.min(1,Math.max(0,a[1]*t.s/100)),l=a[2];if(t.l>0)l=l+(1-l)*t.l/100;else if(t.l<0)l=l*(1+t.l/100);return hsl2rgb(h,s,Math.min(1,Math.max(0,l)))}
function makeHair(img,t){var c=mk(40,40),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0);var d=x.getImageData(0,0,40,40),p=d.data,B=tintRGB(123,63,52,t),out=new Uint8Array(1600),q=[],i;
 var al=new Uint8Array(1600);for(i=0;i<1600;i++)al[i]=p[i*4+3];
 for(i=0;i<1600;i++){if(al[i]>0&&al[i]<12)p[i*4+3]=0;else if(al[i]>0&&al[i]<40){var ix=i%40,iy=(i-ix)/40,solid=0;for(var dy=-1;dy<=1;dy++)for(var dx=-1;dx<=1;dx++){var nx=ix+dx,ny=iy+dy;if((dx||dy)&&nx>=0&&nx<40&&ny>=0&&ny<40&&al[ny*40+nx]>=40)solid++}if(!solid)p[i*4+3]=0}}
 var clean=mk(40,40);clean.getContext('2d').putImageData(d,0,0);
 function push(n){if(n>=0&&!out[n]&&p[n*4+3]===0){out[n]=1;q.push(n)}}
 for(i=0;i<40;i++){push(i);push(1560+i);push(i*40);push(i*40+39)}
 while(q.length){var n=q.pop(),cx=n%40,cy=(n-cx)/40;if(cx>0)push(n-1);if(cx<39)push(n+1);if(cy>0)push(n-40);if(cy<39)push(n+40)}
 for(i=0;i<1600;i++){if(!out[i]){p[i*4]=B[0];p[i*4+1]=B[1];p[i*4+2]=B[2];p[i*4+3]=255}else p[i*4+3]=0}
 x.putImageData(d,0,0);x.drawImage(clean,0,0);return c}

var A={skins:[],eyes:[],styles:[],outfits:[],backs:[],hairT:[]};
/* ---- extra looks by code (assets/character/<category>_<name>.png), listed in data/look_info.csv (code,name,locked,img) ----
   extras get slot numbers from 100 up; saved values are either a number (base looks) or the code string (extras) */
var EX={outfit:[],style:[],eyes:[],skin:[]},IDX={outfit:{},style:{},eyes:{},skin:{}},INFO={},GRANTS={},EXBASE=100;
function ix(cat,v){var d=cat==='eyes'?5:0;if(v==null)return d;if(typeof v==='string'){if(/^\d+$/.test(v))return +v;var k=IDX[cat][v];return k==null?d:k}return v}
function val(v,d){if(v==null)return d;if(typeof v==='string'&&!/^\d+$/.test(v))return v;return (+v)|0}
function fetchTO(url){return new Promise(function(res,rej){var ac=window.AbortController?new AbortController():null,t=setTimeout(function(){if(ac)ac.abort();rej(new Error('timeout'))},12000);fetch(url,ac?{signal:ac.signal}:undefined).then(function(r){clearTimeout(t);res(r)},function(e){clearTimeout(t);rej(e)})})}
function fetchText(url){return fetchTO(url).then(function(r){if(!r.ok)return '';return r.arrayBuffer()}).then(function(b){if(!b)return '';try{return new TextDecoder('utf-8',{fatal:true}).decode(b)}catch(e){try{return new TextDecoder('big5').decode(b)}catch(e2){return ''}}}).catch(function(){return ''})}
function csvRows(t){var out=[];t.replace(/^\uFEFF/,'').split(/\r?\n/).slice(1).forEach(function(l){if(!l.trim())return;var c=[],cur='',q=false;for(var i=0;i<l.length;i++){var ch=l[i];if(ch==='"'){q=!q}else if(ch===','&&!q){c.push(cur);cur=''}else cur+=ch}c.push(cur);out.push(c.map(function(x){return x.trim()}))});return out}
function loadLooks(base,q){return Promise.all([fetchText(base+'data/look_info.csv'+q),fetchText(base+'data/look_grants.csv'+q)]).then(function(r){
  var jobs=[];csvRows(r[1]).forEach(function(c){if(c[0]&&c[1]){var k=c[0].toLowerCase();(GRANTS[k]=GRANTS[k]||[]).push(c[1].toLowerCase())}});
  csvRows(r[0]).forEach(function(c){var code=(c[0]||'').toLowerCase();if(!code)return;INFO[code]={name:c[1]||'',locked:c[2]==='1'};
    var cat=null;if(/^outfit_/.test(code))cat='outfit';else if(/^hair_(?!\d+$)/.test(code))cat='style';else if(/^eyes_(?!\d+$)/.test(code))cat='eyes';else if(/^body_(?![abc]$)/.test(code))cat='skin';
    if(!cat)return;var idx=EXBASE+EX[cat].length;EX[cat].push({code:code,name:c[1]||code,locked:c[2]==='1',idx:idx});IDX[cat][code]=idx;
    var arr=cat==='outfit'?A.outfits:cat==='style'?A.styles:cat==='eyes'?A.eyes:A.skins;
    var f=(c[3]||'').trim()||code;/* img 欄：換圖時改用新檔名（例如 outfit_008_v2），避免手機快取一直顯示舊圖 */
    jobs.push(loadImg(base+'character/'+f+'.png'+q,1,function(im){arr[idx]=im}).then(function(im){if(im)arr[idx]=im}));
    if(cat==='outfit')jobs.push(loadImg(base+'character/'+f+'_b.png'+q,1,function(im){A.backs[idx]=im}).then(function(im){if(im||!A.backs[idx])A.backs[idx]=im||null}))});
  return Promise.all(jobs)})}
function applyNames(){Object.keys(INFO).forEach(function(code){var m,n=INFO[code].name;if(!n)return;
  if((m=/^hair_(\d+)$/.exec(code))){var k=+m[1];STYLEN[k<=5?k-1:k]=n}else if((m=/^body_([abc])$/.exec(code))){SKINN['abc'.indexOf(m[1])]=n}})}
/* outfit indexes in menu order: job01–05, then job06… as they are found */
var OUTFIT_ORDER=[0,1,2,3,4];
/* 職業衣服換圖：改用新檔名避免手機快取舊圖。[檔名, 有沒有背層 _b] */
var JOBIMG={11:['job11_v2',0],26:['job26_v2',0]};
function load(base,v){var q='?v='+(v||'1'),jobs=[],PF=(function(){try{return /[?&]perf=[12]/.test(location.search)||/^[12]$/.test(localStorage.getItem('perf')||'')}catch(e){return false}})()?(window.__perf=window.__perf||[]):null;if(PF)PF.push(['外觀開始載入',performance.now()]);
 ['body_a','body_b','body_c'].forEach(function(n,i){jobs.push(loadImg(base+'character/'+n+'_v7.png'+q,1,function(im){A.skins[i]=im}).then(function(im){if(im)A.skins[i]=im}))});
 for(var i=1;i<=8;i++)(function(i){jobs.push(loadImg(base+'character/eyes_'+i+'.png'+q,1,function(im){A.eyes[i-1]=im}).then(function(im){if(im)A.eyes[i-1]=im}))})(i);
 for(i=1;i<=5;i++)(function(i){jobs.push(loadImg(base+'character/hair_0'+i+'.png'+q,1,function(im){A.styles[i-1]=im}).then(function(im){if(im)A.styles[i-1]=im}));jobs.push(loadImg(base+'character/job0'+i+'.png'+q,1,function(im){A.outfits[i-1]=im}).then(function(im){if(im)A.outfits[i-1]=im}))})(i);
 var jobsP=loadJobs(base,q);jobs.push(jobsP);jobs.push(loadLooks(base,q));
 /* outfits job06+ are detected automatically; job06+ may have a back layer jobNN_b.png (drawn under the weapon). job01-05 have none, so they are not requested (avoids 404 noise); to give one a back layer, change the i<5 check */
 /* 2026-12 加速：先照上次記住的職業數（localStorage）立刻開始抓衣服和背層，不必等 job_info.csv；衣服、背層同一波抓，不再分三波 */
 var OC={},ol=function(n){var k=pad2(n),f=JOBIMG[n]||['job'+k,1];return OC[n]||(OC[n]=Promise.all([loadImg(base+'character/'+f[0]+'.png'+q,1,function(im){A.outfits[n-1]=im;if(OUTFIT_ORDER.indexOf(n-1)<0)OUTFIT_ORDER.push(n-1)}),f[1]?loadImg(base+'character/'+f[0]+'_b.png'+q,1,function(im){A.backs[n-1]=im}):Promise.resolve(null)]))},jn0=0;try{jn0=+localStorage.getItem('dollJobN')||0}catch(e){}for(var n0=6;n0<=jn0;n0++)ol(n0);
 var outfitsDone=jobsP.then(function(){try{localStorage.setItem('dollJobN',String(JOBN.length))}catch(e){}var ns=[];for(var n=6;n<=JOBN.length;n++)ns.push(n);return Promise.all(ns.map(function(n){return ol(n).then(function(r){return r[0]?{n:n,im:r[0],b:r[1]||null}:null})})).then(function(l){return l.filter(Boolean)})}).then(function(list){
   OUTFIT_ORDER.length=0;[0,1,2,3,4].forEach(function(i){OUTFIT_ORDER.push(i);A.backs[i]=null});list.forEach(function(o){A.outfits[o.n-1]=o.im;A.backs[o.n-1]=o.b;OUTFIT_ORDER.push(o.n-1)})});
 jobs.push(outfitsDone);
 jobs.push(probeHairs(base,q,6).then(function(list){STYLE_ORDER.length=0;[0,1,2,3,4].forEach(function(i){STYLE_ORDER.push(i)});
   list.forEach(function(h){A.styles[h.n]=h.im;STYLEN[h.n]='髮型 '+h.n;STYLE_ORDER.push(h.n)});STYLE_ORDER.push(5)}));
 return Promise.all(jobs).then(function(){if(PF)PF.push(['外觀圖載完',performance.now()]);applyNames();A.styles[5]=mk(40,40);A.styles.forEach(function(h,si){if(h)A.hairT[si]=HAIR.map(function(t){return si===5?h:makeHair(h,t)})});if(PF)PF.push(['外觀染色完成',performance.now()])})}

/* swatch color sampled from an image (most common opaque, non-outline color) */
function swatch(img){var c=mk(40,40),x=c.getContext('2d');x.drawImage(img,0,0);var d=x.getImageData(0,0,40,40).data,cnt={},best=null,bn=0;
 for(var i=0;i<1600;i++){if(d[i*4+3]<200)continue;var r=d[i*4],g=d[i*4+1],b=d[i*4+2];if(r+g+b<90||r+g+b>720)continue;var k=r+','+g+','+b;cnt[k]=(cnt[k]||0)+1;if(cnt[k]>bn){bn=cnt[k];best=k}}
 return best?'rgb('+best+')':'#888'}
function hairColor(i){var c=tintRGB(123,63,52,HAIR[i]);return 'rgb('+c.join(',')+')'}

/* weapon / shield pieces on the 48x48 grid */
var PC={},HC={};
function ringOf(img){var c=mk(40,40),x=c.getContext('2d');x.drawImage(img,0,0);var d=x.getImageData(0,0,40,40).data,Am=new Uint8Array(N*N),R=new Uint8Array(N*N),X,Y,dx,dy;
 for(Y=0;Y<40;Y++)for(X=0;X<40;X++)if(d[(Y*40+X)*4+3]>10)Am[(Y+PAD)*N+X+PAD]=1;
 for(Y=0;Y<N;Y++)for(X=0;X<N;X++){if(Am[Y*N+X])continue;for(dy=-1;dy<=1;dy++)for(dx=-1;dx<=1;dx++){var a=X+dx,b=Y+dy;if(a>=0&&a<N&&b>=0&&b<N&&Am[b*N+a])R[Y*N+X]=1}}
 return{A:Am,R:R,art:c}}
function pieces(img,key,cut,outline,split){var k=key+'|'+cut+'|'+outline+'|'+split;if(PC[k])return PC[k];
 var g=ringOf(img),under=mk(N,N),over=mk(N,N),ux=under.getContext('2d'),ox=over.getContext('2d'),ud=ux.createImageData(N,N),od=ox.createImageData(N,N);
 var src=mk(N,N),sx=src.getContext('2d');sx.drawImage(g.art,PAD,PAD);var sd=sx.getImageData(0,0,N,N).data,X,Y,i;
 for(Y=0;Y<N;Y++)for(X=0;X<N;X++){i=Y*N+X;var tgt=ud;
  if(split){var ax=X-PAD,ay=Y-PAD;if((ax+.5-WG[0])*WAX[0]+(ay+.5-WG[1])*WAX[1]>=cut)tgt=od}
  if(g.A[i]){tgt.data[i*4]=sd[i*4];tgt.data[i*4+1]=sd[i*4+1];tgt.data[i*4+2]=sd[i*4+2];tgt.data[i*4+3]=sd[i*4+3]}
  else if(outline&&g.R[i]){tgt.data[i*4]=10;tgt.data[i*4+1]=7;tgt.data[i*4+2]=5;tgt.data[i*4+3]=255}}
 ux.putImageData(ud,0,0);ox.putImageData(od,0,0);return(PC[k]={under:under,over:over,g:g})}
/* halo ring masks around weapon(+shield), outside the black outline.
   Rings are shaped from both pieces together; each ring pixel is then filed under the nearer piece
   so the weapon part can be clipped at the feet line while the shield part is not. Returns {w:[_,L1,L2,L3], s:[_,L1,L2,L3]} */
function haloMasks(key,wg,ox,oy,sg,w2g,ox2,oy2){if(HC[key])return HC[key];var M=new Uint8Array(N*N),X,Y;
 function add(g,dx,dy,v){for(Y=0;Y<N;Y++)for(X=0;X<N;X++){if(g.A[Y*N+X]||g.R[Y*N+X]){var a=X+dx,b=Y+dy;if(a>=0&&b>=0&&a<N&&b<N)M[b*N+a]|=v}}}
 if(wg)add(wg,ox,oy,1);if(w2g)add(w2g,ox2|0,oy2|0,1);/* weapon2（例如萊依娜的琴）也算武器，光環要圍著它 */if(sg)add(sg,0,0,2);
 function set(){var L=[null,mk(N,N),mk(N,N),mk(N,N)];return{L:L,x:L.map(function(c){return c&&c.getContext('2d')})}}
 var W=set(),S=set();
 for(Y=0;Y<N;Y++)for(X=0;X<N;X++){if(M[Y*N+X])continue;var d=9,dw=9,ds=9;for(var dy=-4;dy<=4;dy++)for(var dx=-4;dx<=4;dx++){var a=X+dx,b=Y+dy;if(a>=0&&b>=0&&a<N&&b<N&&M[b*N+a]){var dd=Math.hypot(dx,dy),m=M[b*N+a];if(dd<d)d=dd;if(m&1&&dd<dw)dw=dd;if(m&2&&dd<ds)ds=dd}}
  var lv=d<=1.5?1:d<=2.6?2:d<=3.7?3:0;if(!lv)continue;var ok=lv===1?true:lv===2?((X+Y)%2===0):((X%2===0)&&(Y%2===0));if(ok){var T=ds<=dw?S:W;T.x[lv].fillStyle='#fff';T.x[lv].fillRect(X,Y,1,1)}}
 return(HC[key]={w:W.L,s:S.L})}
var TC={};
/* 顯示卡重置（畫面閃白）後，瀏覽器會把畫布內容清空：預先染好的髮色、武器、光環、染色快取都要重畫，不然頭髮會整個不見 */
function rebuildCaches(){PC={};HC={};TC={};A.styles.forEach(function(h,si){if(h&&si!==5)A.hairT[si]=HAIR.map(function(t){return makeHair(h,t)})})}
if(typeof document!=='undefined')document.addEventListener('contextrestored',function(){setTimeout(rebuildCaches,0)},true);
function tinted(mask,key,col){var k=key+col;if(!TC[k]){var c=mk(N,N),x=c.getContext('2d');x.drawImage(mask,0,0);x.globalCompositeOperation='source-in';x.fillStyle=col;x.fillRect(0,0,N,N);TC[k]=c}return TC[k]}

/* draw one frame into a 48x48 offscreen canvas.
   s = {skin,style,hair,eyes,outfit, weapon:{img,key,cut,ox,oy}|null, shield:{img,key}|null, halo:[colors], breath, outline} */
var off=mk(N,N),octx=off.getContext('2d');
function squash(img,d){octx.drawImage(img,0,CUTROW,40,40-CUTROW,PAD,PAD+CUTROW,40,40-CUTROW);if(CUTROW-d>0)octx.drawImage(img,0,0,40,CUTROW-d,PAD,PAD+d,40,CUTROW-d)}
/* redEyes：眼珠發紅（瘋狂狀態）；照眼睛圖層原本的位置換色，所以會跟著呼吸動、被瀏海蓋住的地方也照樣蓋住。最上面一排是睫毛，不換 */
function blankEye(im){/* blankEyes：眼珠翻白（噩夢狀態） */if(im._blk)return im._blk;var c=mk(40,40),x=c.getContext('2d');x.drawImage(im,0,0);var o=x.getImageData(0,0,40,40),d=o.data,top=-1;for(var i=0;i<1600;i++){if(d[i*4+3]<10)continue;if(top<0)top=i/40|0;if((i/40|0)===top)continue;var w=(i/40|0)-top<3;d[i*4]=w?238:170;d[i*4+1]=w?240:174;d[i*4+2]=w?244:190}x.putImageData(o,0,0);return im._blk=c}
function eyeOf(s,im){return s.redEyes?redEye(im):s.blankEyes?blankEye(im):im}
function redEye(im){if(im._red)return im._red;var c=mk(40,40),x=c.getContext('2d');x.drawImage(im,0,0);var o=x.getImageData(0,0,40,40),d=o.data,top=-1;for(var i=0;i<1600;i++){if(d[i*4+3]<10)continue;if(top<0)top=i/40|0;if((i/40|0)===top)continue;var L=d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11,w=L>190;d[i*4]=255;d[i*4+1]=w?176:34;d[i*4+2]=w?160:28}x.putImageData(o,0,0);return im._red=c}
function frame(s,now){var sk=ix('skin',s.skin),sy2=ix('style',s.style),ey=ix('eyes',s.eyes),of=ix('outfit',s.outfit);var bare=s.bare&&!A.outfits[of];/* 衣服圖晚到：到了就穿上（bare 只在真的沒有這件衣服時才裸身） */if(!A.skins[sk])sk=0;if(!A.hairT[sy2])sy2=0;if(!A.eyes[ey])ey=0;if(!A.outfits[of])of=0;var d=s.breath===false?0:(function(){var u=now/PERIOD;u-=Math.floor(u);return Math.round(u<.5?2*u:2*(1-u))})(),closed=s.closed===true||!s.redEyes&&!s.blankEyes&&(now%4000)<130,ol=s.outline!==false;
 octx.clearRect(0,0,N,N);
 if(s.shadow!==false){octx.fillStyle='rgba(0,0,0,.38)';var sy=PAD;octx.fillRect(PAD+14,sy+34,7,1);octx.fillRect(PAD+12,sy+35,11,1);octx.fillRect(PAD+11,sy+36,13,1);octx.fillRect(PAD+10,sy+37,15,1);octx.fillRect(PAD+12,sy+38,11,1);} /* shadow:false = 離地時不畫腳下的影子（戰鬥裡跳起、浮空） */
 var w=s.weapon,pc=w&&w.img?pieces(w.img,w.key,w.cut,ol,true):null,w2=s.weapon2,pc2=w2&&w2.img?pieces(w2.img,w2.key,w2.cut,false,true):null/* weapon2：不描黑框的武器細節（弓弦、箭） */,sh=s.shield&&s.shield.img?pieces(s.shield.img,s.shield.key,0,ol,false):null;
 if(s.halo&&s.halo.length&&(pc||sh||pc2)){var hk=(w?w.key+'|'+w.cut+'|'+w.ox+'|'+w.oy:'')+'|'+(sh?s.shield.key:'')+(pc2?'|'+w2.key+'|'+w2.ox+'|'+w2.oy:''),hm=haloMasks(hk,pc&&pc.g,w?w.ox:0,w?w.oy:0,sh&&sh.g,pc2&&pc2.g,w2?w2.ox:0,w2?w2.oy:0);
  for(var L=3;L>=1;L--){var col=s.halo[L-1];if(!col)continue;var ph=Math.sin(now/1000*2*Math.PI/2.6+L*1.1);octx.globalAlpha=Math.max(.2,Math.min(.8,Math.round((.42+.22*ph)*5)/5));
   octx.drawImage(tinted(hm.s[L],hk+'|s'+L,col),0,d); /* shield halo: free */
   octx.save();octx.beginPath();octx.rect(0,0,N,PAD+34);octx.clip();octx.drawImage(tinted(hm.w[L],hk+'|w'+L,col),0,d);octx.restore()} /* weapon halo stops at the feet line */
  octx.globalAlpha=1}
 /* NPC：背部 → 武器下半 → 身體 → 外觀 → 武器上半 → 眼睛 → 頭髮 → 盾（瑟琳只有身體＋眼睛兩層）；武器照斜切線前後分開 */
 if(s.npc){var nv=s.npc;if(nv.back)squash(nv.back,d);if(pc)octx.drawImage(pc.under,w.ox,w.oy+d);if(pc2)octx.drawImage(pc2.under,w2.ox,w2.oy+d);if(nv.body)squash(nv.body,d);if(nv.outfit)squash(nv.outfit,d);if(pc)octx.drawImage(pc.over,w.ox,w.oy+d);if(pc2)octx.drawImage(pc2.over,w2.ox,w2.oy+d);if(!closed&&nv.eyes)octx.drawImage(eyeOf(s,nv.eyes),PAD,PAD+d);if(nv.hair)octx.drawImage(nv.hair,PAD,PAD+d);if(sh)octx.drawImage(sh.under,0,d);return off}
 if(A.backs[of]&&!bare)squash(A.backs[of],d);
 if(pc)octx.drawImage(pc.under,w.ox,w.oy+d);
 squash(A.skins[sk],d);if(!bare)squash(A.outfits[of],d);
 if(pc)octx.drawImage(pc.over,w.ox,w.oy+d);
 if(!closed)octx.drawImage(eyeOf(s,A.eyes[ey]),PAD,PAD+d);
 octx.drawImage(A.hairT[sy2][s.hair],PAD,PAD+d);
 if(sh)octx.drawImage(sh.under,0,d);
 return off}
function ghostA(now){var t=(now||0)/1000,a=.62+.2*Math.sin(t*1.7)+.08*Math.sin(t*4.3),c=t%5.3;if(c<.5)a-=.4*Math.sin(c/.5*Math.PI);return Math.max(.18,Math.min(.9,a))}/* ghost：亡魂慢慢明暗起伏，偶爾淡到快看不見 */
function draw(canvas,s,now){var f=frame(s,now),x=canvas.getContext('2d');x.clearRect(0,0,canvas.width,canvas.height);x.imageSmoothingEnabled=false;if(s&&s.ghost)x.globalAlpha=ghostA(now);x.drawImage(f,0,0,N,N,0,0,canvas.width,canvas.height);x.globalAlpha=1}

global.Doll={makeHair:makeHair,N:N,HAIR:HAIR,SKINN:SKINN,STYLEN:STYLEN,STYLE_ORDER:STYLE_ORDER,OUTFIT_ORDER:OUTFIT_ORDER,JOBN:JOBN,JOBSN:JOBSN,assets:A,EX:EX,INFO:INFO,GRANTS:GRANTS,ix:ix,val:val,load:load,draw:draw,swatch:swatch,hairColor:hairColor,loadImg:loadImg};
})(window);
