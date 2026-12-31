/* 正式版跟模擬用草稿結果要一致 */
const T=require('./run.js'),A=require('/home/claude/bigadventure/common/autoskill.js');A.init(T.S.T('skill_info'),T.S.T('skill_effect'),T.S.T('status_info'));
(async()=>{await T.NPC.load('x/');let n=0,bad=0;const P=[];for(let i=1;i<=35;i++)P.push(T.player('job'+('0'+i).slice(-2),110),T.player('job'+('0'+i).slice(-2),40));for(const lv of [1,20,60,110])['npc01','npc03','npc04','npc05','npc06','npc07'].forEach(x=>P.push(T.NPC.player(x,{lv})));
for(const p of P)for(const m of ['bal','solo','aoe','heal']){const u=T.E.player(p,T.D,{allies:0}),a=T.build(m,p),b=A.build(m,T.know(p).map(k=>k.id),{patk:u.b.patk,matk:u.b.matk});n++;const dup=b.combat.filter(x=>x!=='atk');if(new Set(dup).size!==dup.length)console.log('重複',p.name);if(JSON.stringify([a.combat.map(x=>x||'atk'),a.cond])!==JSON.stringify([b.combat,b.cond])){bad++;if(bad<4)console.log(p.name,m,T.names(a),'\n   ',T.names({combat:b.combat.map(x=>x==='atk'?'':x),cond:b.cond}))}}
console.log(n,'組，不一致',bad)})();
