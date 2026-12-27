/* 背景音樂：assets/audio/bgm_<name>.m4a（AAC 64kbps；換音樂檔要把 AV 加 1）
   - 預設關閉；記事頁的「音樂」開關、音量存在這台瀏覽器（localStorage：music.on、music.vol）
   - Music.play(name, ms)：換曲（交叉淡入淡出），循環播放
   - Music.page(name)：一般頁面用（營地、冒險、角色、鍛造、記事）：換頁時記住播到第幾秒，下一頁從同一秒接著播
   - Music.fade(ms)：淡出後停止；Music.stop()：馬上停止
   - 手機瀏覽器要玩家點過畫面才能出聲：被擋時會等下一次點擊再播 */
(function(g){
'use strict';
var BASE='../assets/',TR={},cur=null,curName='',fades=new Map(),pageName='',waitTap=false;
function ls(k,d){try{var v=localStorage.getItem(k);return v==null?d:v}catch(e){return d}}
function lsSet(k,v){try{localStorage.setItem(k,v)}catch(e){}}
function isOn(){return ls('music.on','0')==='1'}
function vol(){var v=parseFloat(ls('music.vol','0.7'));return isNaN(v)?0.7:Math.max(0,Math.min(1,v))}
/* 有前奏的曲子：第一次從頭播，播到 end 秒就跳回 start 秒循環（跳過前奏和結尾的淡出） */
var LOOPS={final:[21.94,138.9]};
/* 2026-12：整首抓完存進手機（Cache Storage：ba-audio），之後換頁直接從手機播，不用再等網路 */
var AV='2';
function loadSrc(a,url){a.__ready=(window.caches?caches.open('ba-audio').then(function(c){return c.match(url).then(function(r){if(r)return r.blob();return fetch(url).then(function(r2){if(!r2.ok)throw 0;c.put(url,r2.clone()).then(function(){c.keys().then(function(ks){ks.forEach(function(k){var u=new URL(k.url);if(k.url!==url&&url.indexOf(u.pathname)>=0)c.delete(k)})})}).catch(function(){});return r2.blob()})})}).then(function(b){a.src=URL.createObjectURL(b)}):Promise.reject()).catch(function(){a.src=url})}
function track(n){if(!TR[n]){var a=new Audio(),L=LOOPS[n];a.loop=!L;a.preload='auto';TR[n]=a;loadSrc(a,new URL(BASE+'audio/bgm_'+n+'.m4a?v='+AV,location.href).href);
  if(L){a.addEventListener('ended',function(){a.currentTime=L[0];if(cur===a&&isOn())tryPlay(a)});setInterval(function(){if(!a.paused&&a.currentTime>=L[1])a.currentTime=L[0]},40)}}return TR[n]}
function anim(ms,fn){return new Promise(function(res){var t0=performance.now();(function f(t){var u=Math.min(1,(t-t0)/Math.max(1,ms));fn(u);if(u<1)requestAnimationFrame(f);else res()})(t0)})}
function fadeVol(a,to,ms,then){var tok={};fades.set(a,tok);var v0=a.volume;anim(ms,function(u){if(fades.get(a)===tok)a.volume=Math.max(0,Math.min(1,v0+(to-v0)*u))}).then(function(){if(fades.get(a)===tok&&then)then()})}
function tryPlay(a){if(!a.src){if(a.__ready)a.__ready.then(function(){var f=a.__from;if(f)a.addEventListener('loadedmetadata',function(){try{a.currentTime=f}catch(e){}},{once:true});if(cur===a&&isOn())tryPlay(a)});return}var p=a.play();if(p&&p.catch)p.catch(function(){if(waitTap)return;waitTap=true;var EV=['pointerup','touchend','click','keydown'],go=function(){waitTap=false;EV.forEach(function(k){document.removeEventListener(k,go,true)});if(cur===a&&isOn())tryPlay(a)};EV.forEach(function(k){document.addEventListener(k,go,true)})/* iPhone 的 Safari 只認放開手指（touchend／click）才算點擊，pointerdown 解不開聲音；這次還是失敗就等下一次點 */})}
function play(name,ms,from){ms=ms==null?800:ms;var n=track(name);
  if(cur&&cur!==n){var o=cur;fadeVol(o,0,ms,function(){o.pause()})}
  if(cur===n&&!n.paused){fadeVol(n,vol(),ms);return}
  cur=n;curName=name;if(!isOn())return;
  n.__from=from||0;try{n.currentTime=from||0}catch(e){}n.volume=0;tryPlay(n);fadeVol(n,vol(),ms)}
var AMB=null;/* 環境音：另一條循環音軌，跟背景音樂同時播 */
function amb(name,ms){ambFade(300);if(!isOn())return;var a=new Audio();a.loop=true;a.preload='auto';a.src=new URL(BASE+'audio/'+name+'.m4a?v='+AV,location.href).href;a.volume=0;AMB=a;var p=a.play();if(p&&p.catch)p.catch(function(){});fadeVol(a,vol(),ms==null?1200:ms)}
function sfx(name){if(!isOn())return;try{var a=new Audio(new URL(BASE+'audio/'+name+'.m4a?v='+AV,location.href).href);a.volume=vol();var p=a.play();if(p&&p.catch)p.catch(function(){})}catch(e){}}/* 單次音效（劇情用） */
function ambFade(ms){if(!AMB)return;var o=AMB;AMB=null;fadeVol(o,0,ms==null?1200:ms,function(){o.pause()})}
function fade(ms){if(!cur)return;var o=cur;cur=null;curName='';fadeVol(o,0,ms==null?1500:ms,function(){o.pause()})}
function stop(){if(AMB){AMB.pause();AMB=null}Object.keys(TR).forEach(function(k){fades.delete(TR[k]);TR[k].pause()});cur=null;curName=''}
/* 一般頁面：同一首換頁時接著播 */
function posKey(n){return 'music.pos.'+n}
function savePos(){if(!pageName||!cur||curName!==pageName)return;try{sessionStorage.setItem(posKey(pageName),JSON.stringify({t:cur.currentTime,at:Date.now()}))}catch(e){}}
function page(name){pageName=name;var from=0;try{var o=JSON.parse(sessionStorage.getItem(posKey(name))||'null');if(o&&o.t>=0){var d=track(name).duration;from=o.t+(Date.now()-o.at)/1000;if(d>0)from=from%d}}catch(e){}play(name,600,from)}
/* 劇情、戰鬥播別首曲子之後，回到頁面音樂 */
function back(ms){if(pageName)play(pageName,ms==null?1200:ms)}
function setOn(v){lsSet('music.on',v?'1':'0');if(!v){if(AMB){AMB.pause();AMB=null}Object.keys(TR).forEach(function(k){TR[k].pause()})}else if(cur){cur.volume=vol();tryPlay(cur)}else if(pageName)page(pageName)}
function setVol(v){lsSet('music.vol',String(v));if(cur&&!fades.has(cur))cur.volume=vol();else if(cur)cur.volume=vol()}
function init(base){if(base)BASE=base}
g.addEventListener('pagehide',savePos);
document.addEventListener('visibilitychange',function(){if(AMB){if(document.hidden)AMB.pause();else if(isOn())AMB.play().catch(function(){})}if(!cur)return;if(document.hidden){savePos();cur.pause()}else if(isOn())tryPlay(cur)});
setInterval(savePos,2000);
/* 曲目清單（記事頁設定裡的「聽歌」用）：[檔名, 曲名, 用在哪] */
var TRACKS=[['town','遺棄之鎮','配樂'],['battle','戰鼓響起','魔物森林'],['battle_mine','石牢的咆嘯','魔晶礦洞'],['battle_desert','舞砂','塵嵐古漠'],['battle_tomb','地底的彌撒','幽暗墓穴'],['battle_snow','霜巨人的行軍','凜冬雪山'],['battle_holy','聖所輓歌','聖教城領'],['battle_fire','硫磺焦土','熔岩火原'],['battle_demon','絕望御座','深淵魔殿'],['boss','最後的脈動','首領關卡'],['final','終焉迴響','最終決戰'],['rift','古龍奧秘','龍之秘境'],['victory','勝利榮光','配樂'],['realm','夢之徑','幻境'],['prologue','滾雷','配樂'],['village','霧灰之晨','配樂'],['raid','脅迫之影','配樂'],['sad','墜入虛無','配樂'],['sorrow','最後的守望','配樂'],['abyss','來自深淵','配樂'],['holyfade','褪色的聖光','配樂'],['pope','偽神的獰笑','配樂']];
g.Music={sfx:sfx,amb:amb,ambFade:ambFade,TRACKS:TRACKS,init:init,play:play,fade:fade,stop:stop,page:page,back:back,isOn:isOn,setOn:setOn,vol:vol,setVol:setVol,current:function(){return curName}};
})(window);
