const fs=require('fs'),R='/home/claude/bigadventure/',E=require(R+'battle/engine.js');
let AS=require('/tmp/as/autoskill.js').AutoSkill;
global.window=undefined;const g={};new Function('window','document',fs.readFileSync(R+'common/npc.js','utf8')).call(g,g,{});
function csv(t){t=t.replace(/^\ufeff/,'');let rows=[],row=[],f='',q=false;for(let i=0;i<t.length;i++){const c=t[i];if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++}else q=false}else f+=c}else if(c==='"')q=true;else if(c===','){row.push(f);f=''}else if(c==='\n'){row.push(f.replace(/\r$/,''));rows.push(row);row=[];f=''}else f+=c}if(f||row.length){row.push(f);rows.push(row)}const h=rows.shift();return rows.filter(r=>r.some(x=>x.trim())).map(r=>Object.fromEntries(h.map((k,j)=>[k.trim(),(r[j]||'').trim()])))}
const T=n=>csv(fs.readFileSync(R+'assets/data/'+n+'.csv','utf8')),c={};['job_mastery','rune_level','rune_info','weapon_info','skill_info','skill_effect','status_info','job_attribute','job_level_up','pet_info','monster_info','stage_info'].forEach(n=>c[n]=T(n));
const D=E.prepare(c),J=T('job_info'),jn=Object.fromEntries(J.map(r=>{const v=Object.values(r);return[v[0],r]}));
module.exports={E,D,J,jn,T,AS,NPC:g.NPC,csv,fs,R};
