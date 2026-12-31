global.Image=function(){const s=this;Object.defineProperty(s,'src',{set(){setTimeout(()=>s.onerror&&s.onerror(),0)}})};
const S=require('./sim.js'),{E,D,J,jn,NPC,AS,fs,R}=S;global.fetch=async()=>({ok:true,text:async()=>fs.readFileSync(R+'assets/data/npc_info.csv','utf8')});
const AS2=AS;
const W=Object.fromEntries(S.T('weapon_info').map(r=>[r.u_sn,r.weapon_name]));
function player(js,lv,w){const j=jn[js],jl={};let pre=[];const add=(sn,l)=>{if(!sn)return;jl[sn]=Math.max(jl[sn]||0,l);const q=jn[sn];if(q.required_job_1)add(q.required_job_1,+q.required_job_1_level||30);if(q.required_job_2)add(q.required_job_2,+q.required_job_2_level||20);if(sn!==js)pre.push(sn)};add(js,50);
  let p=0,m=0;Object.values(D.SK).forEach(k=>{if(k.j===js&&k.ty==='damage')k.parts.forEach(x=>{if(x.d==='p')p+=x.r;else m+=x.r})});
  const pt=(lv-1)*5,al=p>m*1.5?{str:pt}:m>p*1.5?{int:pt}:{str:pt/2|0,int:pt/2|0};const wn=w||j.default_weapon;
  return{uid:'u',name:j.job_name,job:+js.slice(3)-1,lv,alloc:al,jobLv:jl,weapon:W[wn],weapons:{[wn]:{lv:Math.min(100,lv)}},skills:{combat:[],cond:[],passive:Object.values(D.SK).filter(k=>k.kind==='passive'&&(k.j===js||pre.includes(k.j))&&jl[k.j]>=k.lv).sort((a,b)=>(b.j===js)-(a.j===js)||b.lv-a.lv).slice(0,4).map(k=>k.id),reaction:'',extra:pre.slice(0,2)}}}
function know(p){const js=[('job'+('0'+(p.job+1)).slice(-2))].concat(p.skills.extra||[]);return Object.values(D.SK).filter(k=>k.id!=='atk'&&k.kind==='combat'&&(p.npcLearn?p.npcLearn[k.id]!=null&&p.lv>=p.npcLearn[k.id]:js.includes(k.j)&&(p.jobLv[k.j]|0)>=k.lv))}
function status(k){const o=[];(D.EFF[k.id]||[]).forEach(e=>{if(e.effect_kind!=='status'||/enemy/.test(e.target))return;const s=D.STS[e.status_name];if(s&&s.pol!=='debuff')s.rows.forEach(r=>{if(r.v>0)o.push(r.k)})});return o}
function build(mode,p,opt){const u=E.player(p,D,{allies:0});return AS2.build(mode,know(p),Object.assign({patk:u.b.patk,matk:u.b.matk,status,summon:k=>(D.EFF[k.id]||[]).some(e=>/summon/.test(e.effect_kind+' '+e.effect))},opt||{}))}
const withS=(p,s)=>Object.assign({},p,{skills:Object.assign({},p.skills,{combat:s.combat.map(x=>x||'atk'),cond:s.cond})});
function dummy(p,n,boss,turns,N){let tot=0;for(let q=0;q<N;q++){const P=[E.player(p,D,{allies:0})],M=[];for(let i=0;i<n;i++){const m=E.monster(D.mon.mon05,1,D);m.special=[];m.cycle=['atk'];m.hp=m.b.mhp=1e9;m.boss=boss;m.guard=0;m.b.patk=m.b.matk=0;M.push(m)}P[0].hp=P[0].b.mhp;const X=E.session(P,M,D,{sp:true});for(let r=0;r<turns;r++)for(const u of X.round()){if(X.start(u))X.finish(u)}tot+=M.reduce((a,m)=>a+1e9-m.hp,0)}return tot/N/turns}
function byLearn(p){const L=know(p).sort((a,b)=>a.lv-b.lv).slice(0,6);return{combat:[0,1,2,3,4,5].map(i=>L[i]?L[i].id:''),cond:['','','','','','']}}
function first(p){const js='job'+('0'+(p.job+1)).slice(-2),L=know(p).filter(k=>p.npcLearn||k.j===js).sort((a,b)=>a.lv-b.lv);return{combat:[L[0]?L[0].id:'','','','','',''],cond:['','','','','','']}}
function battle(ps,area,st,N){let w=0,r=0,al=0;for(let q=0;q<N;q++){const P=ps.map(p=>E.player(p,D,{allies:ps.length-1})),M=E.stageMonsters(D,area,st,P.length),x=E.run(P,M,D,{sp:true});if(x.res==='win')w++;r+=x.rounds;al+=P.filter(u=>!u.dead).length}return{win:w/N,rounds:r/N,alive:al/N}}
const names=s=>s.combat.map((id,i)=>id?D.SK[id].n+(s.cond[i]?'['+({none:'隨時',foe3:'3隻+',dead:'倒下',hp70x2:'2人<70',hp70:'<70',hp50:'<50',debuff:'負面',nobuff:'增益',foe2:'2隻+'}[s.cond[i]])+']':''):'—').join('、');
module.exports={S,player,know,build,withS,dummy,byLearn,first,battle,names,NPC,AS:AS2,D,E,jn,setAS(x){}};
