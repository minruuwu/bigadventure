/* NPC 同伴：讀 assets/data/npc_info.csv，提供
   - NPC.load(base, v)            讀資料表與圖（base = 指到 assets/ 的路徑）
   - NPC.get(id) / NPC.list()     NPC 資料
   - NPC.on(me, id)               這位玩家是否已解鎖這位 NPC（劇情加入過）
   - NPC.player(id, me)           給戰鬥引擎用的「假玩家資料」：等級 = 主角人物等級、每級屬性自動分配、
                                  武器等級 = 人物等級（上限 w_max_lv）、固定減傷與抗性、技能依人物等級學會
   - NPC.look(id, withWeapon)     給 Doll.draw 用的外觀（背部、身體、外觀、眼睛、頭髮圖層，可帶武器、盾）
   - NPC.groups(id)               技能組（黑魔法、白魔法、禁咒…）：[{n, ids:[skill_id…]}]
   - NPC.cfg(me, id)              這位玩家替 NPC 設定的技能與符文（players/{uid}.npcs.<id>）
   NPC 的資料存在玩家自己的文件：npcs.<id> = {on, skills:{combat,reaction,passive}, ench:[…]}；入隊名單 npcParty = [id…] */
(function(g){
'use strict';
var ROWS=[],BY={},IMG={},ready=null;
function parseCSV(t){t=String(t||'').replace(/^﻿/,'');var rows=[],row=[],f='',q=false;
  for(var i=0;i<t.length;i++){var c=t[i];if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
    else if(c==='"')q=true;else if(c===','){row.push(f);f=''}else if(c==='\n'||c==='\r'){if(c==='\r'&&t[i+1]==='\n')i++;row.push(f);rows.push(row);row=[];f=''}else f+=c}
  if(f!==''||row.length){row.push(f);rows.push(row)}
  var h=rows.shift()||[];return rows.filter(function(r){return r.some(function(x){return String(x).trim()!==''})}).map(function(r){var o={};h.forEach(function(k,j){o[k.trim()]=(r[j]==null?'':String(r[j])).trim()});return o})}
function num(x){var v=parseFloat(String(x==null?'':x).replace('%',''));return isNaN(v)?0:v}
function pn(x){var s=String(x==null?'':x);return /%/.test(s)?num(s)/100:num(s)}
function loadImg(src,tr){tr=tr==null?1:tr;return new Promise(function(res){var im=new Image(),dn=false,t=setTimeout(function(){if(dn)return;dn=true;im.onload=im.onerror=null;if(tr>0)loadImg(src+(src.indexOf('?')<0?'?':'&')+'r='+tr,tr-1).then(res);else res(null)},10000);im.onload=function(){if(dn)return;dn=true;clearTimeout(t);res(im)};im.onerror=function(){if(dn)return;dn=true;clearTimeout(t);res(null)};im.src=src})}/* 圖片 10 秒沒回應就重抓一次，再不行就當沒有（避免整頁卡在讀取中） */
function build(r){
  var skills=String(r.skills||'').split(';').map(function(s){var q=s.trim().split('@');return q[0]?{id:q[0].trim(),lv:parseInt(q[1],10)||1,g:(q[2]||'').trim()}:null}).filter(Boolean);
  var fixed={};String(r.fixed_stats||'').split(';').forEach(function(s){var q=s.split(':');if(q[0]&&q[1]!=null)fixed[q[0].trim()]=pn(q[1].trim())});
  var w=[];for(var i=1;i<=6;i++){if(r['w_stat_'+i])w.push({stat:r['w_stat_'+i],per:r['w_per_level_'+i]})}
  return{id:r.npc_id,name:r.npc_name,job:r.job_name||'',frame:r.frame||'',body:r.body,eyes:r.eyes,back:r.back||'',outfit:r.outfit||'',hair:r.hair||'',simg:r.shield_img||'',wname:r.weapon_name||'',wdesc:r.weapon_desc||'',weapon:r.weapon||'',wimg2:r.weapon_img2||'',wox:parseFloat(r.w_ox)||0,woy:parseFloat(r.w_oy)||0,wcut:r.w_cut===''||r.w_cut==null?1:parseFloat(r.w_cut),wimg:r.weapon_img||'',battle:r.battle==='1',pmMag:r.pm_magic==='1',wlabel:r.weapon_label||'',
    lv:{str:num(r.lv_str),int:num(r.lv_int),agi:num(r.lv_agi),vit:num(r.lv_vit),luk:num(r.lv_luk)},w:w,wmax:parseInt(r.w_max_lv,10)||100,fixed:fixed,skills:skills,
    mst:String(r.mastery||'').split(';').map(function(x){var q=x.trim().split('@');return q[0]?{id:q[0].trim(),lv:parseInt(q[1],10)||1}:null}).filter(Boolean),/* NPC 專屬精通：mastery 欄 = 精通代號@人物等級（內容在 job_mastery.csv） */
    def:String(r.default_combat||'').split(';').map(function(s){return s.trim()}).filter(Boolean),desc:r.npc_desc||'',nameAt:String(r.name_at||'').trim(),fx:String(r.fx||'').trim()/* fx：ghost＝亡魂若隱若現 */,big:String(r.big||'').trim(),grp:String(r.group||'').trim()/* group：demon＝人物圖鑑的「深淵魔神」分類 */,alt:String(r.alt||'').trim()/* alt：人物圖鑑可切換的另一個樣子「圖@看完哪段劇情才出現」 */,jobAlt:String(r.job_alt||'').trim()/* job_alt：「新稱號@劇情」看完那段後名字下方改顯示 *//* big：圖鑑大圖用的原尺寸圖「身體|眼睛」（超過 40×40 的角色，例如梅菲斯托） */,appear:String(r.appear||'').split(';').map(function(x){return x.trim()}).filter(Boolean)/* 第一次出場的劇情（事典「人物」看過才顯示） */}}
function load(base,v){if(ready)return ready;var q=v?'?v='+v:'';
  ready=new Promise(function(res,rej){var ac=window.AbortController?new AbortController():null,t=setTimeout(function(){if(ac)ac.abort();rej(new Error('timeout'))},12000);fetch(base+'data/npc_info.csv'+q,ac?{signal:ac.signal}:undefined).then(function(r){clearTimeout(t);res(r)},function(e){clearTimeout(t);rej(e)})}).then(function(x){return x.ok?x.text():''}).catch(function(){return ''}).then(function(t){
    ROWS=parseCSV(t).filter(function(r){return r.npc_id}).map(build);BY={};ROWS.forEach(function(n){BY[n.id]=n});
    return Promise.all(ROWS.map(function(n){return Promise.all([n.body,n.eyes,n.wimg,n.back,n.outfit,n.hair,n.simg,n.wimg2].map(function(f){return f?loadImg(base+'npc/'+f+q):null})).then(function(a){IMG[n.id]={body:a[0],eyes:a[1],weapon:a[2],back:a[3],outfit:a[4],hair:a[5],shield:a[6],weapon2:a[7]}})}))}).then(function(){return ROWS});
  return ready}
function get(id){return BY[id]||null}
function list(){return ROWS.slice()}
var NALIAS={npc01:{skill530:'skill664',skill517:'skill665'}};/* 同伴專屬改名的技能：舊存檔裡的技能代號換成新的（瑟琳：律令：恩澤→生命之鍊、精靈真儀→四象天啟） */
function cfg(me,id){var c=((me&&me.npcs)||{})[id];if(!c||typeof c!=='object')return{};var al=NALIAS[id];if(al&&c.skills&&typeof c.skills==='object'){var sk=Object.assign({},c.skills),m=function(x){return al[x]||x};['combat','passive'].forEach(function(k){if(Array.isArray(sk[k]))sk[k]=sk[k].map(m)});if(typeof sk.reaction==='string')sk.reaction=m(sk.reaction);c=Object.assign({},c,{skills:sk})}return c}
function on(me,id){return !!cfg(me,id).on}
/* 劇情中暫時離隊（營地照樣出現，但不能放進戰鬥隊伍）：瑟琳看完第六章之八起離隊，看完 AWAY_BACK 那段劇情後回來 */
var AWAY={npc01:{from:'ch6_8',back:'ch8_serin'}};function away(me,id){var w=AWAY[id],st=(me&&me.story)||{};return !!(w&&st[w.from]&&!st[w.back])}
function heroLv(me){return Math.max(1,(me&&me.lv)|0||1)}
/* 技能依人物等級學會：{skill_id: 需要等級} */
function learnMap(n){var o={};n.skills.forEach(function(s){o[s.id]=s.lv});return o}
function groups(id){var n=get(id);if(!n)return[];var o=[],idx={};n.skills.forEach(function(s){if(s.g==='被動'||s.g==='反應')return;if(!(s.g in idx)){idx[s.g]=o.length;o.push({n:s.g,ids:[]})}o[idx[s.g]].ids.push(s.id)});return o}
function kindOf(id,sid){var n=get(id),s=n&&n.skills.filter(function(x){return x.id===sid})[0];return s?s.g:''}
/* 武器：w_stat / w_per_level 照 weapon_info 的 auto_stat 格式，讓引擎直接拿來算 */
function wrow(n){var r={};n.w.forEach(function(x,i){r['auto_stat_'+(i+1)]=x.stat;r['auto_per_level_'+(i+1)]=x.per});return r}
var WKEY={'劍':'weapon01','斧':'weapon02','匕':'weapon03','弓':'weapon04','槍':'weapon05','錘':'weapon06','杖':'weapon07','書':'weapon08'};
function player(id,me){var n=get(id);if(!n)return null;var lv=heroLv(me),c=cfg(me,id),al={};
  Object.keys(n.lv).forEach(function(k){al[k]=Math.round(n.lv[k]*(lv-1))});
  var lm=learnMap(n),sk=c.skills&&typeof c.skills==='object'?c.skills:{},wk=WKEY[n.weapon]||'',ws={};
  var combat=(Array.isArray(sk.combat)&&sk.combat.length?sk.combat:n.def).slice(0,6),cond=Array.isArray(sk.combat)&&sk.combat.length&&Array.isArray(sk.cond)?sk.cond.slice(0,6):[];
  if(wk)ws[wk]={lv:Math.min(n.wmax,lv),ench:Array.isArray(c.ench)?c.ench.slice(0,3):[]};
  return{uid:'npc:'+id,npc:id,name:n.name,jobSn:id,job:0,lv:lv,alloc:al,jobLv:{},weapon:n.weapon,weapons:ws,rs:(me&&me.rs)||{},runeV:(me&&me.runeV)|0,pets:{},
    skills:{combat:combat,cond:cond,reaction:sk.reaction||'',passive:Array.isArray(sk.passive)?sk.passive.slice(0,4):[]},
    npcLearn:lm,wrow:wrow(n),npcFix:n.fixed,pmMag:n.pmMag,wlabel:n.wlabel,npcMst:n.mst.filter(function(m){return lv>=m.lv})}}
function look(id,withW){var n=get(id),im=IMG[id]||{};if(!n||!im.body)return null;
  var s={npc:{body:im.body,eyes:im.eyes,back:im.back,outfit:im.outfit,hair:im.hair},breath:true};if(n.fx==='ghost'){s.ghost=true;s.shadow=false}
  if(withW!==false&&im.weapon)s.weapon={img:im.weapon,key:'npc:'+id,cut:n.wcut,ox:n.wox,oy:n.woy};/* w_ox／w_oy：武器位移；w_cut：前後切線（預設 1） */
  if(withW!==false&&im.weapon2)s.weapon2={img:im.weapon2,key:'npc2:'+id,cut:n.wcut,ox:n.wox,oy:n.woy};
  if(withW!==false&&im.shield)s.shield={img:im.shield,key:'npcs:'+id};/* 盾只是外觀，跟玩家的槍盾一樣疊在最上層 */
  return s}
function img(id){return IMG[id]||{}}
/* 武器小圖示：用同伴自己的武器圖（琴這種放在 weapon2 的也算），裁掉空白、描黑框、置中成正方形，跟一般武器圖示顯示一樣大 */
var WIC={};function wicon(id){if(WIC[id]!=null)return WIC[id];var n=get(id),im=IMG[id]||{},src=(n&&n.wimg&&!/blank/.test(n.wimg)&&im.weapon)?im.weapon:(im.weapon2||im.weapon);if(!src)return '';
  try{var c=document.createElement('canvas'),w=src.width,h=src.height;c.width=w;c.height=h;var x=c.getContext('2d');x.drawImage(src,0,0);var d=x.getImageData(0,0,w,h).data,x0=w,y0=h,x1=-1,y1=-1;
  for(var j=0;j<h;j++)for(var i=0;i<w;i++)if(d[(j*w+i)*4+3]>20){if(i<x0)x0=i;if(i>x1)x1=i;if(j<y0)y0=j;if(j>y1)y1=j}if(x1<0)return(WIC[id]='');
  var bw=x1-x0+1,bh=y1-y0+1,S=Math.max(bw,bh)+2,o=document.createElement('canvas');o.width=o.height=S;var ox=o.getContext('2d'),dx=Math.floor((S-bw)/2),dy=Math.floor((S-bh)/2);
  var m=document.createElement('canvas');m.width=m.height=S;var mx=m.getContext('2d');mx.drawImage(c,x0,y0,bw,bh,dx,dy,bw,bh);mx.globalCompositeOperation='source-in';mx.fillStyle='#120a05';mx.fillRect(0,0,S,S);
  [[-1,0],[1,0],[0,-1],[0,1]].forEach(function(q){ox.drawImage(m,q[0],q[1])});ox.drawImage(c,x0,y0,bw,bh,dx,dy,bw,bh);
  var k=Math.max(1,Math.ceil(48/S)),u=document.createElement('canvas');u.width=u.height=S*k;var ux=u.getContext('2d');ux.imageSmoothingEnabled=false;ux.drawImage(o,0,0,S*k,S*k);return(WIC[id]=u.toDataURL())}catch(e){return(WIC[id]='')}}
/* 職業圖示：assets/icons/jobs/framed/<npc_id>.png（各 NPC 自己的框色） */
function icon(base,id,v){return base+'icons/jobs/framed/'+id+'.png'+(v?'?v='+v:'')}
g.NPC={load:load,get:get,list:list,cfg:cfg,on:on,away:away,player:player,look:look,groups:groups,kindOf:kindOf,learnMap:learnMap,img:img,icon:icon,wicon:wicon,heroLv:heroLv,parseCSV:parseCSV};
})(window);
