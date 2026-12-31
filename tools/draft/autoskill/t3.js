const T=require('./run.js');(async()=>{await T.NPC.load('x/');
const js=[];for(let i=1;i<=35;i++)js.push('job'+('0'+i).slice(-2));
const P=js.map(j=>T.player(j,+j.slice(3)<=5?30:+j.slice(3)<=20?60:110)).concat(['npc01','npc03','npc04','npc05','npc06','npc07'].map(n=>T.NPC.player(n,{lv:110})));
const G={s1:[],b1:[],a4:[],b4:[]};
for(const p of P){const b=T.withS(p,T.byLearn(p)),b1=T.dummy(b,1,1,16,60),b4=T.dummy(b,4,0,16,60),f=(m,n,k)=>T.dummy(T.withS(p,T.build(m,p)),n,n===1?1:0,16,60)/k;const r=[f('solo',1,b1),f('bal',1,b1),f('aoe',4,b4),f('bal',4,b4),f('solo',4,b4),f('aoe',1,b1)];G.s1.push(r[0]);G.b1.push(r[1]);G.a4.push(r[2]);G.b4.push(r[3]);console.log(p.name.padEnd(6),'單:單體',r[0].toFixed(2),'均衡',r[1].toFixed(2),'群體',r[5].toFixed(2),'| 四隻:群體',r[2].toFixed(2),'均衡',r[3].toFixed(2),'單體',r[4].toFixed(2))}
for(const k in G)console.log(k,Math.exp(G[k].reduce((a,x)=>a+Math.log(x),0)/G[k].length).toFixed(2),'低於1:',P.filter((p,i)=>G[k][i]<.97).map(p=>p.name).join(','));
})().catch(e=>console.log(e.stack));
