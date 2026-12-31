const T=require('./run.js');(async()=>{await T.NPC.load('x/');
const N=(id,lv)=>{const p=T.NPC.player(id,{lv});const ps=T.NPC.get(id).skills.filter(s=>s.g==='被動'&&s.lv<=lv).slice(-4).map(s=>s.id);p.skills.passive=ps;return p};
const teams=[['奧術騎士＋瑟琳＋蓋爾＋薇絲菈',l=>[T.player('job11',l),N('npc01',l),N('npc03',l),N('npc04',l)],[0,1,2,3]],['劍聖＋萊依娜＋凱厄斯＋杜林加爾',l=>[T.player('job27',l),N('npc05',l),N('npc06',l),N('npc07',l)],[0,1,2,3]],['祭司長＋先鋒＋魔導師＋蓋爾',l=>[T.player('job09',l),T.player('job06',l),T.player('job07',l),N('npc03',l)],[0,1,2,3]]];
const heal={'瑟琳':1,'萊依娜':1,'祭司長':1};
const cfg=(ps,k)=>ps.map(p=>{if(k==='learn')return T.withS(p,T.byLearn(p));if(k==='first')return T.withS(p,T.first(p));if(k==='mix')return T.withS(p,T.build(heal[p.name]?'heal':'bal',p));return T.withS(p,T.build(k,p))});
for(const [nm,mk] of teams){console.log('\n'+nm);for(const [ar,st,lvs] of [['area04',10,[60,68,76,84]],['area04',20,[70,78,86,94]],['area05',18,[70,78,86,94]],['area05',20,[80,90,100,110]]]){
 for(const l of lvs){const out={};for(const k of ['first','learn','bal','solo','aoe','heal','mix'])out[k]=T.battle(cfg(mk(l),k),ar,st,40);if(out.bal.win<.1&&out.learn.win<.1&&out.mix.win<.1)continue;if(out.first.win>.97&&out.learn.win>.97)continue;
  console.log(ar,st,'Lv'+l,Object.keys(out).map(k=>k+' '+Math.round(out[k].win*100)+'%/'+out[k].rounds.toFixed(0)+'回').join('  '))}}}
})().catch(e=>console.log(e.stack));
