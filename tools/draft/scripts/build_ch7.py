import json
s=open('tools/draft/story/ch7_劇本.txt',encoding='utf-8').read()
ID={'萊依娜':'npc05','杜林加爾':'npc07','瑟琳':'npc01','凱厄斯':'npc06','蓋爾':'npc03','薇絲菈':'npc04','P':'P','N':'N','夏勒':'npc_charles','雷納德':'npc_reynard','梅爾基奧':'npc_melchior'}
def build(cid,T,bgs,start_bgm,scmap,custom=None,after=None):
  part=s.split(T)[1].split('\n==============================\n第七章之')[0]
  st=[['mark','start'],['scene','black',{'weather':'none'}],['start'],['stage',T]]
  if start_bgm: st.append(start_bgm)
  for line in part.split('\n'):
    line=line.strip()
    if not line or line.startswith('=') or line.startswith('（'): continue
    if line.startswith('［'):
      if line in scmap: st+=scmap[line];continue
      if line.startswith('［淡出'): st+=[['bgmfade',2500],['fade','black',{'weather':'none'}],['end']];break
      continue
    sp,tx=line.split('：',1)
    r=custom(sp,tx) if custom else None
    st.append(r if r else ['say',ID[sp],tx])
    if after:
      for x in after(sp,tx) or []: st.append(x)
  assert st[-1]==['end'],cid
  json.dump({'id':cid,'title':T,'bg':bgs,'note':'劇本格式同 prologue.json','who':{},'steps':st},open(f'assets/data/story/{cid}.json','w',encoding='utf-8'),ensure_ascii=False)
  return st
build('ch7_1','第七章之一‧熔岩火原',{'gate':'abyss_gate.png'},['bgm','abyss',2500],
  {'［火原・大門前］':[['fade','gate',{'weather':'none'}]]})
def c2(sp,tx):
  if sp=='？？？': return ['say','npc_melchior',tx,{'side':'R','name':'？？？'}]
  if sp=='梅爾基奧': return ['say','npc_melchior',tx,{'side':'R'}]
def a2(sp,tx):
  if sp=='N' and '站著一道淡淡的身影' in tx: return [['pic','soul']]
  if sp=='N' and '就像被風吹散一樣，消失了' in tx: return [['pic',None]]
st=build('ch7_2','第七章之二‧白色的身影',{'fork':'abyss_fork.png','path':'abyss_path.png','soul':'serin_soul.png'},['bgm','abyss',2500],
  {'［火原・岔路］':[['fade','fork',{'weather':'none'}]],'［火原・山路］':[['fade','path',{'weather':'none'}]]},c2,a2)
print([x for x in st if x[0]=='pic'])
def c3(sp,tx):
  if sp in ('深淵使徒','炎魔'): return ['say',sp,tx,{'side':'R'}]
T3='第七章之三‧黑袍下的火焰'
st=build('ch7_3',T3,{'plat':'abyss_plateau.png'},['bgm','abyss',2500],{'［火原・熔岩岩台］':[['fade','plat',{'weather':'none'}]]},c3)
d=json.load(open('assets/data/story/ch7_3.json',encoding='utf-8'))
st3=d['steps'];i=[k for k,x in enumerate(st3) if x[0]=='say' and x[1]=='炎魔' and '哈哈' in x[2]][0];st3.insert(i,['sfx','sfx_evil_laugh']);st3.insert(i,['bgm','raid',1200])
d['who']={'深淵使徒':{'img':'npc/robe_body.png','eyes':'npc/robe_eyes.png','glow':'rgba(255,40,50,.9)','crop':[2,2,32,32],'flip':True},
 '炎魔':{'img': 'story/balrog_f1.png', 'frames': ['story/balrog_f2.png', 'story/balrog_f3.png'], 'eyes': 'story/balrog_eyes.png', 'glow': 'rgba(255,60,40,.9)', 'crop': [15, 4, 32, 44], 'flip': True, 'tall': 1, 'breath': 40},'npc_melchior':{'img':'npc/melchior_pt_v2.png','eyes':'npc/melchior_eyes.png','crop':[4,0,32,32],'flip':True}}
json.dump(d,open('assets/data/story/ch7_3.json','w',encoding='utf-8'),ensure_ascii=False)
for i,x in enumerate(d['steps']):
  if x[0]=='say' and x[1] in('深淵使徒','炎魔'): print(i,x[1],x[2][:10])
T4='第七章之四‧靈魂的微光'
st=build('ch7_4',T4,{'plat':'abyss_plateau.png'},['bgm','abyss',2500],{'［火原・熔岩岩台］':[['fade','plat',{'weather':'none'}]]},c3)
d=json.load(open('assets/data/story/ch7_4.json',encoding='utf-8'))
d['who']={'炎魔':{'img': 'story/balrog_f1.png', 'frames': ['story/balrog_f2.png', 'story/balrog_f3.png'], 'eyes': 'story/balrog_eyes.png', 'glow': 'rgba(255,60,40,.9)', 'crop': [15, 4, 32, 44], 'flip': True, 'tall': 1, 'breath': 40},'npc_melchior':{'img':'npc/melchior_pt_v2.png','eyes':'npc/melchior_eyes.png','crop':[4,0,32,32],'flip':True}}
json.dump(d,open('assets/data/story/ch7_4.json','w',encoding='utf-8'),ensure_ascii=False)
