/* 營地：組隊（我的隊伍／選隊員／別人卡片的隊伍區）＋公頻聊天。
   由 camp/index.html 呼叫 Party.init(ctx)；資料層在 common/fb.js（partyAdd / partyRemove / partyLeave / chatListen / chatSend）。
   ?demo=1 時用記憶體裡的假資料，不碰 Firebase。 */
(function (g) {
  var C = null, API = null, STAT = null, MC = {}, openWin = null;
  var CHAT_GAP = 123 * 1000; /* 規則是 2 分鐘，多留 3 秒給網路與時鐘誤差 */
  var CSS = '\
.mk{position:absolute;left:3px;right:3px;bottom:3px;z-index:6;display:flex;gap:8px;line-height:1}\
.mk .mb{flex:1;position:relative;display:flex;align-items:center;justify-content:center;gap:8px;min-height:34px;font:inherit;font-weight:900;font-size:14px;color:#f0e2c4;background:rgba(61,35,13,.88);border:0;cursor:pointer;box-shadow:inset 0 0 0 2px #1d1008,inset 0 2px 0 2px #b9823f;text-shadow:1px 1px 0 #000}\
.mk .mb:active{filter:brightness(.9)}.mk .mb small{font-size:12px;opacity:.85;font-weight:400}.mk .mb.new small{opacity:1;font-weight:900;color:#1d1008;background:#ffd76a;padding:1px 5px;border-radius:8px}\
.ml .rw{display:flex;align-items:center;gap:8px}.ml .tx{flex:1;min-width:0;display:flex;flex-direction:column}.ml .tx small{font-size:11px;color:#5a3a1a}.mall{margin-top:6px;align-self:center}\
.pcard.pw{padding-top:8vh;padding-bottom:24px}.pcard.pw .box{max-width:340px;align-items:stretch}\
.pw .box>*{flex:none}.pw h2{margin:0;font-size:18px;text-align:center}.pw h3{margin:6px 0 2px;font-size:13px;font-weight:900;color:#5a3a1a}\
.rowp{width:100%;display:grid;grid-template-columns:repeat(4,1fr);gap:4px}\
.pt{position:relative;padding:0;border:0;font:inherit;background:#2b1d13;box-shadow:0 0 0 2px #3b2713;overflow:hidden;display:block;cursor:pointer;min-width:0}\
.pt canvas{width:100%;display:block;image-rendering:pixelated;background:none!important;box-shadow:none!important}\
.pt.me{box-shadow:0 0 0 2px #e0b84a}.pt.sel{box-shadow:0 0 0 3px #fff}\
.pt.em{background:rgba(70,40,15,.12);box-shadow:none;border:2px dashed rgba(70,40,15,.5);color:#6a4a2a;font-size:22px;font-weight:900;height:100%;min-height:52px;display:flex;align-items:center;justify-content:center}\
.pt i{position:absolute;left:0;right:0;bottom:0;font-style:normal;font-size:9px;line-height:1.3;text-align:center;color:#f0e2c4;background:rgba(0,0,0,.65);padding:1px 2px;box-sizing:border-box;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}\
.dtl{width:100%;box-sizing:border-box;margin-top:8px;padding:8px;background:rgba(70,40,15,.12);font-size:12px;color:#2e1d0e;line-height:1.5;text-align:left}\
.d1{display:flex;align-items:center;gap:6px;margin-bottom:4px;height:30px;box-sizing:border-box}.d1 .nn{font-size:15px;font-weight:900;max-width:150px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.d1 .lv{font-size:14px;font-weight:900}\
.d1 .tg{font-size:11px;color:#f0dfb8;background:#7a4f22;padding:1px 6px;box-shadow:0 0 0 2px #3d230d}.d1 .pbtn{margin-left:auto}\
.pw .pbtn,.pw .rw button,.cf button,.cin button{font:inherit;font-weight:900;font-size:12px;color:#f0e2c4;background:#7a4f22;border:0;padding:5px 10px;cursor:pointer;box-shadow:inset 0 0 0 2px #3d230d}\
.pw .pbtn:disabled,.cin button:disabled{opacity:.5}\
.nbtns{display:flex;gap:6px;margin:6px 0 2px}.nbtns .pbtn{flex:1}\
.pkt{display:flex;gap:4px;margin:4px 0 6px}.pkt button{flex:1;font:inherit;font-size:13px;font-weight:900;padding:6px 0;border:0;cursor:pointer;color:#f0dfb8;background:#4a2a12;box-shadow:0 0 0 2px #1d1008}.pkt button.on{background:#a8741e;color:#fff}\
.nse{display:flex;flex-direction:column;gap:4px;width:100%}.nse .nq{flex:0 0 auto;width:24px;height:24px;padding:0;border:2px solid #3a2616;background:#fff8ea;font:inherit;font-weight:900;font-size:13px;line-height:1;cursor:pointer}.nse .nq.on{background:#3a2616;color:#fff8ea}.nse .ndesc{font-size:12px;line-height:1.6;padding:4px 8px;margin:-2px 0 4px;background:rgba(58,38,22,.08);border-left:3px solid #8a5a3a}.nse label{display:flex;align-items:center;gap:8px;font-size:12px;font-weight:900;color:#3b2713}.nse label span{flex:none;width:52px}.nse .ncond{font-weight:400;color:#5a3a1e}.nse .ncond select{font-size:12px;padding:3px}.nse select{flex:1;min-width:0;font:inherit;font-size:13px;padding:5px;background:#f4e8c8;color:#2e1d0e;border:2px solid #3d230d;border-radius:0}.nse .off{font-size:12px;color:#7a5a38;padding:4px 0 4px 60px}.nsv{display:flex;gap:8px;justify-content:center;margin-top:8px}.nds{display:flex;flex-direction:column;gap:4px}.nse .nh{flex:none;width:32px;height:32px;padding:0;font:inherit;font-size:16px;color:#f4e8c8;background:#4a2f18;border:2px solid #3d230d;cursor:grab;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}.nds.dsing{-webkit-user-select:none;user-select:none}.nds.dsing .ndesc,.nds.dsing [data-qw]{display:none}.nds.dsing .ndi{transition:transform .14s;position:relative;z-index:1}.nds.dsing .ndi label span{visibility:hidden}.nds.dsing .ndi.dson{transition:none;z-index:2;background:#d9b27a;box-shadow:0 0 0 3px #d9b27a;filter:drop-shadow(0 4px 0 rgba(40,20,8,.4)) brightness(1.05)}.nse .ncond{margin:3px 0 2px 40px}.skauto{display:flex;flex-wrap:wrap;gap:5px;margin:2px 0}.skauto span{flex:1 0 100%;font-size:12px;font-weight:900;color:#3b2713}.skauto button{flex:1 1 0;min-width:0;padding:7px 1px;font:inherit;font-size:12px;font-weight:900;white-space:nowrap;color:#2e1d0e;background:#f4e8c8;border:2px solid #3d230d;cursor:pointer}.skauto button:active{color:#f4e8c8;background:#4a2f18}.skauto button:disabled{opacity:.4;cursor:default}\
.bbl{display:flex;flex-wrap:wrap;gap:4px 6px}.bbn{font-size:12px;background:rgba(74,42,18,.12);box-shadow:inset 0 0 0 1px rgba(74,42,18,.3);padding:2px 6px;color:#2e1d0e}.bbn b{color:#2e6a1a}\
.tb2,.sg{display:grid;grid-template-columns:1fr 1fr;gap:3px 12px;font-size:12px}.tb2{margin:4px 0 2px}\
.tb2 span,.sg span{display:flex;align-items:center;gap:4px;min-width:0}.tb2 em,.sg em{margin-left:auto;font-style:normal;font-weight:900;white-space:nowrap}\
.icf{width:32px;height:32px;flex:none;display:inline-block;background-size:32px 32px;image-rendering:pixelated}.icf img{width:32px;height:32px;display:block;image-rendering:pixelated}.sg{gap:2px 8px!important}.sg .sl{font-style:normal;white-space:nowrap;min-width:0;overflow:hidden}.sg .sl.lg{font-size:11px;letter-spacing:-.03em}.sg em{padding-left:3px}.dtl img.si{width:16px;height:16px;image-rendering:pixelated;flex:none}.dtl img.ji,.rw img,.tp .m img,.chat img{image-rendering:pixelated}.dtl img.ji{width:20px;height:20px;flex:none}\
.tbs{display:flex;gap:4px;margin:8px 0 6px}.tbs b{padding:4px 12px;background:#4a2a12;color:#f0dfb8;font-size:12px;font-weight:900;box-shadow:0 0 0 2px #1d1008}\
.ptabs{display:flex;gap:4px;margin:8px 0 6px;flex-wrap:wrap}.ptabs[hidden],.pn[hidden]{display:none}.ptabs button{font:inherit;font-size:12px;font-weight:900;padding:4px 10px;border:0;cursor:pointer;color:#6a4a2a;background:rgba(70,40,15,.15);box-shadow:0 0 0 2px rgba(70,40,15,.45)}.ptabs button.on{background:#4a2a12;color:#f0dfb8;box-shadow:0 0 0 2px #1d1008}\
.pn{width:100%;text-align:left;font-size:12px;color:#2e1d0e}.sico{width:24px;height:24px;flex:none;display:inline-flex;align-items:center;justify-content:center}.sico img{width:24px;height:24px}.sico .icf.sw{width:24px;height:24px;background-size:24px 24px}.sico .icf.sw img{width:24px;height:24px}.sbl{width:22px;height:22px;box-sizing:border-box;background:#1d1008;border:2px solid #7a5a30;display:block}.ske{width:16px!important;height:16px!important;margin-left:4px;vertical-align:-3px;image-rendering:pixelated}\
.lst.cp .rw{padding:2px 6px}.lst{width:100%;display:flex;flex-direction:column;gap:5px;max-height:340px;overflow-y:auto}\
.rw{display:flex;align-items:center;gap:8px;padding:5px 6px;background:rgba(70,40,15,.12);font-size:13px;color:#2e1d0e;min-width:0}\
.rw img{width:24px;height:24px;flex:none}.rw .tx{min-width:0;flex:1}.rw .tx b{font-size:14px;display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.rw .tx small{font-size:11px;color:#6a4a2a}\
.rw .g{margin-left:auto;font-size:11px;color:#6a4a2a;text-align:right}.rw.off{opacity:.55}\
.pw .none,.tp .none{font-size:13px;color:#7a5a38;padding:2px 0}\
.cf{position:absolute;inset:0;z-index:5;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center}\
.cf>div{background:#e3cfa0;box-shadow:inset 0 0 0 3px #3d230d;padding:16px;width:78%;text-align:center;color:#2e1d0e;font-size:14px;line-height:1.5}\
.cf button{font-size:14px;margin:10px 6px 0;padding:6px 16px}.cf button.n{background:#6b5a48}\
.chat{width:100%;box-sizing:border-box;display:flex;flex-direction:column;gap:4px;height:300px;overflow-y:auto;background:rgba(40,22,8,.88);padding:8px;font-size:13px;color:#f0e2c4}\
.chat div{display:flex;gap:6px;align-items:flex-start;line-height:1.35;word-break:break-all}.chat img{width:18px;height:18px;flex:none;margin-top:1px}.chat b{color:#e0b84a;flex:none}.chat .e{color:#a99774;justify-content:center}\
.cin{display:flex;gap:6px;margin-top:6px}.cin input{flex:1;min-width:0;font:inherit;font-size:14px;padding:6px;border:2px solid #3d230d;background:#f4e8c8;color:#2e1d0e;border-radius:0}.cin button{font-size:14px;padding:0 14px;white-space:nowrap}\
.pnote{width:100%;font-size:11px;line-height:1.4;color:#6a4a2a;text-align:center;margin:4px 0 2px}.pt.em span{line-height:1;margin-bottom:10px}.pt.em i{background:none;color:#6a4a2a}\
.cmsg{font-size:12px;min-height:1.3em;color:#7a2a1a;text-align:center}\
.tp{width:100%;margin-top:4px;padding-top:8px;border-top:2px dashed rgba(70,40,15,.45);display:flex;flex-direction:column;gap:4px}\
.tp[hidden]{display:none}.tp h3{margin:0;font-size:13px;font-weight:900;color:#3b2713}.tp .m{display:flex;align-items:center;gap:6px;font-size:14px;font-weight:700;color:#2e1d0e}.tp .m img{width:22px;height:22px}';

  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] }) }
  function pct(x) { return (x * 100).toFixed(1).replace(/\.0$/, '') + '%' }
  function pn(s) { return parseFloat(String(s || '').replace('%', '')) / 100 || 0 }
  function tms(v) { return v && v.toMillis ? v.toMillis() : (typeof v === 'number' ? v : 0) }
  function ago(t) { var m = Math.round((Date.now() - t) / 60000); if (m < 10) return '線上'; if (m < 60) return m + ' 分鐘前'; var h = Math.round(m / 60); if (h < 48) return h + ' 小時前'; return Math.round(h / 24) + ' 天前' }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e }
  function jobSn(p) { return p.jobSn || ('job' + ('0' + ((p.job | 0) + 1)).slice(-2)) }
  function jobIdx(p) { var m = /(\d+)/.exec(jobSn(p)); return m ? +m[1] - 1 : (p.job | 0) }
  function jobName(p) { if (p && p.npc && g.NPC && NPC.get(p.npc)) return NPC.get(p.npc).job || '同伴'; return (g.Doll.JOBN[jobIdx(p)]) || '冒險者' }
  /* NPC 同伴：入隊名單 npcParty（已解鎖、能參戰的），排在自己後面；全隊（玩家＋NPC）最多 4 人 */
  function npcMembers(m) { if (!g.NPC || !m) return []; return (m.npcParty || []).filter(function (id, i, a) { return a.indexOf(id) === i && NPC.on(m, id) && !(NPC.away && NPC.away(m, id)) && NPC.get(id) && NPC.get(id).battle }).slice(0, 3).map(function (id) { return Object.assign(NPC.player(id, m), { runeV: m.runeV }) }) }
  function teamN(m) { return 1 + (m.party || []).length + npcMembers(m).length }
  /* 已學會：NPC 看人物等級（npc_info 的 skills），玩家看職業等級 */
  function knows(p, k) { if (!k) return false; if (p.npcLearn) return p.npcLearn[k.id] != null && charLv(p) >= p.npcLearn[k.id]; var jl = p.jobLv || {}; return /^job\d+$/.test(k.j || '') && (jl[k.j] | 0) >= k.lv }
  function npcSave(f) { if (C.demo || !Object.keys(f).length) return Promise.resolve(); return new Promise(function (res, rej) { C.withFB(function (FB) { FB.updatePlayer(f).then(res, rej) }) }) }
  function jobLv(p) { var m = p.jobLv || {}; return m[jobSn(p)] | 0 }
  function charLv(p) { return Math.max(1, p.lv | 0 || 1) }
  function jicon(p) { return C.base + 'icons/jobs/framed/' + jobSn(p) + '.png?v=' + C.v }
  function snIcon(sn) { return C.base + 'icons/jobs/framed/' + (sn || 'job01') + '.png?v=' + C.v }
  function wsn(p) { return C.wbyname[p.weapon] || '' }
  function wlv(p) { var s = wsn(p), w = p.weapons && p.weapons[s]; return Math.max(1, (w && w.lv) | 0 || 1) }
  function wicon(p) { if (p && p.npc && window.NPC && NPC.wicon) { var u = NPC.wicon(p.npc); if (u) return u } var s = wsn(p); return s ? C.base + 'icons/weapons/' + s + '.png?v=2' : '' } /* 同伴：用自己的武器圖 */
  var WR = ['#fff3b8', '#f0cd62', '#c9981f', '#8a5f10'], WF = null;
  function goldFrame() { if (WF) return WF; var c = document.createElement('canvas'); c.width = c.height = 16; var x = c.getContext('2d'); x.fillStyle = '#120a05'; x.fillRect(1, 1, 14, 14);
    for (var i = 0; i < 16; i++) for (var j = 0; j < 16; j++) { var m = Math.min(i, j, 15 - i, 15 - j); if (m > 1) continue; var f = (i + j) / 30, k = f < .27 ? 0 : f < .5 ? 1 : f < .73 ? 2 : 3, col = WR[k];
      if (m === 0 && (i === 0 || i === 15) && (j === 0 || j === 15)) continue;
      if (m === 1) { var n = parseInt(col.slice(1), 16); col = 'rgb(' + Math.round((n >> 16 & 255) * .8) + ',' + Math.round((n >> 8 & 255) * .8) + ',' + Math.round((n & 255) * .8) + ')' }
      x.fillStyle = col; x.fillRect(i, j, 1, 1) }
    return WF = c.toDataURL() }
  function me() { return C.me() }

  /* ---------- 戰鬥屬性（跟角色頁同一套算法，只是唯讀） ---------- */
  function statData() {
    if (STAT) return Promise.resolve(STAT);
    if (window.BeastInfo && !statData.bi) statData.bi = BeastInfo.load(C.base, C.v);/* 幻獸名稱、技能名稱 */
    return Promise.all([statData.bi || null, C.getCSV('job_attribute.csv'), C.getCSV('job_level_up.csv'), C.getCSV('skill_info.csv').catch(function () { return [] }), C.getCSV('skill_effect.csv').catch(function () { return [] }), C.getCSV('rune_info.csv').catch(function () { return [] }), C.getCSV('rune_level.csv').catch(function () { return [] }), C.getCSV('job_mastery.csv').catch(function () { return [] }), C.getCSV('job_info.csv').catch(function () { return [] }), C.getCSV('status_info.csv').catch(function () { return [] })]).then(function (R) { R = R.slice(1);
      if (R[5] && R[5].length && window.RuneVals) RuneVals.setLevels(R[5]);
      var A = {}, G = {}, K = {}; R[0].forEach(function (r) { if (r.u_sn) A[r.u_sn] = r }); R[1].forEach(function (r) { if (r.u_sn) G[r.u_sn] = r }); R[2].forEach(function (r) { if (r.skill_id) K[r.skill_id] = { id: r.skill_id, n: r.skill_name, j: r.job, lv: parseInt(r.job_level, 10) || 0, e: r.part1_element || r.part2_element, kind: r.kind, ty: r.type || '', d: r.skill_desc || '' } });
      var E = {}; (R[3] || []).forEach(function (r) { if (r.effect_kind === 'passive' && r.effect && r.skill_id) (E[r.skill_id] = E[r.skill_id] || []).push({ k: r.effect, v: parseFloat(r.value) || 0, c: r.condition || '' }) });
      var MS = {}; (R[6] || []).forEach(function (r) { if (r.job_sn && r.kind) MS[r.job_sn] = r }); var JS = {}; (R[7] || []).forEach(function (r) { if (r.u_sn) JS[r.u_sn] = r.skill_set || r.job_name || r.u_sn });
      var RW = {}, EA = {}, SD = {}; R[2].forEach(function (r) { if (r.skill_id) RW[r.skill_id] = r }); (R[3] || []).forEach(function (r) { if (r.skill_id) (EA[r.skill_id] = EA[r.skill_id] || []).push(r) }); (R[8] || []).forEach(function (r) { if (r.status_name && r.status_desc && !SD[r.status_name]) SD[r.status_name] = r.status_desc });
      STAT = { attr: A, grow: G, sk: K, eff: E, rune: R[4] || [], mst: MS, js: JS, row: RW, effA: EA, std: SD }; if (g.AutoSkill) AutoSkill.init(R[2], R[3], R[8]); return STAT
    }).catch(function () { STAT = { attr: {}, grow: {}, sk: {}, eff: {}, rune: [], mst: {}, js: {}, row: {}, effA: {}, std: {} }; return STAT })
  }
  var RES = [['fire', '火炎'], ['frost', '冰霜'], ['lightning', '雷電'], ['wind', '疾風'], ['nature', '自然'], ['light', '光明'], ['dark', '黑暗']];
  var SKEL = { fire: '火焰', frost: '冰霜', lightning: '雷電', wind: '疾風', nature: '自然', light: '光明', dark: '黑暗' }, PSLOT = [1, 30, 60, 90];
  /* 已配置的被動技能加成（跟角色頁相同：有開放的格子、已學會、武器條件符合才算） */
  function skPas(p, key) {
    var D = STAT || {}, K = D.sk || {}, E = D.eff || {}, jl = p.jobLv || {}, lv = charLv(p), sv = p.skills || {}, pa = Array.isArray(sv.passive) ? sv.passive : [], ws = wsn(p), t = 0;
    if (p.npcFix && p.npcFix[key]) t += p.npcFix[key]; /* NPC 的固定減傷、抗性 */
    for (var q = 0; q < 4; q++) { var id = pa[q], k = id && K[id]; if (!k || lv < PSLOT[q] || !knows(p, k)) continue; (E[id] || []).forEach(function (e) { if (e.k === key && (!e.c || e.c === ws)) t += e.v }) }
    /* 職業精通（職業 50 級）的數值天賦 */
    var MS = D.mst || {}; Object.keys(MS).forEach(function (js) { var m = MS[js]; if (m.kind !== 'stat' || (jl[js] | 0) < 50) return; [1, 2].forEach(function (q) { if (m['stat_' + q] === key) t += parseFloat(m['value_' + q]) || 0 }) });
    (p.npcMst || []).forEach(function (q0) { var m = MS[q0.id]; if (m && m.kind === 'stat' && lv >= q0.lv) [1, 2].forEach(function (q) { if (m['stat_' + q] === key) t += parseFloat(m['value_' + q]) || 0 }) }); /* NPC 專屬精通（數值型） */
    return t
  }
  /* NPC 已學會的專屬精通（kind 相符的那一列） */
  function npcMstK(p, kind) { var MS = (STAT && STAT.mst) || {}, lv = charLv(p), r = null; (p.npcMst || []).forEach(function (q) { var m = MS[q.id]; if (m && m.kind === kind && lv >= q.lv) r = m }); return r }
  function combat(p, allies) {
    if (allies == null) allies = p._allies != null ? p._allies : Math.min(3, (p.party || []).length); var apa = skPas(p, 'atk_per_ally') * allies; /* 觀眾熱情：每位隊友 +x% 物攻、魔攻 */
    var D = STAT || { attr: {}, grow: {} }, sn = jobSn(p), K = ['str', 'int', 'agi', 'vit', 'luk'], T = {}, jl = p.jobLv || {}, al = p.alloc || {};
    var ws = wsn(p), lv = wlv(p), wd = (p.weapons && p.weapons[ws]) || {}, rlv = function (id) { return window.RuneVals ? RuneVals.levelOf((p.rs || {})[id]) : 0 }, en = (p.runeV | 0) >= 2 && Array.isArray(wd.ench) ? wd.ench.filter(function (id) { return rlv(id) >= 1 }).slice(0, lv >= 75 ? 3 : lv >= 60 ? 2 : lv >= 30 ? 1 : 0) : [], /* 符文改版：新版帳號、而且符文 Lv1 以上才算 */ pts = [0, 1, 2].map(function (q) { return Array.isArray(wd.pts) ? Math.max(0, wd.pts[q] | 0) : 0 });
    function rOn(id) { return en.indexOf(id) >= 0 }
    /* 符文數值讀 rune_info.csv（common/runevals.js），跟戰鬥引擎同一份 */
    function RV(id, k, d) { return window.RuneVals ? RuneVals.v(D.rune || [], id, k, d, rlv(id)) : d }
    K.forEach(function (k) { var j = 0; Object.keys(jl).forEach(function (s) { var l = jl[s] | 0, g = D.grow[s]; if (l > 0 && g) j += (parseFloat(g['per_level_' + k]) || 0) * l }); var bs = 10 + j + (al[k] | 0); T[k] = bs + (rOn('rune08') ? Math.round(bs * RV('rune08', 0, 0.1)) : 0) });
    var at = D.attr[sn] || {}, hpb = pn(at.hp_bonus), pb = pn(at.p_atk_bonus), mb = pn(at.m_atk_bonus), eb = pn(at.eva_rate_bonus), cb = pn(at.crit_rate_bonus), db = pn(at.crit_damage_rate_bonus), pd = pn(at.p_def_bonus), md = pn(at.m_def_bonus);
    var row = null; (C.rawWeapons() || []).forEach(function (r) { if (r.u_sn === ws) row = r }); if (p.wrow) row = p.wrow; /* NPC 的武器數值 */
    function wsum(key) { var t = 0; if (!row) return 0; for (var q = 1; q <= 6; q++) { if (row['auto_stat_' + q] !== key) continue; var per = String(row['auto_per_level_' + q] || '').trim(), v = (parseFloat(per) || 0) * lv; t += /%/.test(per) ? v / 100 : v }
      for (var u = 1; u <= 3; u++) { if (row['temper_stat_' + u] !== key || !pts[u - 1]) continue; t += (parseFloat(row['temper_per_point_' + u]) || 0) * pts[u - 1] / 100 } return t }
    function ps(stat) { var t = 0, pe = p.pets || {}; Object.keys(C.petinfo).forEach(function (id) { var pi = C.petinfo[id]; if (pi.stat !== stat) return; t += pi.per * Math.max(0, Math.min(10, ((pe[id] || {}).lv) | 0)) }); return t }
    var v = T.vit, s = T.str, i = T.int, a = T.agi, l = T.luk;
    var P0 = Math.round((s + wsum('p_atk') + Math.round(v * skPas(p, 'vit_to_p_atk'))) * (1 + pb + skPas(p, 'p_atk_rate') + apa)), M0 = Math.round((i + wsum('m_atk') + skPas(p, 'm_atk_flat') + Math.round(s * skPas(p, 'str_to_m_atk'))) * (1 + mb + skPas(p, 'm_atk_rate') + apa)), balP = 0, balM = 0;
    if (rOn('rune09')) { var hi = Math.max(P0, M0), lo = Math.min(P0, M0), ad = Math.max(0, Math.min(Math.round(hi * RV('rune09', 0, 0.5)), hi - lo)); if (P0 > M0) balM = ad; else if (M0 > P0) balP = ad }
    var r5 = rOn('rune05') ? RV('rune05', 0, 0.2) : 0, r5d = rOn('rune05') ? RV('rune05', 1, 1) : 0;
    var pdT = pd + wsum('p_reduce_rate') + ps('p_reduce_rate') + (rOn('rune06') ? RV('rune06', 0, 0.2) : 0) + skPas(p, 'p_reduce_rate'), mdT = md + wsum('m_reduce_rate') + ps('m_reduce_rate') + (rOn('rune07') ? RV('rune07', 0, 0.2) : 0) + skPas(p, 'm_reduce_rate');
    /* 羊之新生：減傷同時加成為增傷（上限看 rune_info） */
    var ob = npcMstK(p, 'oath_break'), obR = ob ? Math.max(0, Math.min(pdT, 0.8)) : 0; /* 破誓騎士：物理減傷轉物理增傷、暴擊率（面板只算常駐的減傷） */
    var BB = bstBonus(p), hiP = (P0 + balP) >= (M0 + balM);/* 幻獸加成（跟戰鬥一致；NPC 沒有幻獸） */
    var r24 = rOn('rune24'), k24 = RV('rune24', 0, 1), c24 = RV('rune24', 1, 9), pd24 = r24 ? Math.min(Math.min(pdT, 0.8) * k24, c24) : 0, md24 = r24 ? Math.min(Math.min(mdT, 0.8) * k24, c24) : 0;
    return [
      ['hp', '生命力', Math.round((v * 5 + 10 * Math.max(0, (p.lv | 0 || 1) - 1) + Math.round(a * skPas(p, 'agi_to_hp') * 5) + Math.round(i * skPas(p, 'int_to_hp') * 5) + Math.round((P0 + balP) * skPas(p, 'p_atk_to_hp'))) * (1 + hpb + wsum('hp_rate') + skPas(p, 'hp_rate') + (rOn('rune06') ? RV('rune06', 1, 0) : 0) + (rOn('rune07') ? RV('rune07', 1, 0) : 0)) * (1 + BB.hp))],
      ['eva', '閃避率', pct(a / (a + 800) + eb + wsum('eva_rate') + ps('eva_rate') + skPas(p, 'eva_rate') + BB.eva)],
      ['patk', '物理攻擊力', Math.round((P0 + balP) * (1 + (hiP ? BB.atk : 0)))],
      ['matk', '魔法攻擊力', Math.round((M0 + balM) * (1 + (hiP ? 0 : BB.atk)))],
      ['pdmg', '物理加成', pct(wsum('p_damage_rate') + skPas(p, 'p_damage_rate') + pd24 + BB.dmg + (ob ? obR * (parseFloat(ob.value_1) || 0) : 0))],
      ['mdmg', '魔法加成', pct(wsum('m_damage_rate') + skPas(p, 'm_damage_rate') + md24 + BB.dmg)],
      ['pdef', '物理減傷', pct(pdT + BB.red)],
      ['mdef', '魔法減傷', pct(mdT + BB.red)],
      ['crit', '暴擊率', pct(a / (a + 500) + cb + wsum('crit_rate') + r5 + skPas(p, 'crit_rate') + BB.crit + (ob ? obR * (parseFloat(ob.value_2) || 0) : 0))],
      ['critdmg', '暴擊傷害', pct(0.5 + l * 0.01 + db + wsum('crit_damage_rate') + r5d + skPas(p, 'crit_damage_rate') + BB.cdmg)]].concat(skPas(p, 'atk_per_ally') ? [['patk', '觀眾熱情', '隊友 ' + allies + ' 人 → 物攻魔攻 +' + pct(apa)]] : []);
  }
  function resists(p) { var at = (STAT && STAT.attr[jobSn(p)]) || {}; var BB = bstBonus(p); return RES.map(function (r) { return ['res_' + r[0], r[1], pct(Math.min(pn(at[r[0] + '_res_rate_bonus']) + skPas(p, r[0] + '_res_rate') + (BB.el ? (r[0] === BB.el ? BB.res : BB.ores) : 0), 0.75))] }) }
  /* 幻獸：同行幻獸給的加成（NPC 沒有幻獸）；幻獸分頁＝名字、等級、種族名稱、有加成的項目、裝備的兩招 */
  function bstBonus(p) { var z = { atk: 0, dmg: 0, crit: 0, red: 0, hp: 0, res: 0, eva: 0, cdmg: 0, ores: 0, el: '' }; if (!window.BeastInfo || !p || p.npc) return z; var b = BeastInfo.of(p); return b ? BeastInfo.bonus(b) : z }
  function beastHtml(p) {
    if (p.npc) return '<div class="none">同伴還不能帶幻獸</div>';
    var b = window.BeastInfo && BeastInfo.of(p); if (!b) return '<div class="none">沒有同行的幻獸</div>';
    var B = BeastInfo.bonus(b), bl = BeastInfo.ORDER.filter(function (k) { return B[k] > 0 }).map(function (k) { return '<span class="bbn">' + BeastInfo.LBL[k] + ' <b>+' + pct(B[k]) + '</b></span>' }).join('');
    var h = '<div class="rw"><img alt="" src="' + C.base + 'beasts/beast_' + esc(b.k) + '.png?v=' + C.v + '" style="width:48px;height:48px;image-rendering:pixelated"><span class="tx"><b>' + esc(b.name) + '</b><small>' + esc(BeastInfo.species(b)) + '</small></span><span class="g" style="font-size:13px;font-weight:900;color:#2e1d0e">Lv.' + b.lv + '</span></div>';
    h += '<div style="margin:8px 0 4px;font-size:12px;font-weight:900;letter-spacing:.12em;color:#5a3a1a">加成屬性</div><div class="bbl">' + (bl || '<span class="none" style="padding:0">還沒有加成</span>') + '</div>';
    h += '<div style="margin:10px 0 4px;font-size:12px;font-weight:900;letter-spacing:.12em;color:#5a3a1a">裝備技能</div>' + b.sk.map(function (s, q) { return '<div class="rw"><span class="tx"><b>' + esc(BeastInfo.skillName(b, s) || '—') + '</b><small>技能 ' + (q + 1) + '</small></span></div>' }).join('');
    return '<div class="lst" style="max-height:none">' + h + '</div>'
  }
  function gridHtml(rows) { return '<div class="sg">' + rows.map(function (r) { return '<span><span class="icf" style="background-image:url(' + goldFrame() + ')"><img alt="" src="' + C.base + 'icons/stats/' + r[0] + '.png?v=5" onerror="this.style.visibility=\'hidden\'"></span><i class="sl' + (String(r[1]).length > 5 ? ' lg' : '') + '">' + r[1] + '</i><em>' + r[2] + '</em></span>' }).join('') + '</div>' }
  function skIco(sk, p) { if (!sk) return '<span class="sbl"></span>'; if (p && p.npc && sk !== 'atk') return '<img alt="" src="' + snIcon(p.npc) + '">'; if (sk === 'atk') { var w = wicon(p); return w ? '<span class="icf sw" style="background-image:url(' + goldFrame() + ')"><img alt="" src="' + w + '"></span>' : '<span class="sbl"></span>' } return '<img alt="" src="' + snIcon(sk.j) + '">' }
  function skillsHtml(p) {
    var K = (STAT && STAT.sk) || {}, jl = p.jobLv || {}, lv = charLv(p), sv = p.skills || {}, cb = Array.isArray(sv.combat) ? sv.combat : [], pa = Array.isArray(sv.passive) ? sv.passive : [];
    function ok(id) { var k = K[id]; return k && knows(p, k) ? k : null }
    function line(tag, id, p) {
      var k = id === 'atk' ? 'atk' : ok(id), nm = k === 'atk' ? '普通攻擊' : k ? esc(k.n) : '（空）', el = k && k !== 'atk' && SKEL[k.e] ? '<img class="ske" alt="' + SKEL[k.e] + '" title="' + SKEL[k.e] + '" src="' + C.base + 'icons/stats/res_' + k.e + '.png?v=5">' : '';
      return '<div class="rw"><span class="sico">' + skIco(k, p) + '</span><span class="tx"><b>' + nm + el + '</b><small>' + tag + '</small></span></div>'
    }
    /* 順序：技能組（決定戰鬥技能能放哪些）→ 戰鬥技能循環 → 反應 → 被動，跟角色頁技能書一致 */
    var JS = (STAT && STAT.js) || {}, ex = Array.isArray(sv.extra) ? sv.extra : (sv.extra ? [sv.extra] : []);
    function setLine(tag, sn) { var m = /(\d+)/.exec(sn), jn = (m && g.Doll.JOBN[+m[1] - 1]) || sn; return '<div class="rw"><span class="sico"><img alt="" src="' + snIcon(sn) + '"></span><span class="tx"><b>' + esc(JS[sn] || jn) + '</b><small>' + tag + (JS[sn] && JS[sn] !== jn ? '（' + esc(jn) + '）' : '') + '</small></span></div>' }
    var h = '';
    if (p.npc && g.NPC) NPC.groups(p.npc).forEach(function (gr) { h += '<div class="rw"><span class="sico"><img alt="" src="' + snIcon(p.npc) + '"></span><span class="tx"><b>' + esc(gr.n) + '</b><small>技能組</small></span></div>' });
    else { h = setLine('現職技能組', jobSn(p)); ex.filter(Boolean).slice(0, 2).forEach(function (sn, q) { h += setLine('額外技能組 ' + (q + 1), sn) }) }
    for (var i = 0; i < 4; i++) { var c = cb[i] || 'atk'; h += line('戰鬥 ' + (i + 1), c === 'atk' ? 'atk' : c, p) }
    h += line('反應', sv.reaction || '', p);
    for (var q = 0; q < 4; q++) h += lv >= PSLOT[q] ? line('被動 ' + (q + 1), pa[q] || '', p) : '<div class="rw off"><span class="sico"><span class="sbl"></span></span><span class="tx"><b>（Lv' + PSLOT[q] + ' 解鎖）</b><small>被動 ' + (q + 1) + '</small></span></div>';
    return '<div class="lst cp" style="max-height:none">' + h + '</div>'
  }
  function jobsHtml(p) {
    var jl = p.jobLv || {}, ks = Object.keys(jl).filter(function (k) { return (jl[k] | 0) > 0 }).sort();
    if (!ks.length) return '<div class="none">還沒有職業等級</div>';
    return '<div class="lst" style="max-height:none">' + ks.map(function (k) { var m = /(\d+)/.exec(k), nm = (m && g.Doll.JOBN[+m[1] - 1]) || k; var ms = (jl[k] | 0) >= 50, mr = ms && STAT && STAT.mst && STAT.mst[k]; return '<div class="rw"><img alt="" src="' + snIcon(k) + '"><span class="tx"><b>' + esc(nm) + (ms ? '<span title="職業精通" class="mstar">★</span>' : '') + '</b>' + (mr ? '<small>精通：' + esc(mr.talent_name) + '｜' + esc(mr.talent_desc || '') + '</small>' : '') + '</span><span class="g" style="font-size:13px;font-weight:900;color:#2e1d0e">Lv.' + (jl[k] | 0) + '</span></div>' }).join('') + '</div>'
  }
  /* 武器分頁：武器名稱（依外觀階）、等級、裝備中的符文（新版帳號、Lv1 以上、在開放的格數內才算，跟戰鬥一致）與目前等級的數值 */
  function weaponHtml(p) {
    var ws = wsn(p), lv = wlv(p), wd = (p.weapons && p.weapons[ws]) || {}, raw = (C.rawWeapons && C.rawWeapons()) || [], row = raw.filter(function (r) { return r.u_sn === ws })[0] || {}; if (p.npc) row = Object.assign({}, row, p.wrow || {});
    var st = Math.min(4, Math.max(wd.stage | 0 || 1, lv >= 75 ? 4 : lv >= 60 ? 3 : lv >= 30 ? 2 : 1)), wn = row['stage_' + st + '_name'] || p.weapon || '武器'; var nW = p.npc && g.NPC && NPC.get(p.npc); if (nW && nW.wname) wn = nW.wname; /* NPC 專屬武器名稱與說明 */
    var n = lv >= 75 ? 3 : lv >= 60 ? 2 : lv >= 30 ? 1 : 0, rlv = function (id) { return window.RuneVals ? RuneVals.levelOf((p.rs || {})[id]) : 0 };
    var en = (p.runeV | 0) >= 2 && Array.isArray(wd.ench) ? wd.ench.filter(function (id) { return rlv(id) >= 1 }).slice(0, n) : [];
    var R = {}; ((STAT && STAT.rune) || []).forEach(function (r) { if (r && r.u_sn) R[r.u_sn] = r });
    var h = '<div class="rw"><img alt="" src="' + wicon(p) + '"><span class="tx"><b>' + esc(wn) + '</b><small>' + esc(p.wlabel || p.weapon || '') + '</small></span><span class="g" style="font-size:13px;font-weight:900;color:#2e1d0e">Lv.' + lv + '</span></div>'; if (nW && nW.wdesc) h += '<div class="rw"><span class="tx"><small style="white-space:normal;line-height:1.5">' + esc(nW.wdesc) + '</small></span></div>';
    /* 武器數值：隨等級成長＋淬火（玩家），NPC 另列固定減傷、抗性 */
    var WK = { p_atk: ['patk', '物理攻擊力'], m_atk: ['matk', '魔法攻擊力'], p_damage_rate: ['pdmg', '物理加成'], m_damage_rate: ['mdmg', '魔法加成'], crit_rate: ['crit', '暴擊率'], crit_damage_rate: ['critdmg', '暴擊傷害'], hp_rate: ['hp', '生命力'], eva_rate: ['eva', '閃避率'], p_reduce_rate: ['pdef', '物理減傷'], m_reduce_rate: ['mdef', '魔法減傷'] };
    RES.forEach(function (r) { WK[r[0] + '_res_rate'] = ['res_' + r[0], r[1] + '抗性'] });
    var pts = [0, 1, 2].map(function (q) { return Array.isArray(wd.pts) ? Math.max(0, wd.pts[q] | 0) : 0 }), ord = [], tot = {};
    function addW(k, v, rate) { if (!k || !WK[k] || !v) return; if (!(k in tot)) { ord.push(k); tot[k] = { v: 0, r: rate } } tot[k].v += v }
    for (var q = 1; q <= 6; q++) { var sk = row['auto_stat_' + q], per = String(row['auto_per_level_' + q] || '').trim(); if (!sk || !per) continue; var pr = /%/.test(per); addW(sk, (parseFloat(per) || 0) * lv / (pr ? 100 : 1), pr) }
    if (!p.npc) for (var u = 1; u <= 3; u++) { var tk = row['temper_stat_' + u]; if (tk && pts[u - 1]) addW(tk, (parseFloat(row['temper_per_point_' + u]) || 0) * pts[u - 1] / 100, true) }
    var wr = ord.map(function (k) { var t = tot[k]; return [WK[k][0], WK[k][1], t.r ? pct(t.v) : Math.round(t.v)] });
    var hd = function (t) { return '<div style="margin:10px 0 4px;font-size:12px;font-weight:900;letter-spacing:.12em;color:#5a3a1a">' + t + '</div>' };
    if (wr.length) h += hd(p.npc ? '武器數值' : '武器數值' + (pts.some(Boolean) ? '（含淬火）' : '')) + gridHtml(wr);
    var fx = p.npcFix || {}, fr = Object.keys(fx).filter(function (k) { return WK[k] && fx[k] }).map(function (k) { return [WK[k][0], WK[k][1], pct(fx[k])] });
    if (fr.length) h += hd('固定加成') + gridHtml(fr);
    h += hd('符文');
    [30, 60, 75].forEach(function (need, i) {
      if (i >= n) { h += '<div class="rw off"><span class="tx"><b>（武器 Lv' + need + ' 解鎖）</b><small>符文 ' + (i + 1) + '</small></span></div>'; return }
      var id = en[i], r = id && R[id];
      if (!r) { h += '<div class="rw off"><span class="tx"><b>未裝符文</b><small>符文 ' + (i + 1) + '</small></span></div>'; return }
      var L = rlv(id), vals = [1, 2, 3, 4].map(function (k) { var lb = r['label_' + k], v = window.RuneVals ? RuneVals.raw(id, L, k - 1) : ''; return lb && v ? esc(lb) + ' ' + esc(v) : '' }).filter(Boolean).join('、');
      var desc = String(r.rune_desc || '').replace(/（數值隨等級提升）/g, '');
      h += '<div class="rw"><img alt="" src="' + C.base + 'icons/runes/' + id + '.png?v=' + (C.v || 1) + '" style="image-rendering:pixelated"><span class="tx"><b style="color:' + esc(r.color || '#2e1d0e') + ';text-shadow:1px 1px 0 rgba(0,0,0,.35)">' + esc(r.rune_name || id) + '</b><small>' + esc(desc) + (vals ? '<br>' + vals : '') + '</small></span><span class="g" style="font-size:13px;font-weight:900;color:#2e1d0e">Lv.' + L + '</span></div>';
    });
    return '<div class="lst" style="max-height:none">' + h + '</div>'
  }
  var TABN = { say: '想說的話', stat: '屬性', skill: '技能', res: '抗性', wpn: '武器', job: '職業', bst: '幻獸' };
  /* 分頁：bar 放按鈕，panel 放內容；onTab(name) 讓呼叫端決定其他區塊（例如想說的話）要不要顯示 */
  function mountTabs(bar, panel, p, names, onTab, alive) {
    var cur = names[0];
    function paint() {
      bar.innerHTML = names.map(function (n) { return '<button type="button" data-t="' + n + '"' + (n === cur ? ' class="on"' : '') + '>' + TABN[n] + '</button>' }).join('');
      if (onTab) onTab(cur);
      if (cur === 'say') { panel.innerHTML = ''; return }
      panel.innerHTML = '<div class="none">讀取中…</div>'; var mine = cur;
      statData().then(function () { if (cur !== mine || (alive && !alive())) return; panel.innerHTML = mine === 'stat' ? gridHtml(combat(p)) + '<div style="margin:10px 0 4px;font-size:12px;font-weight:900;letter-spacing:.12em;color:#5a3a1a;border-top:2px dashed rgba(60,30,10,.35);padding-top:8px">抗性</div>' + gridHtml(resists(p)) : mine === 'res' ? gridHtml(resists(p)) : mine === 'wpn' ? weaponHtml(p) : mine === 'skill' ? skillsHtml(p) : mine === 'bst' ? beastHtml(p) : jobsHtml(p) })
    }
    bar.onclick = function (e) { var b = e.target.closest && e.target.closest('button[data-t]'); if (!b || b.dataset.t === cur) return; cur = b.dataset.t; paint() };
    bar.hidden = false; panel.hidden = false; paint()
  }

  /* ---------- 信件：隊長打贏冒險時，我的分成累積在隊長那邊；每天早上 6 點（台灣時間）後可以領一次 ---------- */
  var SH = null, DAY = 86400000, SIX = 79200000; /* 台灣 06:00 = UTC 22:00 */
  function period(t) { return Math.floor((t - SIX) / DAY) }
  function canClaim(L) { var c = SH && SH.claims && SH.claims[L]; return !c || period(c) < period(Date.now()) }
  function nextSix() { var d = new Date((period(Date.now()) + 1) * DAY + SIX); return (d.getMonth() + 1) + '/' + d.getDate() + ' 06:00' }
  function ready() { return SH ? SH.list.filter(function (x) { return (x.exp || x.stones) && canClaim(x.uid) }) : [] }
  function mailBadge() { var b = document.getElementById('mkMail'); if (!b) return; var n = ready().length; b.querySelector('small').textContent = n ? n : ''; b.classList.toggle('new', n > 0) }
  function mailCount() { API.shares().then(function (r) { SH = r || { list: [], claims: {} }; mailBadge() }, function () { SH = { list: [], claims: {} }; mailBadge() }) }
  function openMail() {
    var win = overlay('pw'), box = win.box, busy = false;
    box.insertAdjacentHTML('beforeend', '<h2>組隊獎勵</h2><p class="mnote" style="margin:0;font-size:12px;color:#5a3a1a;text-align:center">隊長帶你打贏冒險時，你的分成（經驗 10%、鍛造石 5%）會累積在隊長那邊，每天早上 6 點後可以領一次。</p><div class="lst ml"><div class="none">讀取中…</div></div><div class="cmsg"></div><button type="button" class="pbtn mall" hidden>全部領取</button>');
    var lst = box.querySelector('.ml'), msg = box.querySelector('.cmsg'), all = box.querySelector('.mall');
    function paint() {
      var L = (SH && SH.list) || [], R = ready(); all.hidden = R.length < 2;
      if (!L.length) { lst.innerHTML = '<div class="none">目前沒有隊長把你加進隊伍。</div>'; return }
      lst.innerHTML = L.map(function (x) { var has = x.exp || x.stones, ok = has && canClaim(x.uid);
        return '<div class="rw"><span class="tx"><b>' + esc(x.name || '隊長') + ' 那邊的分成' + (x.past ? '（已離隊）' : '') + '</b><small>' + (has ? '經驗 ' + x.exp + '、鍛造石 ' + x.stones : '目前沒有累積') + (has && !ok ? '　（' + nextSix() + ' 後可領）' : '') + '</small></span>' + (ok ? '<button type="button" class="pbtn" data-id="' + esc(x.uid) + '">領取</button>' : '') + '</div>' }).join('')
    }
    function take(ids) {
      if (busy) return; busy = true; msg.textContent = ''; var got = { e: 0, s: 0 }, q = ids.slice();
      (function next() {
        var id = q.shift(), x = SH && SH.list.filter(function (y) { return y.uid === id })[0];
        if (!x) { busy = false; paint(); mailBadge(); if (got.e || got.s) C.toast('領到 經驗 ' + got.e + '、鍛造石 ' + got.s); return }
        API.claim(x.uid).then(function (g) { g = g || { exp: x.exp, stones: x.stones }; got.e += g.exp; got.s += g.stones; var m = me(); if (!C.demo) { m.exp = (m.exp | 0) + g.exp; m.stones = (m.stones | 0) + g.stones } x.exp = 0; x.stones = 0; SH.claims[x.uid] = Date.now(); next() },
          function (e) { busy = false; msg.textContent = '領取失敗' + (e && e.code === 'permission-denied' ? '（今天可能已經領過，或規則尚未更新）' : '，請再試一次'); API.shares().then(function (r) { SH = r; paint(); mailBadge() }) })
      })()
    }
    lst.addEventListener('click', function (e) { var b = e.target.closest('button[data-id]'); if (b) { b.disabled = true; take([b.dataset.id]) } });
    all.addEventListener('click', function () { take(ready().map(function (x) { return x.uid })) });
    /* 進營地時已經讀過一次（信封紅點用）：打開視窗先顯示那份，背景再更新 */
    function load(n) {
      if (SH && n === 0) paint(); else lst.innerHTML = '<div class="none">讀取中…</div>';
      var had = !!SH;
      API.shares().then(function (r) { if (busy) return; SH = r || { list: [], claims: {} }; paint(); mailBadge() }, function (e) {
        if (had && n === 0) return; /* 已經有舊資料顯示著，背景更新失敗就先不打擾 */
        if (n < 1) { setTimeout(function () { load(n + 1) }, 1500); return } /* 第一次失敗先自動再讀一次 */
        var c = e && e.code; lst.innerHTML = '<div class="none">組隊獎勵讀取失敗' + (c === 'permission-denied' ? '（權限尚未開放）' : c === 'timeout' ? '（連線逾時）' : c ? '（' + esc(String(c)) + '）' : '') + '　<button type="button" class="pbtn mre">重新讀取</button></div>';
        lst.querySelector('.mre').addEventListener('click', function () { load(1) })
      })
    }
    load(0);
  }
  /* ---------- 資料（真的 Firebase 或 demo 假資料） ---------- */
  function realAPI() {
    function F(cb) { return new Promise(function (res, rej) { C.withFB(function (FB) { try { res(cb(FB)) } catch (e) { rej(e) } }) }).then(function (x) { return x }) }
    return {
      list: function () { return F(function (FB) { return FB.listPlayers(50) }) },
      get: function (uids) { return F(function (FB) { return FB.getPlayers(uids) }) },
      add: function (u) { return F(function (FB) { return FB.partyAdd(u) }) },
      remove: function (u) { return F(function (FB) { return FB.partyRemove(u) }) },
      leave: function (u) { return F(function (FB) { return FB.partyLeave(u) }) },
      listen: function (cb, er) { var off = null, dead = false; C.withFB(function (FB) { if (!dead) off = FB.chatListen(cb, er) }); return function () { dead = true; if (off) off() } },
      send: function (t, n, j) { return F(function (FB) { return FB.chatSend(t, n, j) }) },
      shares: function () { return F(function (FB) { return FB.shareList() }) },
      claim: function (L) { return F(function (FB) { return FB.shareClaim(L) }) }
    }
  }
  function demoAPI() {
    var msgs = [], subs = [], DL = C.demoList(), DMAIL = [{ uid: 'L1', name: (DL[1] || {}).name || '隊長', exp: 86, stones: 12 }, { uid: 'L2', name: (DL[2] || {}).name || '隊長', exp: 23, stones: 4 }], DCL = { L2: Date.now() };
    ['今天誰要打王？', '我先下班了～', '等等 20 分鐘後開', '欸 阿果升到 3 級了', '剛剛拿到兩顆餅乾'].forEach(function (t, i) { var q = DL[(i + 1) % DL.length]; msgs.push({ id: 'd' + i, uid: q.uid, name: q.name, jobSn: jobSn(q), text: t, at: Date.now() - 900000 + i * 60000 }) });
    function byUid(u) { return DL.filter(function (p) { return p.uid === u })[0] || null }
    return {
      list: function () { return Promise.resolve(DL.slice(1)) },
      get: function (uids) { return Promise.resolve(uids.map(byUid)) },
      add: function (u) { var m = me(); m.party = (m.party || []).concat(u); var o = byUid(u); if (o) o.leaders = (o.leaders || []).concat(m.uid); return Promise.resolve() },
      remove: function (u) { var m = me(); m.party = (m.party || []).filter(function (x) { return x !== u }); return Promise.resolve() },
      leave: function (u) { var m = me(); m.leaders = (m.leaders || []).filter(function (x) { return x !== u }); return Promise.resolve() },
      shares: function () { return Promise.resolve({ list: DMAIL.map(function (x) { return Object.assign({}, x) }), claims: DCL }) },
      claim: function (L) { var g = { exp: 0, stones: 0 }; DMAIL.forEach(function (x) { if (x.uid === L) { g = { exp: x.exp, stones: x.stones }; x.exp = 0; x.stones = 0 } }); DCL[L] = Date.now(); return Promise.resolve(g) },
      listen: function (cb) { subs.push(cb); setTimeout(function () { cb(msgs.slice().reverse()) }, 0); return function () { subs = subs.filter(function (x) { return x !== cb }) } },
      send: function (t, n, j) { msgs.push({ id: 'n' + msgs.length, uid: me().uid, name: n, jobSn: j, text: t, at: Date.now() }); msgs = msgs.slice(-30); subs.forEach(function (f) { f(msgs.slice().reverse()) }); return Promise.resolve() }
    }
  }
  function members(uids) { /* 先用營地裡已經讀到的人，沒有的才去讀 */
    var out = {}, need = [];
    uids.forEach(function (u) { var c = MC[u]; if (c && Date.now() - c.t < 60000) out[u] = c.p; else { var l = C.findLocal(u); if (l && l.name) { out[u] = l; MC[u] = { t: Date.now(), p: l } } else need.push(u) } });
    if (!need.length) return Promise.resolve(uids.map(function (u) { return out[u] || null }));
    return API.get(need).then(function (r) { need.forEach(function (u, i) { if (r[i]) { r[i].uid = u; MC[u] = { t: Date.now(), p: r[i] }; out[u] = r[i] } }); return uids.map(function (u) { return out[u] || null }) })
  }
  function bust(u) { delete MC[u] }

  /* ---------- 視窗 ---------- */
  function overlay(cls, noBgClose) {
    var o = el('div', 'pcard ' + (cls || ''), '<div class="bg"></div><div class="box"><button type="button" class="x" aria-label="關閉">✕</button></div>');
    var box = o.querySelector('.box'), api = { el: o, box: box, onClose: null, close: function () { if (o.parentNode) o.parentNode.removeChild(o); if (api.onClose) api.onClose() } };
    o.querySelector('.x').addEventListener('click', api.close); if (!noBgClose) o.querySelector('.bg').addEventListener('click', api.close);
    document.body.appendChild(o); return api
  }
  function confirmBox(win, msg, okLabel, fn) {
    var c = el('div', 'cf', '<div>' + esc(msg) + '<br><button type="button" class="n">取消</button><button type="button" class="ok">' + esc(okLabel) + '</button></div>');
    win.box.style.position = 'relative'; win.box.appendChild(c);
    c.querySelector('.n').addEventListener('click', function () { c.remove() });
    c.querySelector('.ok').addEventListener('click', function () { c.remove(); fn() })
  }
  function thumb(p) {
    var cv = document.createElement('canvas'); cv.width = 22; cv.height = 24;
    try { var HD = document.createElement('canvas'); HD.width = HD.height = 48; var lk = Object.assign({}, C.look(p), { weapon: null, shield: null, halo: [], breath: false }); g.Doll.draw(HD, lk, 1000); cv.getContext('2d').drawImage(HD, 12, 5, 22, 24, 0, 0, 22, 24) } catch (e) { }
    return cv
  }
  /* 全隊上限 4 人：隊伍裡第 4 位之後的隊員直接移出（照加入順序保留前 3 位） */
  var trimming = null;
  function trimParty() {
    if (trimming) return trimming; var m = me(); if (!m) return Promise.resolve(); var extra = (m.party || []).slice(3); if (!extra.length) return Promise.resolve();
    trimming = extra.reduce(function (pr, u) { return pr.then(function () { return API.remove(u).then(function () { var mm = me(); mm.party = (mm.party || []).filter(function (x) { return x !== u }); bust(u) }) }) }, Promise.resolve())
      .then(function () { syncBtn(); C.toast('全隊上限 4 人，已移出多的 ' + extra.length + ' 位隊員') }, function () { }).then(function () { trimming = null });
    return trimming
  }
  function syncBtn() { var b = document.getElementById('mkParty'); if (b) b.querySelector('small').textContent = Math.min(4, teamN(me())) + ' / 4' }
  function errText(e, what) { var c = e && e.code; return c === 'permission-denied' ? what + '失敗（對方已被 5 人加入，或規則尚未開放）' : c === 'timeout' ? '連線逾時，請檢查網路後再試' : what + '失敗，請稍後再試' }

  /* ----- 我的隊伍 ----- */
  function openParty() {
    var win = overlay('pw'), box = win.box, sel = 0, mem = [], leaders = [], gone = false; win.onClose = function () { gone = true; openWin = null }; openWin = win;
    function load() {
      var m = me(), pu = (m.party || []).slice(0, 3), lu = (m.leaders || []).slice(0, 5);
      return Promise.all([members(pu), members(lu), statData()]).then(function (R) { if (gone) return; mem = R[0]; leaders = R[1]; render() })
    }
    function detail(p, isMe) {
      if (p.npc) return npcDetail(p);
      var d = el('div', 'dtl'), W = wicon(p), idx = isMe ? '' : '<button type="button" class="pbtn" data-a="rm">移出</button>';
      d.innerHTML = '<div class="d1"><span class="nn">' + esc(p.name) + '</span><span class="lv">Lv.' + charLv(p) + '</span>' + (isMe ? '<span class="tg">隊長</span>' : idx) + '</div>' +
        '<div class="tb2"><span><img class="ji" alt="" src="' + jicon(p) + '">' + esc(jobName(p)) + (jobLv(p) >= 50 ? '<span title="職業精通" class="mstar">★</span>' : '') + '<em>Lv.' + jobLv(p) + '</em></span>' +
        '<span>' + (W ? '<img class="si" alt="" src="' + W + '">' : '') + esc(p.wlabel || p.weapon || '—') + '<em>Lv.' + wlv(p) + '</em></span></div>' +
        '<div class="ptabs"></div><div class="pn"></div>';
      p._allies = Math.min(3, (me().party || []).length); /* 在我的隊伍裡：隊友數 = 隊伍人數 − 1 */
      mountTabs(d.querySelector(".ptabs"), d.querySelector('.pn'), p, ['stat', 'skill', 'wpn', 'job', 'bst']);
      var b = d.querySelector('[data-a=rm]'); if (b) b.addEventListener('click', function () {
        confirmBox(win, '要把 ' + p.name + ' 移出隊伍嗎？', '移出', function () {
          API.remove(p.uid).then(function () { var m = me(); m.party = (m.party || []).filter(function (x) { return x !== p.uid }); bust(p.uid); sel = 0; syncBtn(); load(); C.toast('已移出 ' + p.name) }, function (e) { C.toast(errText(e, '移出')) })
        })
      });
      return d
    }
    function npcDetail(p) {
      var d = el('div', 'dtl'), W = wicon(p);
      d.innerHTML = '<div class="d1"><span class="nn">' + esc(p.name) + '</span><span class="lv">Lv.' + charLv(p) + '</span><span class="tg">同伴</span><button type="button" class="pbtn" data-a="rm">移出</button></div>' +
        '<div class="tb2"><span><img class="ji" alt="" src="' + jicon(p) + '">' + esc(jobName(p)) + '</span>' +
        '<span>' + (W ? '<img class="si" alt="" src="' + W + '">' : '') + esc(p.wlabel || p.weapon || '—') + '<em>Lv.' + wlv(p) + '</em></span></div>' +
        '<div class="nbtns"><button type="button" class="pbtn" data-a="nsk">調整技能</button><button type="button" class="pbtn" data-a="nrn">調整符文</button></div>' +
        '<div class="ptabs"></div><div class="pn"></div>';
      p._allies = teamN(me()) - 1;
      mountTabs(d.querySelector('.ptabs'), d.querySelector('.pn'), p, ['stat', 'skill', 'wpn']);
      d.querySelector('[data-a=rm]').addEventListener('click', function () {
        confirmBox(win, '要讓 ' + p.name + ' 離開隊伍嗎？（之後可以再從「＋」放回來）', '移出', function () {
          var m = me(), arr = (m.npcParty || []).filter(function (x) { return x !== p.npc });
          npcSave({ npcParty: arr }).then(function () { m.npcParty = arr; sel = 0; syncBtn(); render(); C.toast(p.name + ' 離開了隊伍') }, function (e) { C.toast(errText(e, '移出')) })
        })
      });
      d.querySelector('[data-a=nsk]').addEventListener('click', function () { openNpcSkills(p, function () { render() }) });
      d.querySelector('[data-a=nrn]').addEventListener('click', function () { openNpcRunes(p, function () { render() }) });
      return d
    }
    function render() {
      var m = me(), nps = npcMembers(m); box.innerHTML = '<button type="button" class="x" aria-label="關閉">✕</button><h2>我的隊伍　' + Math.min(4, teamN(m)) + ' / 4</h2>';
      box.querySelector('.x').addEventListener('click', win.close);
      var row = el('div', 'rowp'), ppl = [m].concat(nps).concat(mem.map(function (p, i) { return p || { uid: (m.party || [])[i], name: '（讀取失敗）' } }));
      for (var i = 0; i < 4; i++) {
        if (i < ppl.length) { (function (i) { var p = ppl[i], b = el('button', 'pt' + (i === 0 ? ' me' : '') + (i === sel ? ' sel' : '')); b.type = 'button'; b.appendChild(thumb(p)); b.appendChild(el('i', null, esc(p.name))); b.addEventListener('click', function () { sel = i; render() }); row.appendChild(b) })(i) }
        else { var e = el('button', 'pt em', '<span>＋</span><i>空位</i>'); e.type = 'button'; e.setAttribute('aria-label', '加入隊員'); e.addEventListener('click', function () { openPicker(win, function () { load() }) }); row.appendChild(e) }
      }
      box.appendChild(row); box.appendChild(el('div', 'pnote', '全隊最多 4 人（含隊長）。同行隊友可分得戰鬥所得 10% 經驗、5% 鍛造石，每天 06:00 發放')); if (sel >= ppl.length) sel = 0; box.appendChild(detail(ppl[sel], sel === 0));
      if (sel === 0) {
        box.appendChild(el('h3', null, '我被加入的隊伍'));
        var lst = el('div', 'lst'); var lu = (m.leaders || []);
        if (!lu.length) lst.appendChild(el('div', 'none', '目前沒有人把你放入隊伍'));
        leaders.forEach(function (p, i) {
          var q = p || { uid: lu[i], name: '（讀取失敗）', jobSn: 'job01' }, r = el('div', 'rw', '<img alt="" src="' + jicon(q) + '"><span class="tx"><b>' + esc(q.name) + '</b></span><span class="g">的隊伍</span><button type="button">退出</button>');
          r.querySelector('button').addEventListener('click', function () {
            confirmBox(win, '要從 ' + q.name + ' 的隊伍中退出嗎？', '退出', function () {
              API.leave(q.uid).then(function () { var mm = me(); mm.leaders = (mm.leaders || []).filter(function (x) { return x !== q.uid }); bust(q.uid); load(); C.toast('已退出 ' + q.name + ' 的隊伍') }, function (e) { C.toast(errText(e, '退出')) })
            })
          }); lst.appendChild(r)
        });
        box.appendChild(lst)
      }
    }
    box.insertAdjacentHTML('beforeend', '<div class="none" style="text-align:center">讀取中…</div>');
    trimParty().then(load).catch(function () { if (!gone) { box.innerHTML = '<button type="button" class="x">✕</button><div class="none">讀取失敗，請稍後再試</div>'; box.querySelector('.x').addEventListener('click', win.close) } })
  }

  /* ----- NPC：調整技能（戰鬥 4 格、反應、被動依人物等級開放）----- */
  /* 技能說明（跟事典、技能書同一套文字）：戰鬥技能另外附冷卻、SP */
  function skTxt(id) { var r = STAT.row && STAT.row[id]; if (!r) return ''; var t = '';
    try { if (g.SkillDesc) { var o = SkillDesc.fromRow(r), e = SkillDesc.fromEff(STAT.effA[id]); t = SkillDesc.text(o, e.st, e.hl, function (n) { return STAT.std[n] || '' }) } } catch (err) { t = '' }
    if (!t || t === '。') t = r.skill_desc || ''; if (r.kind === 'combat') { var cd = parseInt(r.cost, 10) || 0; t += '（' + (cd ? '冷卻 ' + cd + ' 回合' : '無冷卻') + '・SP ' + (parseInt(r.sp, 10) || 0) + '）' } return t }
  function openNpcSkills(p, done) {
    statData().then(function () {
      var K = STAT.sk || {}, n = NPC.get(p.npc), m = me(), lv = charLv(p), sv = p.skills || {}, win = overlay('pw'), box = win.box;
      var mine = n.skills.filter(function (x) { return lv >= x.lv && K[x.id] }), byK = function (kind, g2) { return mine.filter(function (x) { return (K[x.id].kind || '') === kind && (!g2 || g2(x)) }) };
      function opt(list, cur, none) { return (none ? '<option value="">' + none + '</option>' : '') + list.map(function (x) { return '<option value="' + x.id + '"' + (x.id === cur ? ' selected' : '') + '>' + esc(K[x.id].n) + (x.g && x.g !== '被動' && x.g !== '反應' ? '（' + esc(x.g) + '）' : '') + '</option>' }).join('') }
      var QB = '<button type="button" class="nq" aria-label="技能說明">?</button>', DD = '<div class="ndesc" hidden></div>';
      var cb = byK('combat'), re = byK('reaction'), pa = byK('passive'), h = '<h2>' + esc(n.name) + '的技能</h2><div class="pnote">技能依人物等級自動學會；自動戰鬥時從第 1 格往下找：條件不符、冷卻中或 SP 不夠就換下一格，都放不出來才普通攻擊</div><div class="nse">';
      var cnd = Array.isArray(sv.cond) ? sv.cond : [], condSel = function (i, id) { var k = K[id]; if (!k || !g.AutoCond) return ''; var sk0 = { ty: k.ty }, cv = cnd[i] || AutoCond.def(sk0); return '<label class="ncond"><span>　條件</span><select data-q="' + i + '">' + AutoCond.opts(sk0).map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === cv ? ' selected' : '') + '>' + o[1] + '</option>' }).join('') + '</select></label>' };
      var ids = cb.map(function (x) { return x.id }); h += AutoSkill.bar(ids) + '<div class="pnote">快速設定主動技能和使用條件，設定完成後請按「儲存」。按住 ☰ 可以上下拖拉調整順序。</div><div class="nds">';
      for (var i = 0; i < 6; i++) { var ci = (sv.combat || [])[i] || 'atk'; h += '<div class="ndi"><label><button type="button" class="nh" aria-label="第 ' + (i + 1) + ' 格，按住上下拖拉（鍵盤 ↑↓）">☰</button><span>戰鬥 ' + (i + 1) + '</span><select data-c="' + i + '"><option value="atk"' + (ci === 'atk' ? ' selected' : '') + '>（空）</option>' + opt(cb, ci) + '</select>' + QB + '</label>' + DD + '<div data-qw="' + i + '">' + (ci !== 'atk' ? condSel(i, ci) : '') + '</div></div>' }
      h += '</div>';
      h += '<label><span>反應</span><select data-r="1">' + opt(re, sv.reaction, '（不放）') + '</select>' + QB + '</label>' + DD;
      for (var q = 0; q < 4; q++) h += lv >= PSLOT[q] ? '<label><span>被動 ' + (q + 1) + '</span><select data-p="' + q + '">' + opt(pa, (sv.passive || [])[q], '（不放）') + '</select>' + QB + '</label>' + DD : '<div class="off">被動 ' + (q + 1) + '：人物 Lv' + PSLOT[q] + ' 解鎖</div>';
      var nm0 = (n.mst || []).map(function (q) { var r = (STAT.mst || {})[q.id]; if (!r) return ''; var ok = lv >= q.lv; return '<div class="rw' + (ok ? '' : ' off') + '"><span class="tx"><b>' + (ok ? '★ ' : '') + esc(r.talent_name || '') + '</b><small style="white-space:normal;line-height:1.5">' + esc(r.talent_desc || '') + '</small></span><span class="g">' + (ok ? '已習得' : '人物 Lv' + q.lv) + '</span></div>' }).join('');
      if (nm0) h += '<div class="pnote" style="margin-top:10px"><b>專屬精通</b>：人物到達指定等級自動生效，不佔被動欄</div>' + nm0;
      h += '</div><div class="cmsg"></div><div class="nsv"><button type="button" class="pbtn" data-a="rs">還原</button><button type="button" class="pbtn" data-a="sv">儲存</button></div>';
      box.insertAdjacentHTML('beforeend', h); var msg = box.querySelector('.cmsg');
      /* 戰鬥 6 格：讀出、寫回（一鍵配置、拖拉、還原共用） */
      var getC = function () { var c = [0, 1, 2, 3, 4, 5].map(function (i) { return box.querySelector('[data-c="' + i + '"]').value || 'atk' }); return { combat: c, cond: c.map(function (id, i) { var e = box.querySelector('[data-q="' + i + '"]'); return id !== 'atk' && e ? e.value : '' }) } };
      var setC = function (o) { for (var i = 0; i < 6; i++) { var se = box.querySelector('[data-c="' + i + '"]'); se.value = o.combat[i] || 'atk'; if (se.selectedIndex < 0) se.value = 'atk'; cnd[i] = o.cond[i] || ''; box.querySelector('[data-qw="' + i + '"]').innerHTML = se.value !== 'atk' ? condSel(i, se.value) : ''; dsc(se.closest('label')) } msg.textContent = '' };
      var ini = getC();
      box.querySelectorAll('[data-a=skauto]').forEach(function (b) { b.addEventListener('click', function () { var md = b.getAttribute('data-v'), a = {}; combat(p).forEach(function (r) { if (a[r[0]] == null) a[r[0]] = parseFloat(String(r[2]).replace(/,/g, '')) || 0 }); setC(AutoSkill.build(md, ids, { patk: a.patk, matk: a.matk })); C.toast(AutoSkill.msg(md)) }) });
      DragSort.bind(box, { box: '.nds', item: '.ndi', handle: '.nh', onMove: function (f, t) { var o = getC(); setC({ combat: DragSort.mv(o.combat, f, t), cond: DragSort.mv(o.cond, f, t) }) } });
      box.querySelector('[data-a=rs]').addEventListener('click', function () { setC(ini) });
      /* ? 按鈕：在下面展開目前選的技能說明；換技能時跟著更新 */
      var dsc = function (lb) { var se = lb.querySelector('select'), dv = lb.nextElementSibling, v = se ? se.value : ''; if (!dv || !dv.classList.contains('ndesc')) return; dv.textContent = !v || v === 'atk' ? '（這格沒放技能）' : skTxt(v) || '（沒有說明）' };
      box.querySelectorAll('.nq').forEach(function (b) { var lb = b.closest('label'); b.addEventListener('click', function (ev) { ev.preventDefault(); var dv = lb.nextElementSibling; dv.hidden = !dv.hidden; b.classList.toggle('on', !dv.hidden); if (!dv.hidden) dsc(lb) }); lb.querySelector('select').addEventListener('change', function () { if (!lb.nextElementSibling.hidden) dsc(lb) }) });
      box.querySelectorAll('select[data-c]').forEach(function (se) { se.addEventListener('change', function () { var i = +se.getAttribute('data-c'); cnd[i] = ''; box.querySelector('[data-qw="' + i + '"]').innerHTML = se.value !== 'atk' ? condSel(i, se.value) : '' }) });
      box.querySelector('[data-a=sv]').addEventListener('click', function () {
        var cq = getC(), c = cq.combat, q = cq.cond, r = box.querySelector('[data-r]').value || '', ps = [0, 1, 2, 3].map(function (i) { var e = box.querySelector('[data-p="' + i + '"]'); return e ? e.value || '' : '' });
        var dc = c.filter(function (x) { return x !== 'atk' }), dp = ps.filter(Boolean);
        if (dc.length !== dc.filter(function (x, i) { return dc.indexOf(x) === i }).length || dp.length !== dp.filter(function (x, i) { return dp.indexOf(x) === i }).length) { msg.textContent = '同一個技能不能放兩格'; return }
        var obj = { combat: c, cond: q, reaction: r, passive: ps }, f = {}; f['npcs.' + p.npc + '.skills'] = obj; this.disabled = true; var bt = this;
        npcSave(f).then(function () { m.npcs = Object.assign({}, m.npcs || {}); m.npcs[p.npc] = Object.assign({}, m.npcs[p.npc] || {}, { skills: obj }); win.close(); C.toast('已儲存 ' + n.name + ' 的技能'); done && done() }, function (e) { bt.disabled = false; msg.textContent = errText(e, '儲存') })
      })
    })
  }
  /* ----- NPC：調整符文（武器 Lv30／60／75 各一格，用自己的符文等級；符文池：weapon_rune.csv 有這位同伴專屬的列（weapon_u_sn = npc 編號）就用專屬的，否則照武器種類）----- */
  var WRUNE = null;
  function openNpcRunes(p, done) {
    Promise.all([statData(), WRUNE ? WRUNE : C.getCSV('weapon_rune.csv').then(function (r) { WRUNE = r; return r }).catch(function () { return [] })]).then(function (R2) {
      var m = me(), n = NPC.get(p.npc), ws = wsn(p), lv = wlv(p), rowsN = (R2[1] || []).filter(function (r) { return r.weapon_u_sn === p.npc }), rows = rowsN.length ? rowsN : (R2[1] || []).filter(function (r) { return r.weapon_u_sn === ws }), RI = {};
      ((STAT && STAT.rune) || []).forEach(function (r) { if (r && r.u_sn) RI[r.u_sn] = r });
      var rlv = function (id) { return g.RuneVals ? RuneVals.levelOf((m.rs || {})[id]) : 1 }, cur = ((NPC.cfg(m, p.npc).ench) || []).slice(), need = [30, 60, 75];
      var win = overlay('pw'), box = win.box, h = '<h2>' + esc(n.name) + '的符文</h2><div class="pnote">武器 Lv' + lv + '（等於人物等級，最高 ' + n.wmax + '）；用你的符文等級，Lv1 以上才能裝</div><div class="nse">';
      need.forEach(function (nd, i) {
        var tier = rows.filter(function (r) { return (parseInt(r.tier, 10) || 0) === i + 1 })[0] || {}, ids = [1, 2, 3].map(function (k) { return tier['rune_' + k] }).filter(Boolean);
        if (lv < nd) { h += '<div class="off">符文 ' + (i + 1) + '：武器 Lv' + nd + ' 解鎖</div>'; return }
        h += '<label><span>符文 ' + (i + 1) + '</span><select data-t="' + i + '"><option value="">（不裝）</option>' + ids.map(function (id) { var ok = rlv(id) >= 1; return '<option value="' + id + '"' + (cur[i] === id ? ' selected' : '') + (ok ? '' : ' disabled') + '>' + esc((RI[id] && RI[id].rune_name) || id) + (ok ? '　Lv' + rlv(id) : '（尚未擁有）') + '</option>' }).join('') + '</select></label>'
      });
      h += '</div><div class="cmsg"></div><div class="nsv"><button type="button" class="pbtn" data-a="sv">儲存</button></div>';
      box.insertAdjacentHTML('beforeend', h); var msg = box.querySelector('.cmsg');
      box.querySelector('[data-a=sv]').addEventListener('click', function () {
        var arr = need.map(function (nd, i) { var e = box.querySelector('[data-t="' + i + '"]'); return e ? e.value || '' : '' }), f = {}; f['npcs.' + p.npc + '.ench'] = arr; this.disabled = true; var bt = this;
        npcSave(f).then(function () { m.npcs = Object.assign({}, m.npcs || {}); m.npcs[p.npc] = Object.assign({}, m.npcs[p.npc] || {}, { ench: arr }); win.close(); C.toast('已儲存 ' + n.name + ' 的符文'); done && done() }, function (e) { bt.disabled = false; msg.textContent = errText(e, '儲存') })
      })
    })
  }

  /* ----- 選隊員 ----- */
  function openPicker(parent, done) {
    var win = overlay('pw'), box = win.box, m = me(); box.insertAdjacentHTML('beforeend', '<h2>選擇隊員</h2><div class="pkt"><button type="button" class="on" data-k="p">玩家</button><button type="button" data-k="n">NPC</button></div><h3>依上線時間排列</h3><div class="lst"><div class="none">讀取中…</div></div>');
    var tabs = box.querySelector('.pkt'), h3 = box.querySelector('h3'), plist = null;
    tabs.addEventListener('click', function (e) { var b = e.target.closest('button[data-k]'); if (!b) return; [].forEach.call(tabs.children, function (x) { x.classList.toggle('on', x === b) }); if (b.dataset.k === 'n') npcs(); else { h3.hidden = false; if (plist) { var l = box.querySelector('.lst'); l.innerHTML = ''; plist.forEach(function (r) { l.appendChild(r) }) } } });
    function npcs() {
      h3.hidden = true; var lst = box.querySelector('.lst'); lst.innerHTML = '';
      var L = g.NPC ? NPC.list().filter(function (n) { return n.battle && NPC.on(m, n.id) }) : [];
      if (!L.length) { lst.appendChild(el('div', 'none', '推進劇情可以結識更多同伴')); return }
      L.forEach(function (n) {
        var aw = NPC.away && NPC.away(m, n.id), inP = !aw && (m.npcParty || []).indexOf(n.id) >= 0, r = el('div', 'rw' + (inP || aw ? ' off' : ''), '<img alt="" src="' + snIcon(n.id) + '"><span class="tx"><b>' + esc(n.name) + '</b><small>Lv.' + NPC.heroLv(m) + '　' + esc(n.job) + '・同伴</small></span>' + (aw ? '<span class="g">離隊中</span>' : inP ? '<span class="g">已在隊伍中</span>' : '<button type="button">放入</button>'));/* 劇情中離隊的同伴：看得到但不能放入 */
        var b = r.querySelector('button'); if (b) b.addEventListener('click', function () {
          if (teamN(m) >= 4) { C.toast('隊伍已滿（全隊最多 4 人）'); return } b.disabled = true; var arr = (m.npcParty || []).filter(function (x) { return !(NPC.away && NPC.away(m, x)) }).concat(n.id);/* 離隊中的同伴順便從名單拿掉，免得超過人數上限 */
          npcSave({ npcParty: arr }).then(function () { m.npcParty = arr; syncBtn(); win.close(); C.toast('已把 ' + n.name + ' 放入隊伍'); done() }, function (e) { b.disabled = false; C.toast(errText(e, '放入')) })
        }); lst.appendChild(r)
      })
    }
    API.list().then(function (all) {
      var lst = box.querySelector('.lst'); lst.innerHTML = '';
      all.filter(function (p) { return p.uid !== m.uid && !p.disabled }).forEach(function (p) {
        var inP = (m.party || []).indexOf(p.uid) >= 0, full = !inP && (p.leaders || []).length >= 5, why = inP ? '已在隊伍中' : full ? '已被 5 人加入' : '';
        var r = el('div', 'rw' + (why ? ' off' : ''), '<img alt="" src="' + jicon(p) + '"><span class="tx"><b>' + esc(p.name) + '</b><small>Lv.' + charLv(p) + '　' + esc(jobName(p)) + '・' + (p.lastSeen ? ago(tms(p.lastSeen)) : '—') + '</small></span>' + (why ? '<span class="g">' + why + '</span>' : '<button type="button">放入</button>'));
        var b = r.querySelector('button'); if (b) b.addEventListener('click', function () {
          if (teamN(m) >= 4) { C.toast('隊伍已滿（全隊最多 4 人）'); return } b.disabled = true;
          API.add(p.uid).then(function () { m.party = (m.party || []).concat(p.uid); p.leaders = (p.leaders || []).concat(m.uid); bust(p.uid); syncBtn(); win.close(); C.toast('已把 ' + p.name + ' 放入隊伍'); done() }, function (e) { b.disabled = false; C.toast(errText(e, '放入')) })
        }); lst.appendChild(r)
      });
      if (!lst.children.length) lst.appendChild(el('div', 'none', '目前沒有其他玩家'));
      plist = [].slice.call(lst.children); if (tabs.querySelector('.on').dataset.k === 'n') npcs()
    }, function () { box.querySelector('.lst').innerHTML = '<div class="none">讀取失敗，請稍後再試</div>' })
  }

  /* ----- 聊天 ----- */
  function openChat() {
    var win = overlay('pw'), box = win.box, m = me(), tick = null, off = null;
    box.insertAdjacentHTML('beforeend', '<h2>營地聊天</h2><div class="chat"><div class="e">讀取中…</div></div><div class="cin"><input maxlength="50" placeholder="最多 50 字"><button type="button">送出</button></div><div class="cmsg"></div><h3 style="text-align:center;margin:2px 0 0">只保留最近 30 則</h3>');
    var list = box.querySelector('.chat'), inp = box.querySelector('input'), btn = box.querySelector('.cin button'), msg = box.querySelector('.cmsg');
    function left() { var t = tms(m.chatAt); return t ? Math.max(0, Math.ceil((t + CHAT_GAP - Date.now()) / 1000)) : 0 }
    function paintBtn() { var s = left(); btn.disabled = s > 0; btn.textContent = s > 0 ? '還要 ' + s + ' 秒' : '送出' }
    tick = setInterval(paintBtn, 1000); paintBtn();
    off = API.listen(function (arr) {
      var atBottom = list.scrollTop + list.clientHeight >= list.scrollHeight - 30; list.innerHTML = '';
      arr.slice().reverse().forEach(function (c) { list.appendChild(el('div', null, '<img alt="" src="' + snIcon(c.jobSn) + '"><span><b>' + esc(c.name) + '</b>　' + esc(c.text) + '</span>')) });
      if (!arr.length) list.appendChild(el('div', 'e', '還沒有人說話'));
      if (atBottom || true) list.scrollTop = list.scrollHeight
    }, function (e) { list.innerHTML = '<div class="e">聊天讀取失敗' + (e && e.code === 'permission-denied' ? '（權限尚未開放）' : '') + '</div>' });
    function send() {
      var t = inp.value.replace(/\s+/g, ' ').trim().slice(0, 50); if (!t || left() > 0) return; btn.disabled = true; msg.textContent = '';
      API.send(t, m.name, jobSn(m)).then(function () { m.chatAt = Date.now(); inp.value = ''; paintBtn() }, function (e) { msg.textContent = e && e.code === 'permission-denied' ? '送出失敗（發言間隔 2 分鐘，或權限尚未開放）' : e && e.code === 'timeout' ? '連線逾時，請再試一次' : '送出失敗，請稍後再試'; paintBtn() })
    }
    btn.addEventListener('click', send); inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); send() } });
    win.onClose = function () { clearInterval(tick); if (off) off() };
    g.addEventListener('pagehide', function () { if (off) off() })
  }

  /* ----- 別人卡片裡的「他的隊伍」 ----- */
  function fillTeam(box, p, alive) {
    box.hidden = false; var uids = (p.party || []).slice(0, 3);
    box.innerHTML = '<h3>' + (p.uid === me().uid ? '我的隊伍' : '他的隊伍') + '</h3>' + (uids.length ? '<div class="none">讀取中…</div>' : '<div class="none">尚無隊員</div>');
    if (!uids.length) return;
    members(uids).then(function (r) { if (!alive()) return; box.innerHTML = '<h3>' + (p.uid === me().uid ? '我的隊伍' : '他的隊伍') + '</h3>' + r.map(function (q) { return q ? '<div class="m"><img alt="" src="' + jicon(q) + '">' + esc(q.name) + '</div>' : '' }).join('') },
      function () { if (alive()) box.innerHTML = '<h3>他的隊伍</h3><div class="none">讀取失敗</div>' })
  }

  g.Party = {
    init: function (ctx) {
      C = ctx; API = ctx.demo ? demoAPI() : realAPI();
      var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
      var host = document.getElementById('mkHost'); if (!host) return;
      host.addEventListener('click', function (e) { e.stopPropagation() }); host.innerHTML = '<div class="mk"><button type="button" class="mb" id="mkChat">聊天</button><button type="button" class="mb" id="mkParty">隊伍 <small></small></button><button type="button" class="mb" id="mkMail">組隊獎勵 <small></small></button></div>';
      document.getElementById('mkChat').addEventListener('click', openChat); document.getElementById('mkParty').addEventListener('click', openParty); document.getElementById('mkMail').addEventListener('click', openMail); syncBtn(); mailCount(); trimParty()
    },
    fillTeam: fillTeam, mountTabs: mountTabs, jobName: jobName, jobLv: jobLv, charLv: charLv, npcMembers: npcMembers
  };
})(window);
