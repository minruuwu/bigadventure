/* 正式戰鬥引擎：純計算，不碰畫面。
   BattleEngine.prepare(csv) 把各張表整理成查詢用的資料；
   BattleEngine.player(p, D, opt) / BattleEngine.monster(row, stage, D) 建立參戰單位；
   BattleEngine.run(players, monsters, D) 回傳 {ev, res, rounds}，ev 是逐行的戰報與動畫事件。
   規則依設計文件：狀態持續 = 持有者接下來 N 次行動；持續傷害／回復在每次行動開始時結算（昏睡中也算）；
   同來源重複施加刷新、不同來源各自獨立；控制對 Boss 機率減半；多段每下各自判定命中與暴擊；混合傷害只判定一次。 */
(function (root) {
  'use strict';
  var RND = Math.random;
  var VJ = { atk: 0.04, res: 0.02, red: 0.02, cd: 0.3, dmg: 0.01, aOut: 0.15, aRed: 0.15, aRes: 0.3 }, VJN = { holy: '聖裁型態', sin: '斷罪型態', div: '神罰型態' }; /* 罪罰聖誡 */
  var ELS = ['fire', 'frost', 'lightning', 'wind', 'nature', 'light', 'dark'];
  var ELN = { fire: '火焰', frost: '冰霜', lightning: '雷電', wind: '疾風', nature: '自然', light: '光明', dark: '黑暗' };
  var CONTROL = { stun: 1, sleep: 1, confuse: 1, seal: 1, petrify: 1, charm: 1, banish: 1, nightmare: 1, mad: 1 };
  var ORB = { fire: '火精共鳴', frost: '冰精共鳴', lightning: '雷精共鳴', wind: '風精共鳴' }, EL4 = ['fire', 'frost', 'lightning', 'wind'], ELST = { fire: '燃燒', frost: '霜凍', lightning: '雷滯', wind: '風化' }; /* 魔導精靈使：四屬精靈共鳴光球、四屬隨機（rand4）、各屬性對應的附帶狀態 */
  var CCB = { stun: 1, sleep: 1, confuse: 1, charm: 1, petrify: 1, fear: 1, nightmare: 1, mad: 1 }; /* 無畏（cc_block）擋得住的控制：暈眩／麻痺／凍結、睡眠、混亂、魅惑、石化、恐懼、噩夢、瘋狂；封禁、放逐、被吞噬不擋 */
  var NOBOSS = { charm: 1, swallow: 1 }; /* 放逐對王有效：機率照控制類減半，而且只放逐 1 回合（見 applyStatus） */
  var PSLOT = [1, 30, 60, 90];
  var MAXR = 30;

  function num(x) { var v = parseFloat(String(x == null ? '' : x).replace('%', '')); return isNaN(v) ? 0 : v }
  function pn(x) { var s = String(x == null ? '' : x); return /%/.test(s) ? num(s) / 100 : num(s) }
  function rnd(a, b) { return a + Math.floor(RND() * (b - a + 1)) }
  function pickOne(a) { return a[Math.floor(RND() * a.length)] }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x }

  /* ---------- 資料整理 ---------- */
  function prepare(c) {
    var D = { SK: {}, EFF: {}, STS: {}, attr: {}, grow: {}, wpn: {}, pet: {}, mon: {}, stage: [] };
    (c.skill_info || []).forEach(function (r) {
      if (!r.skill_id) return;
      var parts = [];
      if (r.part1_dmg) parts.push({ d: r.part1_dmg, e: r.part1_element || '', r: num(r.part1_ratio) });
      if (r.part2_dmg) parts.push({ d: r.part2_dmg, e: r.part2_element || '', r: num(r.part2_ratio) });
      if (r.part3_dmg) parts.push({ d: r.part3_dmg, e: r.part3_element || '', r: num(r.part3_ratio) });
      if (r.part4_dmg) parts.push({ d: r.part4_dmg, e: r.part4_element || '', r: num(r.part4_ratio) }); /* 精靈真儀：四段 */
      D.SK[r.skill_id] = { id: r.skill_id, n: r.skill_name, j: r.job, lv: parseInt(r.job_level, 10) || 0, kind: r.kind, t: r.target, p: r.pick, ty: r.type,
        cr: num(r.extra_crit_rate), cd: num(r.extra_crit_damage), parts: parts, rand4: parts.some(function (x) { return x.e === 'rand4' }) /* 每一下隨機冰火雷風（混沌風暴） */, vfx: r.vfx || '', hits: parseInt(r.hits, 10) || 1, gb: parseInt(r.guard_break, 10) || 0 /* 這招對每個目標總共扣幾層防盾（0 = 一段一層） */, gp: r.guard_pierce === '1' /* 無視防盾減傷 */, sure: r.sure_hit === '1', ds: r.skill_desc || '', raw: r /* 原始欄位（戰棋讀 range / area / area_size / cost） */ };
    });
    D.SK.atk = { id: 'atk', n: '普通攻擊', kind: 'combat', t: 'enemy_single', p: 'random', ty: 'damage', cr: 0, cd: 0, parts: [{ d: 'p', e: '', r: 1 }], vfx: '', hits: 1, atk: true, sp: 0, cdN: 0 };
    var ATKM = D.ATKM = {}; Object.keys(D.SK.atk).forEach(function (k) { ATKM[k] = D.SK.atk[k] }); ATKM.parts = [{ d: 'm', e: '', r: 0.6 }]; /* 杖、書的普通攻擊 */
    /* SP 消耗：skill_info 的 sp 欄有填就用；空白 = 單體 1、群體（enemy_all／ally_all／ally_others）2。冷卻 = cost 欄（自己的行動次數） */
    Object.keys(D.SK).forEach(function (id) { var k = D.SK[id]; if (id === 'atk') return; var raw = k.raw || {}, v = String(raw.sp == null ? '' : raw.sp).trim();
      k.sp = v !== '' ? Math.max(0, parseInt(v, 10) || 0) : (/_all$/.test(k.t || '') || k.t === 'ally_others' ? 2 : 1); k.cdN = Math.max(0, parseInt(raw.cost, 10) || 0); if (k.kind === 'ultimate') { k.sp = 0; k.cdN = 0 } /* 奧義：改用奧義值（集滿 100），不吃 SP、沒有冷卻 */ });
    (c.skill_effect || []).forEach(function (r) { if (r.skill_id) (D.EFF[r.skill_id] = D.EFF[r.skill_id] || []).push(r) });
    var last = null;
    (c.status_info || []).forEach(function (r) {
      var n = r.status_name || last; if (!n) return; last = n;
      var s = D.STS[n] || (D.STS[n] = { n: n, pol: r.polarity || 'buff', rows: [], d: '' });
      if (r.polarity) s.pol = r.polarity; if (r.status_desc && !s.d) s.d = r.status_desc;
      if (r.effect) s.rows.push({ k: r.effect, v: num(r.value), base: r.base || '', el: r.element || '', dt: r.dmg_type || '' });
    });
    (c.job_attribute || []).forEach(function (r) { if (r.u_sn) D.attr[r.u_sn] = r });
    (c.job_level_up || []).forEach(function (r) { if (r.u_sn) D.grow[r.u_sn] = r });
    (c.weapon_info || []).forEach(function (r) { if (r.u_sn) D.wpn[r.u_sn] = r });
    (c.pet_info || []).forEach(function (r) { if (r.pet_id) D.pet[r.pet_id] = { stat: r.bonus_stat, per: pn(r.bonus_per_level) } });
    (c.monster_info || []).forEach(function (r) { if (r.monster_id) D.mon[r.monster_id] = r });
    (c.stage_info || []).forEach(function (r) { if (r.area_id) D.stage.push(r) });
    /* 職業精通（job_mastery.csv）：職業 50 級後的永久天賦 */
    D.MST = {}; (c.job_mastery || []).forEach(function (r) { if (r.job_sn && r.kind) D.MST[r.job_sn] = r });
    D.wbyname = {}; Object.keys(D.wpn).forEach(function (k) { D.wbyname[D.wpn[k].weapon_name] = k });
    /* 符文數值：rune_info.csv 的 value_1～3（有 % 的換成小數，純數字照原樣，文字不算）；空的就用程式內的預設值 */
    /* 符文等級表 rune_level.csv：D.RVL[符文][等級] = [v1, v2, v3, v4]；有這張表時，符文要 Lv1 以上才生效（等級看玩家資料 rs 的碎片數） */
    D.RVL = null; if (c.rune_level && c.rune_level.length) { D.RVL = {}; c.rune_level.forEach(function (r) { if (!r.u_sn) return; var L = parseInt(r.level, 10) || 0; (D.RVL[r.u_sn] = D.RVL[r.u_sn] || {})[L] = [r.value_1, r.value_2, r.value_3, r.value_4].map(function (x) { var t = String(x == null ? '' : x).trim(); return /^-?[\d.]+%?$/.test(t) ? pn(t) : null }) }) }
    D.RV = {}; (c.rune_info || []).forEach(function (r) { if (r.u_sn) D.RV[r.u_sn] = [r.value_1, r.value_2, r.value_3].map(function (x) { var t = String(x == null ? '' : x).trim(); return /^-?[\d.]+%?$/.test(t) ? pn(t) : null }) });
    return D;
  }
  /* 符文數值：o = 持有者（單位，讀 o.rlv）、等級對照表（{符文: 等級}）或等級數字；有等級表就讀該等級，沒有就讀 rune_info 的 value 欄 */
  function RV(D, id, k, dflt, o) {
    var lv = typeof o === 'number' ? o : o && o.rlv ? o.rlv[id] : o && typeof o === 'object' ? o[id] : 0;
    if (D && D.RVL && lv) { var t = D.RVL[id] && D.RVL[id][lv], x = t ? t[k] : null; if (x != null && !isNaN(x)) return x; if (t) return dflt }
    var a = D && D.RV && D.RV[id], v = a ? a[k] : null; return v == null || isNaN(v) ? dflt : v }
  /* 碎片 → 等級：每級所需 1,2,3,5,8,12,18,25,35,50（累計 159 片 = Lv10） */
  var RNEED = [1, 2, 3, 5, 8, 12, 18, 25, 35, 50];
  function runeLv(n) { n = n | 0; var L = 0, c = 0; for (var i = 0; i < RNEED.length; i++) { c += RNEED[i]; if (n >= c) L = i + 1; else break } return L }
  function runeLevels(p) { var rs = (p && p.rs) || {}, o = {}; Object.keys(rs).forEach(function (k) { o[k] = runeLv(rs[k]) }); return o }
  function stageRow(D, area, l) { var x = null; D.stage.forEach(function (r) { if (r.area_id === area && (parseInt(r.stage, 10) || 0) === l) x = r }); return x }

  /* ---------- 建立玩家單位（算法跟角色頁、營地一致） ---------- */
  function jobSn(p) { return p.jobSn || ('job' + ('0' + ((p.job | 0) + 1)).slice(-2)) }
  function learned(p, sk) { if (p && p.npcLearn) return !!sk && (sk.id === 'atk' || (p.npcLearn[sk.id] != null && (p.lv | 0) >= p.npcLearn[sk.id])); /* NPC：依人物等級學會（npc_info 的 skills） */ var jl = p.jobLv || {}; return !!sk && (sk.id === 'atk' || (/^job\d+$/.test(sk.j || '') && (jl[sk.j] | 0) >= sk.lv)) }
  function setJobs(p) { var main = p.jobSn || ('job' + ('0' + ((p.job | 0) + 1)).slice(-2)), x = p.skills && p.skills.extra, ex = Array.isArray(x) ? x : (typeof x === 'string' && x ? [x] : []); return [main].concat(ex.slice(0, 2)) }
  /* ---------- 幻獸 ----------
     玩家資料 beasts[0]（艾德蒙的頁面做好之前，第一隻就是裝備中的）= {sp 蛋的種類, name, lv 等級, st 各項屬性格數, sk 裝備的兩招}。
     幼年體：Lv1 單體攻擊、Lv6 守護、Lv12 減益、Lv18 全體攻擊（技能編號 = beast_info 的 skill_1～4 → bst_元素_1～4）；
     屬性每項 15 格滿，數值 = 格數 / 15 × 上限；攻擊力只加在物攻、魔攻較高的那個；本屬性抗性只加幻獸自己那一系、其他屬性抗性加另外 6 系 */
  var BSTK = { fire: 'fire', ice: 'frost', bolt: 'lightning', wind: 'wind', leaf: 'nature', sun: 'light', moon: 'dark', frost: 'frost', lightning: 'lightning', nature: 'nature', light: 'light', dark: 'dark' };
  var BLEARN = [[1, 0], [6, 2], [12, 3], [18, 1]]; /* [等級, 技能順序 0～3] */
  var BCAP = { atk: 0.10, dmg: 0.15, crit: 0.10, red: 0.15, hp: 0.20, res: 0.30, eva: 0.08, cdmg: 1, ores: 0.10 }, BSTEP = 15, BCH = 0.25;
  /* 成熟體：b.ev = 'atk'|'def'|'sup'（進化時抽到的型），b.mo = 成熟體四招的學習順序；技能編號 0～3 = 幼年體、4～7 = 成熟體（4 + beast_info 的順序） */
  function beastOf(p) {
    var L = p && Array.isArray(p.beasts) ? p.beasts : [], b = p && p.beastOn === -1 ? null : L[p && p.beastOn | 0] || L[0];/* beastOn：照料幻獸裡選的同行幻獸（-1 = 卸下） */ if (!b || !BSTK[b.sp]) return null;
    var lv = clamp(b.lv | 0 || 1, 1, 20), ev = ['atk', 'def', 'sup'].indexOf(b.ev) >= 0 ? b.ev : '', base = BSTK[b.sp], got;
    if (ev) { var mo = Array.isArray(b.mo) && b.mo.length === 4 ? b.mo : [0, 1, 2, 3], n = 1 + (lv >= 6) + (lv >= 12) + (lv >= 18); got = [0, 1, 2, 3].concat(mo.slice(0, n).map(function (x) { return 4 + x })) }
    else got = BLEARN.filter(function (x) { return lv >= x[0] }).map(function (x) { return x[1] });
    var sk = (Array.isArray(b.sk) ? b.sk : []).filter(function (i, n, a) { return got.indexOf(i) >= 0 && a.indexOf(i) === n }).slice(0, 2); if (!sk.length) sk = got.slice(-2);
    return { k: ev ? base + '_' + ev : base, base: base, ev: ev, name: b.name || '幻獸', lv: lv, st: b.st || {}, sk: sk, learned: got, cap: ev ? BSTEP * 2 : BSTEP };
  }
  /* 第 i 招的技能 id 與畫面用的 [幻獸 key, 招式順序] */
  function bsid(b, i) { return i >= 4 ? 'bst_' + b.base + '_' + b.ev + '_' + (i - 3) : 'bst_' + (b.base || b.k) + '_' + (i + 1) }
  function bvis(b, i) { return i >= 4 ? [b.base + '_' + b.ev, i - 4] : [b.base || b.k, i] }
  function player(p, D, opt) {
    opt = opt || {};
    var jl = p.jobLv || {}, lv = Math.max(1, p.lv | 0 || 1), sv = p.skills || {}, ws = D.wbyname[p.weapon] || '';
    if (!Array.isArray(sv.combat) && !p.npcLearn) { var js0 = jobSn(p), f0 = Object.keys(D.SK).map(function (id) { return D.SK[id] }).filter(function (k) { return k.kind === 'combat' && k.j === js0 && learned(p, k) }).sort(function (a, b) { return (a.lv || 0) - (b.lv || 0) })[0]; sv = Object.assign({}, sv, { combat: f0 ? [f0.id] : [] }) } /* 新玩家還沒存過技能配置：第 1 格先放現職最早學會的戰鬥技能 */
    var wd = (p.weapons && p.weapons[ws]) || {}, wlv = Math.max(1, wd.lv | 0 || 1), rlv = runeLevels(p), en = (Array.isArray(wd.ench) ? wd.ench : []).filter(function (id) { return !D.RVL || (rlv[id] | 0) >= 1 }).slice(0, wlv >= 75 ? 3 : wlv >= 60 ? 2 : wlv >= 30 ? 1 : 0);
    var pts = [0, 1, 2].map(function (q) { return Array.isArray(wd.pts) ? Math.max(0, wd.pts[q] | 0) : 0 });
    function rOn(id) { return en.indexOf(id) >= 0 }
    var pas = (Array.isArray(sv.passive) ? sv.passive : []).filter(function (id, q) { var k = D.SK[id]; return k && lv >= PSLOT[q] && learned(p, k) });
    var self = Object.assign({}, p.npcFix || {}), aura = [], special = [], cpas = []; /* NPC 的固定減傷、抗性（npc_info 的 fixed_stats） */
    pas.forEach(function (id) { (D.EFF[id] || []).forEach(function (e) {
      if (e.effect_kind !== 'passive' || !e.effect) return;
      if (e.condition && /^weapon/.test(e.condition) && e.condition !== ws) return;
      var v = num(e.value);
      if (/^status:/.test(e.condition || '')) { cpas.push({ id: id, k: e.effect, v: v, sts: e.condition.slice(7).split('|').map(function (x) { return x.trim() }).filter(Boolean) }); return } /* 怒戰英豪：condition = status:怒意|戰意，身上有其中一個才算（同一招只算一次） */
      if (e.trigger || ['revive_self', 'forge_bonus', 'exp_bonus', 'apply_status', 'elem_orb', 'deep_freeze', 'sp_elem', 'crit_wind', 'prey_mark', 'over_grace', 'holy_stack', 'sp_support', 'red_refine', 'eq_exchange', 'arc_barrier', 'wpn_infuse', 'arc_burst', 'lushan', 'st_immune', 'preheat_atk', 'cd_ramp', 'leaf_turn', 'pg_turn', 'blood_oath', 'rune_sonata', 'rune_amp', 'pisces_noc', 'virgo_conc', 'cancer_bub', 'rift_echo', 'curse_burst', 'verdict_scale', 'judge_shift', 'twin_aura', 'tri_stance', 'hundred_mark', 'life_flow', 'fate_web', 'fate_keep'].indexOf(e.effect) >= 0) { special.push({ id: id, k: e.effect, v: v, ch: num(e.trigger_chance) || 1, tr: e.trigger, st: e.status_name, turns: e.turns, cond: e.condition, el: e.element, dt: e.dmg_type, tg: e.target }); return }
      self[e.effect] = (self[e.effect] || 0) + v;
      if (e.target === 'ally_all' || e.effect === 'curse_field') aura.push({ id: id, k: e.effect, v: v }); /* curse_field：亡咒法陣，作用在敵人身上的靈氣 */
      else if (['lifesteal', 'extra_dmg', 'heal_echo', 'auto_cleanse'].indexOf(e.effect) >= 0) special.push({ id: id, k: e.effect, v: v, el: e.element, dt: e.dmg_type });
    }) });
    /* 職業精通：職業 50 級 → 天賦永久生效（數值型直接加進被動數值，其他的放在 mst 給戰鬥時觸發）；重置職業後職業等級歸零就自然消失 */
    var mst = {};
    function mstApply(r) {
      if (r.kind === 'stat') { [1, 2].forEach(function (q) { var k = r['stat_' + q]; if (k === 'sp_start' || k === 'preheat_turn') mst[k] = { v: num(r['value_' + q]), ch: num(r['value_' + q]), n: r.talent_name || '' }; /* 魔力湧泉：開場 SP；精工鍛造：每回合預熱 */ else if (k) self[k] = (self[k] || 0) + num(r['value_' + q]) }); if (r.status_name === 'guard_plus' && ['job11', 'job26'].indexOf(jobSn(p)) >= 0) mst.guard_plus = { v: 1, n: r.talent_name || '' } /* 魔武合一：現職是奧術騎士、奧法領主時，每次行動額外多扣 1 層防盾 */ }
      else { if (r.kind === 'fate_eternal') { self.int_rate = (self.int_rate || 0) + num(r.value_1); self.hp_rate = (self.hp_rate || 0) + num(r.value_2) } /* 綴命永續：智力、生命加成 */ mst[r.kind] = { v: num(r.value_1), v2: num(r.value_2), ch: String(r.chance || '').trim() === '' ? 1 : num(r.chance), st: r.status_name || '', turns: parseInt(r.turns, 10) || 1, n: r.talent_name || '', el: String(r.stat_1 || '').trim() } }
    }
    Object.keys(D.MST || {}).forEach(function (js) { if ((jl[js] | 0) >= 50) mstApply(D.MST[js]) });
    (p.npcMst || []).forEach(function (m) { if (lv >= m.lv && D.MST && D.MST[m.id]) mstApply(D.MST[m.id]) }); /* NPC 專屬精通（人物 60／120 級） */
    function sp(k) { return self[k] || 0 }
    var T = {};
    ['str', 'int', 'agi', 'vit', 'luk'].forEach(function (k) {
      var j = 0; Object.keys(jl).forEach(function (s) { var l = jl[s] | 0, g = D.grow[s]; if (l > 0 && g) j += num(g['per_level_' + k]) * l });
      var bs = 10 + j + ((p.alloc || {})[k] | 0); T[k] = bs + (rOn('rune08') ? Math.round(bs * RV(D, 'rune08', 0, 0.1, rlv)) : 0); if (k === 'int' && sp('int_rate')) T[k] = Math.round(T[k] * (1 + sp('int_rate'))); /* 綴命永續：智力 +15% */
    });
    var at = D.attr[jobSn(p)] || {}, row = p.wrow || D.wpn[ws]; /* NPC 的武器數值另外寫在 npc_info */
    function wsum(key) { var t = 0; if (!row) return 0; for (var q = 1; q <= 6; q++) { if (row['auto_stat_' + q] !== key) continue; var per = String(row['auto_per_level_' + q] || '').trim(), v = num(per) * wlv; t += /%/.test(per) ? v / 100 : v }
      for (var u = 1; u <= 3; u++) { if (row['temper_stat_' + u] !== key || !pts[u - 1]) continue; t += num(row['temper_per_point_' + u]) * pts[u - 1] / 100 } return t }
    function ps(stat) { var t = 0, pe = p.pets || {}; Object.keys(D.pet).forEach(function (id) { var pi = D.pet[id]; if (pi.stat !== stat) return; t += pi.per * clamp(((pe[id] || {}).lv) | 0, 0, 10) }); return t }
    var v = T.vit, s = T.str, i = T.int, a = T.agi, l = T.luk, apa = sp('atk_per_ally') * (opt.allies || 0);
    var P0 = Math.round((s + wsum('p_atk') + Math.round(v * sp('vit_to_p_atk'))) * (1 + pn(at.p_atk_bonus) + sp('p_atk_rate') + apa));
    var M0 = Math.round((i + wsum('m_atk') + sp('m_atk_flat') /* 赫萊迪姆的傳承：魔攻 +100 */ + Math.round(s * sp('str_to_m_atk'))) * (1 + pn(at.m_atk_bonus) + sp('m_atk_rate') + apa)), bP = 0, bM = 0;
    if (rOn('rune09')) { var hi = Math.max(P0, M0), lo = Math.min(P0, M0), ad = Math.max(0, Math.min(Math.round(hi * RV(D, 'rune09', 0, 0.5, rlv)), hi - lo)); if (P0 > M0) bM = ad; else if (M0 > P0) bP = ad }
    var r5 = rOn('rune05') ? RV(D, 'rune05', 0, 0.2, rlv) : 0, r5d = rOn('rune05') ? RV(D, 'rune05', 1, 1, rlv) : 0;
    var mhp = Math.round((v * 5 + 10 * (lv - 1) + Math.round(a * sp('agi_to_hp') * 5) + Math.round(i * sp('int_to_hp') * 5) + Math.round((P0 + bP) * sp('p_atk_to_hp'))) * (1 + pn(at.hp_bonus) + wsum('hp_rate') + sp('hp_rate') + (rOn('rune06') ? RV(D, 'rune06', 1, 0, rlv) : 0) + (rOn('rune07') ? RV(D, 'rune07', 1, 0, rlv) : 0)));
    var res = {}; ELS.forEach(function (e) { res[e] = pn(at[e + '_res_rate_bonus']) + sp(e + '_res_rate') });
    var u = {
      mpi: i > 0 ? M0 / i : 1, intB: i, /* 真理靈光：智力 +5% 用 */ /* 每點智力換多少魔攻（光明：智力 +30） */
      side: 'p', name: p.name || '冒險者', uid: p.uid, boss: false, pmMag: !!p.pmMag, /* 萊依娜：只有魔攻，原本「物攻＋魔攻」的計算改成魔攻 ×2 */
      b: { mhp: Math.max(1, mhp), patk: P0 + bP, matk: M0 + bM, pdmg: wsum('p_damage_rate') + sp('p_damage_rate'), mdmg: wsum('m_damage_rate') + sp('m_damage_rate'),
        eva: a / (a + 800) + pn(at.eva_rate_bonus) + wsum('eva_rate') + ps('eva_rate') + sp('eva_rate'),
        crit: a / (a + 500) + pn(at.crit_rate_bonus) + wsum('crit_rate') + r5 + sp('crit_rate'),
        cdmg: 0.5 + l * 0.01 + pn(at.crit_damage_rate_bonus) + wsum('crit_damage_rate') + r5d + sp('crit_damage_rate'),
        pred: pn(at.p_def_bonus) + wsum('p_reduce_rate') + ps('p_reduce_rate') + (rOn('rune06') ? RV(D, 'rune06', 0, 0.2, rlv) : 0) + sp('p_reduce_rate'),
        mred: pn(at.m_def_bonus) + wsum('m_reduce_rate') + ps('m_reduce_rate') + (rOn('rune07') ? RV(D, 'rune07', 0, 0.2, rlv) : 0) + sp('m_reduce_rate'),
        res: res, heal: sp('heal_rate'), speed: 10 + num(at.speed_bonus) + a / 20, hit: 0 },
      /* 6 格只認「現職＋額外技能組（最多兩組）」的技能，其他當空格（自動時跳過） */
      cond: (Array.isArray(sv.cond) ? sv.cond : []).slice(0, 6).map(function (c) { return typeof c === 'string' ? c : '' }), /* 自動戰鬥：每格的使用條件 */
      cycle: (Array.isArray(sv.combat) ? sv.combat : []).slice(0, 6).map(function (id) { return id && D.SK[id] && D.SK[id].kind === 'combat' && learned(p, D.SK[id]) && (p.npcLearn || setJobs(p).indexOf(D.SK[id].j) >= 0) ? id : 'atk' }),
      reaction: sv.reaction && D.SK[sv.reaction] && learned(p, D.SK[sv.reaction]) ? sv.reaction : '',
      pgm: jobSn(p) === 'job28' || (p.npcLearn && Object.keys(p.npcLearn).some(function (id) { return D.SK[id] && D.SK[id].j === 'job28' })) ? 5 : 0, pg: 0, /* 聖光軍團長（或會聖光軍團長技能的 NPC，例如蓋爾）：防盾值（上限 5，只能靠技能取得） */
      aura: aura, special: special, cpas: cpas, mst: mst, runes: en.slice(), rlv: rlv, weapon: p.weapon || '', p: p,
      apa: sp('atk_per_ally'), apaN: opt.allies || 0, pB: s + wsum('p_atk') + Math.round(v * sp('vit_to_p_atk')), mB: i + wsum('m_atk') + Math.round(s * sp('str_to_m_atk')),
      ult: (Object.keys(D.SK).map(function (id) { return D.SK[id] }).filter(function (k) { return k.kind === 'ultimate' && learned(p, k) })[0] || {}).id || '', /* 奧義：學會就能用，不佔戰鬥格、不限目前職業（每人只會有一招） */
      learned: Object.keys(D.SK).map(function (id) { return D.SK[id] }).filter(function (k) { return k.kind === 'combat' && k.id !== 'atk' && k.j && k.j !== 'monster' && learned(p, k) })
    };
    while (u.cycle.length < 6) u.cycle.push('atk'); /* 戰鬥技能 6 格（舊資料 4 格） */
    /* 羊之新生：減傷 × v1 加成為增傷，轉換來的加成最多 v2 */
    /* 幻獸：屬性加成直接加進主人的基礎數值（NPC 沒有幻獸） */
    var bst = p.npcLearn ? null : beastOf(p);
    if (bst) { u.bst = bst; var bf = function (k) { return clamp(Number(bst.st[k]) || 0, 0, bst.cap || BSTEP) / BSTEP * BCAP[k] };/* 每格效果幼年、成熟都一樣，成熟體最多 30 格 */
      if (u.b.patk >= u.b.matk) u.b.patk = Math.round(u.b.patk * (1 + bf('atk'))); else u.b.matk = Math.round(u.b.matk * (1 + bf('atk')));
      u.b.pdmg += bf('dmg'); u.b.mdmg += bf('dmg'); u.b.crit += bf('crit'); u.b.pred += bf('red'); u.b.mred += bf('red'); u.b.mhp = Math.round(u.b.mhp * (1 + bf('hp'))); u.b.eva += bf('eva'); u.b.cdmg += bf('cdmg');
      ELS.forEach(function (e) { u.b.res[e] = (u.b.res[e] || 0) + (e === (bst.base || bst.k) ? bf('res') : bf('ores')) }) }
    if (rOn('rune24')) { var k24 = RV(D, 'rune24', 0, 1, rlv), c24 = RV(D, 'rune24', 1, 9, rlv); u.b.pdmg += Math.min(Math.min(u.b.pred, 0.8) * k24, c24); u.b.mdmg += Math.min(Math.min(u.b.mred, 0.8) * k24, c24) }
    return u;
  }

  /* ---------- 建立怪物單位 ---------- */
  /* 全域怪物強度倍率（管理後台 meta/difficulty）：D.mul = {hp, atk}，沒設定就是 1 */
  function MUL(D, k) { var v = D && D.mul ? Number(D.mul[k]) : 1; return v >= 0.5 && v <= 2 ? v : 1 }
  function monster(r, stg, D) {
    var hg = num(r.hp_growth), ag = num(r.atk_growth), k = stg - 1, res = {};
    ELS.forEach(function (e) { res[e] = num(r[e + '_res_rate']) }); res.none = num(r.none_res_rate);
    var cyc = [r.skill_1, r.skill_2, r.skill_3, r.skill_4].map(function (x) { x = String(x || '').trim(); return x === '-' ? '-' : x && (x === 'atk' || D.SK[x] || (x.indexOf('|') > 0 && x.split('|').every(function (y) { return D.SK[y.trim()] }))) ? x : 'atk' }).filter(function (x) { return x !== '-' }); /* 「-」＝這格不用（獅鷲只循環三招） */ if (!cyc.length) cyc = ['atk'];
    return { side: 'm', name: r.monster_name, mid: r.monster_id, sprite: r.sprite, boss: r.boss === '1', gmax: parseInt(r.guard, 10) || 0, guard: parseInt(r.guard, 10) || 0, /* 防盾值 */
      b: { mhp: Math.round(num(r.hp) * (1 + hg * k) * MUL(D, 'hp')), patk: Math.round(num(r.p_atk) * (1 + ag * k) * MUL(D, 'atk')), matk: Math.round(num(r.m_atk) * (1 + ag * k) * MUL(D, 'atk')), pdmg: 0, mdmg: 0,
        eva: num(r.eva_rate), crit: num(r.crit_rate), cdmg: num(r.crit_damage_rate) || 0.5, pred: num(r.p_reduce_rate), mred: num(r.m_reduce_rate), res: res, heal: 0, speed: num(r.speed) || 10, hit: 0 },
      cycle: cyc, reaction: (r.reaction && D.SK[String(r.reaction).trim()]) ? String(r.reaction).trim() : '', aura: monAura(r, D), special: monPassive(r, D), mst: monMst(r, D), runes: [], atkM: String(r.atk_dmg || '').trim().split(':')[0] === 'm' /* 普攻照魔攻算（沉淪魔巫師的魔法飛彈） */, atkE: String(r.atk_dmg || '').trim().split(':')[1] || '' /* m:fire = 普攻是火焰魔法（火焰元素） */ };
  }
  /* 怪物靈氣：passive 欄裡 target = ally_all 的被動（例如審判靈氣），活著時套用到全體怪物（含自己） */
  function monAura(r, D) {
    var out = [];
    String(r.passive || '').split(';').map(function (x) { return x.trim() }).filter(Boolean).forEach(function (id) {
      (D.EFF[id] || []).forEach(function (e) { if (e.effect_kind === 'passive' && e.target === 'ally_all' && e.effect) out.push({ id: id, k: e.effect, v: num(e.value), cond: e.condition || '' }) });
    });
    return out;
  }
  /* 怪物被動（monster_info 的 passive 欄，可用 ; 分隔多個）：吸血、追加傷害、攻擊附加狀態等，寫法跟玩家被動一樣 */
  /* 把怪物換成另一隻（不死、重生用）：數值、技能、圖都換，生命全滿、狀態清空 */
  function morphUnit(u, mid, D) {
    var nu = monster(D.mon[mid], u.stg || 1, D); u.name = nu.name; u.mid = nu.mid; u.sprite = nu.sprite; u.b = nu.b; u.b.mhp = Math.round(u.b.mhp * (u.hs || 1));
    if (u.as) { u.b.patk = Math.round(u.b.patk * u.as); u.b.matk = Math.round(u.b.matk * u.as) } u.hp = u.b.mhp; u.st = []; u.cycle = nu.cycle; u.cy = 0; u.reaction = nu.reaction; u.special = nu.special; u.aura = nu.aura; u.gmax = nu.gmax; u.guard = nu.gmax; /* 變身、重生：防盾值換成新的並補滿 */
  }
  /* 怪物用的職業精通效果（被動 effect = mastery_cleanse → 跟牧師精通「驅魔」一樣：每回合開始隨機解除一名同伴的一個負面狀態） */
  function monMst(r, D) {
    var o = null;
    String(r.passive || '').split(';').map(function (x) { return x.trim() }).filter(Boolean).forEach(function (id) {
      (D.EFF[id] || []).forEach(function (e) { if (e.effect_kind === 'passive' && e.effect === 'mastery_cleanse') { o = o || {}; o.cleanse = { n: (D.SK[id] || {}).n || '驅魔', v: 1 } } if (e.effect_kind === 'passive' && (e.effect === 'dmg_vs_debuffed' || e.effect === 'dmg_vs_low')) { o = o || {}; o[e.effect] = { n: (D.SK[id] || {}).n || '', v: num(e.value), v2: num(e.condition) } } /* 看穿人心、嗜血飢渴 */ });
    });
    return o;
  }
  function monPassive(r, D) {
    var out = [];
    String(r.passive || '').split(';').map(function (x) { return x.trim() }).filter(Boolean).forEach(function (id) {
      (D.EFF[id] || []).forEach(function (e) {
        if (e.effect_kind !== 'passive' || !e.effect) return;
        var v = num(e.value);
        if (e.trigger || e.effect === 'apply_status') out.push({ id: id, k: e.effect, v: v, ch: num(e.trigger_chance) || 1, tr: e.trigger, st: e.status_name, turns: e.turns, cond: e.condition, el: e.element, dt: e.dmg_type });
        else if (e.target === 'ally_all' && e.effect === 'lifesteal') return; /* 全隊吸血走靈氣（monAura），自己不重複算 */
        else if (['brk_nostun', 'kin_heal', 'horde', 'frenzy', 'sacrifice'].indexOf(e.effect) >= 0) out.push({ id: id, k: e.effect, v: v, st: e.status_name, turns: e.turns, cond: e.condition }); /* 巴爾：虐戮之軀、血祭眷屬（回血）、虐戮的軍勢、殺戮狂宴 */
        else if (['obsess', 'devour', 'greed', 'solo_spawn', 'death_wail', 'envy', 'fear_feed', 'hollow', 'faceless'].indexOf(e.effect) >= 0) out.push({ id: id, k: e.effect, v: v, st: e.status_name, turns: e.turns }); /* 深淵魔殿：魔王的執念、吞食、貪戀（solo_spawn = 一場最多一隻） */
        else if (e.effect === 'hit_rate') out.push({ id: id, k: 'hit_rate', v: v });
        else if (e.effect === 'm_taken') out.push({ id: id, k: 'm_taken', v: v });
        else if (e.effect === 'swarm') out.push({ id: id, k: 'swarm', v: v });
        else if (e.effect === 'soul_feast') out.push({ id: id, k: e.effect, v: v, cond: e.condition }); /* 火焰獻祭：隊友倒下化成魂火，自己歸零時吞一顆復活 */
        else if (e.effect === 'acid_blood') out.push({ id: id, k: e.effect, v: v, el: e.element, dt: e.dmg_type, st: e.status_name, turns: e.turns }); /* 異形酸血：被打就對攻擊者濺酸血＋酸蝕 */
        else if (e.effect === 'burn_splash' || e.effect === 'death_boom') out.push({ id: id, k: e.effect, v: v, el: e.element, dt: e.dmg_type }); /* 焚身火焰：單體攻擊濺射其他敵人；烈焰殉爆：倒下時炸全體 */
        else if (e.effect === 'scorch') out.push({ id: id, k: 'scorch', v: v, st: e.status_name, cond: e.condition }); /* 焦土：輪到他行動時燒全體、疊火抗 −5% */ /* 惡魔巢群：隊友單體攻擊時跟著補一下普攻 ×v */ /* 龍鱗：最終受到的魔法傷害 ×(1+v) */ /* 命中率加成（弓術）：算命中時直接加上去 */
        else if (e.effect === 'fall_stack') out.push({ id: id, k: e.effect, v: v, ch: parseFloat(e.trigger_chance) || 0, cond: e.condition }); /* 墮天：每回合開始機率疊一層攻擊加成 */
        else if (['offering', 'enter_summon', 'curse_wave'].indexOf(e.effect) >= 0) out.push({ id: id, k: e.effect, v: v, st: e.status_name, turns: e.turns, cond: e.condition }); /* 教皇：不滅供奉、惡魔化召喚、褻瀆光環 */
        else if (['lifesteal', 'extra_dmg', 'auto_cleanse', 'regen'].indexOf(e.effect) >= 0) out.push({ id: id, k: e.effect, v: v, el: e.element, dt: e.dmg_type }); /* regen = 每次輪到牠行動時恢復最大生命 v */
      });
    });
    return out;
  }

  /* 一關要出哪些怪：一般關從怪物池隨機（min_count～max_count 隻，不看隊伍人數），Boss 關固定 */
  function stageMonsters(D, area, l, nParty) {
    var r = stageRow(D, area, l); if (!r) return [];
    /* 怪物成長看「總關數」：第 N 章第 l 關 = 第 (N−1)×20 + l 關（礦洞第 1 關 = 第 21 關）；獎勵、建議等級仍看 stage_info */
    var g = l + ((parseInt(String(area).replace(/\D/g, ''), 10) || 1) - 1) * 20;
    var fs = nParty <= 2 && r.fixed_small ? r.fixed_small : r.fixed_monsters; /* 王關：1～2 人時改用 fixed_small（小怪比較少） */
    var fixed = String(fs || '').split(';').filter(Boolean), out = [];
    if (fixed.length) fixed.forEach(function (id) { if (D.mon[id]) out.push(monster(D.mon[id], g, D)) });
    else {
      var pool = String(r.monster_pool || '').split(';').filter(function (id) { return D.mon[id] }), mx = num(r.max_count) || 1, mn = Math.min(num(r.min_count) || 1, mx), n = rnd(mn, mx);
      var mst0 = String(r.must_monster || '').split(';').filter(function (id) { return D.mon[id] }); /* must_monster：這關一定會出現的怪 */
      for (var q = 0; q < n && pool.length; q++) { var pm = mst0.length ? mst0.shift() : pickOne(pool), nm0 = monster(D.mon[pm], g, D); out.push(nm0); var slo = nm0.special.filter(function (x) { return x.k === 'solo_spawn' })[0]; if (slo && out.filter(function (x) { return x.mid === pm }).length >= (slo.v || 1)) pool = pool.filter(function (id) { return id !== pm }) } /* 慾孽貴婦：一場最多一隻、虛無騎士：最多兩隻 */
    }
    var hs = 1 + num(r.party_hp_scale) * Math.max(0, nParty - 1); out.forEach(function (m) { m.b.mhp = Math.round(m.b.mhp * hs); m.stg = g; m.hs = hs }); /* 人多時怪物血量加成 */
    var cnt = {}, seen = {}; out.forEach(function (m) { cnt[m.name] = (cnt[m.name] || 0) + 1 });
    out.forEach(function (m) { if (cnt[m.name] > 1) { seen[m.name] = (seen[m.name] || 0) + 1; m.name += ' ' + 'ABCDE'[seen[m.name] - 1] } });
    out.sort(function (a, b) { return (a.boss ? 1 : 0) - (b.boss ? 1 : 0) });
    return out;
  }

  /* ---------- 戰鬥 ----------
     session(P, M, D) 建立一場戰鬥但不跑：自動戰鬥（run）跟戰棋都用它，規則只有這一份。
     戰棋一個單位的回合 = begin(u)（持續傷害、控制判定）→ 移動 → finish(u, 技能, 目標) 或 wait(u)。 */
  function session(P, M, D, opt) {
    opt = opt || {};
    var SPM = !!opt.sp, SPMAX = 5; /* SP 制度（測試中）：我方每人各自 SP；怪物不受影響 */
    var U = P.concat(M), ev = [], rounds = 0, nowAct = null, curOrder = null; /* curOrder：這回合的行動順序（翠嵐順風把主人插回去再動一次） */
    /* 戰棋用的掛勾：counter(d, a) 回傳 false = 反擊打不到；pool = 多段隨機技能挑目標的範圍（陣列）；
       area = 這次是範圍／直線出手（不算單體，不觸發保護）；protector(t, a) = 回傳替 t 擋下單體攻擊的人（雙方都適用），沒有回傳 null */
    var hooks = {};
    P.forEach(function (u, i) { u.i = i }); M.forEach(function (u, i) { u.i = i });
    /* 獨狼：開戰時沒有隊友（一人上陣）→ 生命、物攻、魔攻 ×1.5；隊友中途陣亡不算
       雙人成行：開戰時剛好兩人 → 兩人的生命、物攻、魔攻都 ×1.5（冒險、秘境都適用） */
    if (SPM) P.forEach(function (u) { u.sp = Math.min(SPMAX, 2 + (u.mst && u.mst.sp_start ? u.mst.sp_start.v | 0 : 0)); u.cd = {} }); /* 賢者之石：開場 SP +1 */
    var lone = P.length === 1 && !P[0].lone;
    if (lone) { var L0 = P[0]; L0.lone = true; L0.b.mhp = Math.round(L0.b.mhp * 1.5); L0.b.patk = Math.round(L0.b.patk * 1.5); L0.b.matk = Math.round(L0.b.matk * 1.5) }
    var duo = P.length === 2 && !P[0].lone && !P[1].lone;
    if (duo) P.forEach(function (Q) { Q.lone = true; Q.b.mhp = Math.round(Q.b.mhp * 1.5); Q.b.patk = Math.round(Q.b.patk * 1.5); Q.b.matk = Math.round(Q.b.matk * 1.5) });
    P.forEach(function (u) { if (u.ult) u.ug = 0 }); /* 奧義值：開場 0、滿 100 */
    P.forEach(function (u) { u.fwS = (u.special || []).filter(function (x) { return x.k === 'fate_web' })[0] || null }); /* 命羅網織 */
    P.forEach(function (u) { var ts = (u.special || []).filter(function (x) { return x.k === 'tri_stance' })[0]; u.tsS = ts || null; u.tsOn = !!ts; u.tsF = null }); /* 三相流轉：雷遁、毒遁、影遁 */
    P.forEach(function (u) { var vs = (u.special || []).filter(function (x) { return x.k === 'verdict_scale' })[0]; u.vjOn = !!vs; u.vjL = 0; u.vjD = 0; u.vjLt = 0; u.vjDt = 0; u.vjF = null; u.vjLast = null; u.vjDiv = vs ? (vs.v | 0) || 3 : 3; u.vjMax = u.vjDiv + (u.mst && u.mst.verdict_balance ? (u.mst.verdict_balance.v | 0) || 2 : 0); /* 聖律歸衡（精通）：上限 3 → 5，神罰仍是兩邊都 3 層以上 */ u.vjT = vs ? parseInt(vs.turns, 10) || 3 : 3 }); /* 罪罰聖誡：戒律／罪業層數、型態 */
    U.forEach(function (u) { u.hp = u.b.mhp; u.st = []; if (u.pgm) { u.pg = 0; u._ownT = 0 } u.cy = (u.side === 'm' && u.cycle && u.cycle.length) ? Math.floor(Math.random() * u.cycle.length) : 0; /* 怪物從技能循環的隨機一格開始放 */ u.dead = false; u.used = {}; u.flags = {}; u.dragon = RV(D, 'rune18', 0, 0.5, u); u.prism = null; u.clone = null; u.arc = 0; u._abN = 0 });
    P.forEach(function (u) { if (u.special && u.special.some(function (x) { return x.k === 'deep_freeze' })) applyStatus(u, u, '深層凍結', 30, 1, null) }); /* 深層凍結：開戰就掛上（整場） */
    /* 靈氣：同一招只算一次，套到同陣營每個人（自己的已算在基礎值） */
    var auraSeen = {};
    P.forEach(function (src) { src.aura.forEach(function (a) { var key = a.id + '|' + a.k; if (auraSeen[key]) return; auraSeen[key] = src; }) });
    var auraSeenM = {}; M.forEach(function (src) { (src.aura || []).forEach(function (a) { var key = a.id + '|' + a.k; if (!auraSeenM[key]) auraSeenM[key] = src }) });
    /* 亡咒法陣：敵人身上有負面狀態時，受到的傷害 +v（持續傷害也算；同種不疊加，施放者倒下就失效） */
    function curseField(d) { if (d.side !== 'm' || !debuffs(d).length) return 0; var v = 0; Object.keys(auraSeen).forEach(function (key) { var src = auraSeen[key]; if (src.dead) return; src.aura.forEach(function (a) { if (a.k === 'curse_field' && a.id + '|' + a.k === key) v = Math.max(v, a.v) }) }); return v }
    function auraVal(u, k) { if (u.noAura) return 0; /* 冥界使骸：魔攻已經是召喚者算好的，不再重複吃靈氣 */ if (u.side === 'm') { var tm = 0; Object.keys(auraSeenM).forEach(function (key) { var src = auraSeenM[key], ot = src.aura.filter(function (a) { return a.cond === 'others' && a.id + '|' + a.k === key && a.k === k })[0]; if (ot) { if (M.some(function (z) { return z !== u && !z.dead && (z.aura || []).some(function (q) { return q.id === ot.id && q.k === k }) })) tm += ot.v; return } /* 督戰：只加給其他怪物，兩隻督軍互相加、不疊加 */ if (src.dead) return; src.aura.forEach(function (a) { if (a.id + '|' + a.k === key && a.k === k) tm += a.v }) }); return tm } if (u.side !== 'p') return 0; var t = 0; Object.keys(auraSeen).forEach(function (key) { var src = auraSeen[key]; if (src === u || src.dead) return; src.aura.forEach(function (a) { if (a.id + '|' + a.k === key && a.k === k) t += a.v }) }); return t }

    /* --- 屬性（基礎 + 狀態 + 靈氣） --- */
    function sv(u, k) { var t = 0; u.st.forEach(function (s) { if (s.paused) return; var m = s.stkM ? s.stk || 1 : 1; s.rows.forEach(function (r) { if (r.k === k) t += r.v * m }) }); return t } /* stkM：疊層狀態（蛛蝕），數值 × 層數 */
    function has(u, k) { return u.st.some(function (s) { return !s.paused && s.rows.some(function (r) { return r.k === k }) }) }
    /* 條件被動：身上有指定狀態之一時才加（同一招同一項只算一次） */
    function cpV(u, k) { if (!u.cpas || !u.cpas.length) return 0; var t = 0; u.cpas.forEach(function (c) { if (c.k === k && u.st.some(function (s) { return !s.paused && c.sts.indexOf(s.n) >= 0 })) t += c.v }); return t }
    /* 命羅網織（綴命祭祀 Lv10）：場上每有一個命格（我方、敵方都算，不分誰附的），魔攻 +value、物理與魔法減傷 +condition */
    function fwN(u) { if (!u.fwS || u.dead) return 0; var n = 0; U.forEach(function (x) { if (x.dead) return; x.st.forEach(function (q) { if (!q.paused && q.rows.some(function (r) { return r.k === 'fate' })) n++ }) }); return n }
    /* 破誓騎士（蓋爾 60 級）：目前物理減傷（最多算 80%）× 0.5 → 物理增傷、× 1 → 暴擊率 */
    function oathV(u, k) { var m = u.mst && u.mst.oath_break; if (!m) return 0; return Math.max(0, Math.min(stat(u, 'pred'), 0.8)) * (m[k] || 0) }
    function stat(u, k) {
      var b = u.b;
      switch (k) {
        case 'patk': return (1 + sv(u, 'patk_x')) /* 爆熱：物攻 2 倍 */ * (b.patk + apaAdj(u, 'pB') + sv(u, 'atk_flat') /* 星夜掠奪：偷來的攻擊力 */) * (1 + sv(u, 'p_atk_rate') + auraVal(u, 'p_atk_rate') /* 英勇靈氣 */ + (u.vjL || 0) * VJ.atk /* 戒律：每層物攻 +2% */ + cpV(u, 'p_atk_rate') /* 調性共鳴 */ + 0.5 * sv(u, 'str_rate') + (u.hstk ? u.hstk * u.hstkV : 0) /* 苦修 */ + (u.fstk ? u.fstk * u.fstkV : 0) /* 墮天 */ + (u.runes.indexOf('rune18') >= 0 ? u.dragon : 0));
        case 'matk': return (b.matk + apaAdj(u, 'mB') + sv(u, 'atk_flat') + sv(u, 'int_flat') * (u.mpi || 1) + (u.intB ? Math.round(u.intB * auraVal(u, 'int_rate')) * (u.mpi || 1) : 0) /* 真理靈光：智力 +5% */ /* 光明：智力 +30 */) * (1 + sv(u, 'm_atk_rate') + (u.fwS ? fwN(u) * u.fwS.v : 0) /* 命羅網織 */ + auraVal(u, 'm_atk_rate') /* 英勇靈氣 */ + cpV(u, 'm_atk_rate') + (u.clone && u.mst && u.mst.gold_requiem ? u.mst.gold_requiem.v : 0) /* 黃金鎮魂曲：分身在場魔攻 +15% */ + 0.5 * sv(u, 'int_rate') + (u.fstk ? u.fstk * u.fstkV : 0) /* 墮天 */ + (u.runes.indexOf('rune18') >= 0 ? u.dragon : 0));
        case 'pdmg': return oathV(u, 'v') + b.pdmg + sv(u, 'p_damage_rate') + auraVal(u, 'p_damage_rate') + (u.arc || 0) * 0.03 + (u.vjD || 0) * VJ.dmg; /* 罪業：每層增傷 +1% */ /* 奧術充能：每層物理增傷 +3% */
        case 'mdmg': return b.mdmg + sv(u, 'm_damage_rate') + auraVal(u, 'm_damage_rate') + (u.arc || 0) * 0.03 + (u.vjD || 0) * VJ.dmg; /* 奧術充能：每層魔法增傷 +3% */
        case 'pred': if (sv(u, 'zero_red')) return 0; /* 汽化：減傷歸零 */ return b.pred + sv(u, 'p_reduce_rate') + (u.fwS ? fwN(u) * (num(u.fwS.cond) || 0.03) : 0) + auraVal(u, 'p_reduce_rate') + cpV(u, 'p_reduce_rate') - acidRed(u) + (u.vjL || 0) * VJ.red - (u.side === 'm' && vjA().sin ? VJ.aRed : 0); /* 戒律：每層減傷 +2%；斷罪靈氣：敵人減傷 −15% */
        case 'mred': if (sv(u, 'zero_red')) return 0; return b.mred + sv(u, 'm_reduce_rate') + (u.fwS ? fwN(u) * (num(u.fwS.cond) || 0.03) : 0) + auraVal(u, 'm_reduce_rate') + cpV(u, 'm_reduce_rate') + (u.vjL || 0) * VJ.red - (u.side === 'm' && vjA().sin ? VJ.aRed : 0);
        case 'eva': return sv(u, 'no_eva') ? 0 : b.eva + sv(u, 'eva_rate'); /* 妖火：閃避率直接變 0 */
        case 'crit': return oathV(u, 'v2') + b.crit + sv(u, 'crit_rate') + auraVal(u, 'crit_rate') + cpV(u, 'crit_rate') + (u.arc || 0) * 0.07 /* 奧術充能：每層暴擊率 +7% */ + (u.pg > 0 && u.mst && u.mst.guard_edge ? u.pg * u.mst.guard_edge.v : 0) /* 聖盾鋒芒：每層防盾暴擊率 +5% */;
        case 'cdmg': return b.cdmg + sv(u, 'crit_damage_rate') + cpV(u, 'crit_damage_rate') + (u.pg > 0 && u.mst && u.mst.guard_edge ? u.pg * u.mst.guard_edge.v2 : 0) /* 聖盾鋒芒：每層暴傷 +30% */ + (u._cdr || 0) /* 知識累積：每回合爆傷 +30% */ + (u.vjD || 0) * VJ.cd /* 罪業：每層暴傷 +15% */ + (u.side === 'p' ? vjTwin('cd') : 0) /* 雙生靈光：斷罪時全隊暴傷 +40% */;
        case 'speed': return (b.speed + sv(u, 'speed')) * (1 + sv(u, 'speed_rate'));
        case 'hit': return sv(u, 'hit_rate') + (u.special ? u.special.reduce(function (t, p) { return p.k === 'hit_rate' && !p.tr ? t + p.v : t }, 0) : 0);
      }
      return 0;
    }
    /* 酸蝕：可疊層的狀態，每層物理減傷 −v（不管誰上的都疊在同一個狀態上，最多 ACIDMAX 層） */
    var ACIDMAX = 3;
    function acidRed(u) { var t = 0; u.st.forEach(function (s) { if (!s.paused && s.stk) s.rows.forEach(function (r) { if (r.k === 'acid') t += r.v * s.stk }) }); return t }
    /* 觀眾熱情：開戰時已照隊友人數算進攻擊力；隊友倒下（或復活）時即時調整 */
    function apaAdj(u, k) { if (!u.apa) return 0; var n = Math.min(3, P.filter(function (x) { return x !== u && !x.dead }).length); return u[k] * u.apa * (n - u.apaN) }
    function resOf(u, el) { if (!el) return u.b.res.none || 0; /* 無屬性：只有怪物有隱藏的無屬性抗性（monster_info 的 none_res_rate），玩家為 0；真實傷害不經過這裡 */ var r = (u.b.res[el] || 0) + sv(u, el + '_res_rate') + auraVal(u, el + '_res_rate') + cpV(u, el + '_res_rate') /* 調性共鳴：小三度時全抗 */ + (u.arc && ARC7.indexOf(el) >= 0 ? u.arc * 0.03 : 0) /* 奧術充能：每層七屬性抗性 +3% */ + (u.vjL || 0) * VJ.res /* 戒律：每層全抗 +2% */; if (u.side === 'm' && (el === 'light' || el === 'dark')) { var vA = vjA(); if (el === 'light' ? vA.holy : vA.sin) r -= VJ.aRes } /* 聖裁靈氣：光抗 −30%；斷罪靈氣：暗抗 −30% */ u.st.forEach(function (s) { if (s.randEl === el) r += s.randV; if (s.bub && !s.paused) r += s.bubV * s.bub; if (s.omen && !s.paused && el === 'dark') r += s.omen * (s.stk || 1); /* 死兆：每層暗抗 −10%（可以扣到負的） */ /* 巨蟹幻泡：每層全抗 −10%（可以扣到負的） */ if (el === 'fire') s.rows.forEach(function (q) { if (q.k === 'scorch') r -= q.v * (u.scorch || 1) }) /* 焦土：每層火抗 −v */ }); return r }

    /* --- 戰報 --- */
    function line(o) { ev.push(o); NC = null; return o }
    /* 跳字：每一行戰報帶 nums = [{s 陣營, i 編號, v 數值, k 種類, el 屬性, dt 物理/魔法, c 暴擊, w 弱點1/抗性-1, h 第幾下, ls 吸血}]
       k：d 傷害、t 真實傷害、h 恢復、shd 護盾吸收、miss 閃避、block 格擋、void 無效、sp SP 增減。NC = 目前這一下的屬性等資訊（每行開頭清空，沒設就算真實傷害） */
    var NC = null;
    function numAdd(u, v, k, o) { var e = ev[ev.length - 1]; if (!e || !u) return; var n = { s: u.side, i: u.i, v: Math.round(v || 0), k: k }; if (o) Object.keys(o).forEach(function (q) { if (o[q] != null && o[q] !== '' && o[q] !== false) n[q] = o[q] }); (e.nums = e.nums || []).push(n) }
    function numHit(d, amt, left) { var c = NC || {}, el = c.el || '', w = 0; if (el) { var r = resOf(d, el); w = r < 0 ? 1 : r >= 0.5 ? -1 : 0 }
      if (amt - left > 0) numAdd(d, amt - left, 'shd', { h: c.h });
      if (left > 0 || amt <= 0) numAdd(d, left, c.tr || !NC ? 't' : 'd', { el: el, dt: c.dt, c: c.c, w: w, h: c.h, spl: c.spl ? 1 : 0, bx: NC && !c.tr && voidF(d) ? 3 : NC && !c.tr && banishedOnly(d) ? 1 : 0 }) }
    /* 血量快照，順便記每個人身上生效中的狀態名稱（sp／sm；元素詛咒記成「名稱|屬性」），畫面用來顯示狀態特效 */
    /* ===== 罪罰聖誡（斷罪聖裁官）=====
       光屬性技能 → 戒律 +1、暗屬性技能 → 罪業 +1（光暗都有的兩邊各 +1），各最多 3 層；疊層時那一邊的時間刷新成 3 回合，時間到掉 1 層再重新計時
       哪邊多就是哪個型態；一樣多看最後施放技能的屬性（雙屬性看第一段）；兩邊都滿 = 神罰
       型態靈氣（作用在敵人身上、不算負面狀態）：聖裁 = 敵人造成的傷害 −15%、光抗 −30%；斷罪 = 敵人減傷 −15%、暗抗 −30%；神罰 = 全部 */
    function vjA() { var o = { holy: false, sin: false }; for (var i = 0; i < P.length; i++) { var q = P[i]; if (q.dead || !q.vjF) continue; if (q.vjF !== 'sin') o.holy = true; if (q.vjF !== 'holy') o.sin = true } return o }
    function vjTwin(k) { var best = 0; for (var i = 0; i < P.length; i++) { var q = P[i]; if (q.dead || !q.vjF) continue; var tw = (q.special || []).filter(function (x) { return x.k === 'twin_aura' })[0]; if (!tw) continue; if (k === 'cd' && q.vjF !== 'holy') best = Math.max(best, num(tw.cond) || 0.4); if (k === 'heal' && q.vjF !== 'sin') best = Math.max(best, tw.v || 0.05) } return best } /* 雙生靈光：同種不疊加，取最大 */
    function vjTwinHeal() { var v = vjTwin('heal'); if (!v) return; var src = P.filter(function (q) { return !q.dead && q.vjF && q.vjF !== 'sin' && (q.special || []).some(function (x) { return x.k === 'twin_aura' }) })[0]; if (!src) return; var z = line({ side: 'p', a: src.i, idle: 1, vjh: P.filter(function (q) { return !q.dead && !banished(q) }).map(function (q) { return q.i }), txt: '' }), gl = [];
      P.forEach(function (q) { if (q.dead || banished(q) || q.hp >= q.b.mhp) return; var g = heal(src, q, q.b.mhp * v, null, true); if (g) gl.push(q.name + ' ' + g) }); z.txt = src.name + ' 的「雙生靈光」' + (gl.length ? '：' + gl.join('、') + ' 恢復生命' : '照耀全隊'); z.hp = hpSnap() }
    function vjNames(u) { if (u.dead) return []; if (u.side === 'm') { var A = vjA(); return A.holy && A.sin ? ['神罰靈氣'] : A.holy ? ['聖裁靈氣'] : A.sin ? ['斷罪靈氣'] : [] } var o = []; if (vjTwin('cd') > 0) o.push('雙生靈光'); /* 雙生靈光：斷罪／神罰時全隊暴傷 +40% */ if (!u.vjOn) return o; if (u.vjL) o.push('戒律|' + u.vjL); if (u.vjD) o.push('罪業|' + u.vjD); if (u.vjF) o.push(VJN[u.vjF]); return o }
    function vjForm(u, e) { var L = u.vjL | 0, Dk = u.vjD | 0, f = !L && !Dk ? null : L >= u.vjDiv && Dk >= u.vjDiv ? 'div' : L > Dk ? 'holy' : Dk > L ? 'sin' : u.vjLast === 'dark' ? 'sin' : 'holy'; if (f === u.vjF) return; var old = u.vjF; u.vjF = f; if (e) { e.vjf = [u.i, f || '']; e.txt += f ? '，進入「' + VJN[f] + '」' : '，型態消失' }
      var js = old && f && !u.dead && (u.special || []).filter(function (x) { return x.k === 'judge_shift' })[0]; if (!js) return; /* 光暗裁決：型態轉換（不含從無到有）→ 裁決：下一次傷害 +30%；進入神罰再 SP +1 */
      u.st = u.st.filter(function (s) { return s.n !== '裁決' }); if (applyStatus(u, u, js.st || '裁決', parseInt(js.turns, 10) || 3, 1, null)) { var ns = u.st.filter(function (s) { return s.n === (js.st || '裁決') })[0]; if (ns && nowAct === u) ns.yyNew = true; if (e) { e.vjs = [u.i, old, f]; e.txt += '，「光暗裁決」獲得「裁決」' } }
      if (f === 'div' && SPM) { var s0 = u.sp | 0; u.sp = Math.min(SPMAX, s0 + 1); if (u.sp > s0) { numAdd(u, 1, 'sp'); if (e) e.txt += '、SP +1' } } }
    function vjGain(u, sk, e) { if (!u.vjOn || u.dead || !sk || sk.id === 'atk' || !sk.parts) return; var els = sk.parts.map(function (q) { return q.e }).filter(function (x) { return x === 'light' || x === 'dark' }); if (!els.length) return; var g = [];
      if (els.indexOf('light') >= 0) { u.vjL = Math.min(u.vjMax, (u.vjL | 0) + 1); u.vjLt = u.vjT; g.push('戒律 ' + u.vjL) } if (els.indexOf('dark') >= 0) { u.vjD = Math.min(u.vjMax, (u.vjD | 0) + 1); u.vjDt = u.vjT; g.push('罪業 ' + u.vjD) }
      u.vjLast = els[0]; e.vjg = [u.i, u.vjL, u.vjD]; e.txt += '，「罪罰聖誡」' + g.join('、'); vjForm(u, e) }
    function vjRound() { P.forEach(function (u) { if (!u.vjOn || u.dead) return; var lost = []; if (u.vjL > 0 && --u.vjLt <= 0) { u.vjL--; u.vjLt = u.vjL > 0 ? u.vjT : 0; lost.push('戒律 → ' + u.vjL) } if (u.vjD > 0 && --u.vjDt <= 0) { u.vjD--; u.vjDt = u.vjD > 0 ? u.vjT : 0; lost.push('罪業 → ' + u.vjD) }
      if (!lost.length) return; var z = line({ side: 'p', a: u.i, idle: 1, vjg: [u.i, u.vjL, u.vjD], txt: u.name + ' 的「罪罰聖誡」消退：' + lost.join('、') }); vjForm(u, z); z.hp = hpSnap() }) }
    var TS = ['thu', 'poi', 'sha'], TSE = { thu: 'lightning', poi: 'nature', sha: 'dark' }, TSN = { thu: '雷遁', poi: '毒遁', sha: '影遁' };
    function tsRound() { P.forEach(function (u) { if (!u.tsOn || u.dead) return; u.tsF = u.tsF ? TS[(TS.indexOf(u.tsF) + 1) % 3] : TS[Math.floor(RND() * 3)]; var z = line({ side: 'p', a: u.i, idle: 1, tsw: [u.i, u.tsF], txt: u.name + ' 的「三相流轉」：切換為「' + TSN[u.tsF] + '」' }); z.hp = hpSnap() }) } /* 每回合開始照 雷→毒→影 輪轉，第 1 回合隨機 */
    function tsJutsu(u, e0) { var L0 = function (o) { if (e0 && !e0.txt) { Object.assign(e0, o); return e0 } return line(o) }; var mn = '「' + u.mst.stance_jutsu.n + '」', al = M.filter(function (o) { return !o.dead && o.hp > 0 && !banished(o) && !swallowed(o) }); /* 精通 猛‧迅‧幻：切換型態時機率發動妖怪忍術 */
      if (u.tsF === 'thu') { if (!al.length) return; var t = pickOne(al), sk = { id: 'nue_raimei', n: '鵺鳥‧妖雷鳴', t: 'enemy_single', p: '', ty: 'damage', kind: 'summon', parts: [{ d: 'p', e: 'lightning', r: 1.2 }], hits: 1, sp: 0, cdN: 0, cr: 0, cd: 0 }; if (!D.EFF.nue_raimei) D.EFF.nue_raimei = [{ skill_id: 'nue_raimei', effect_kind: 'status', status_name: '麻痺', target: 'enemy_single', turns: '1', apply_chance: '0.3' }]; var e = L0({ side: 'p', a: u.i, sk: 'nue_raimei', ty: 'damage', nue: 1, el: 'lightning', tg: [t.i], txt: u.name + ' 的' + mn + '喚來「鵺鳥‧妖雷鳴」' }); doSkill(u, sk, [t], e); if (e._x) { e.txt += '，' + e._x.join('，'); delete e._x } e.hp = hpSnap(); return }
      if (u.tsF === 'poi') { if (!al.length) return; var e2 = L0({ side: 'p', a: u.i, sk: 'yasa_kiba', ty: 'debuff', yasa: 1, tg: al.map(function (o) { return o.i }), txt: u.name + ' 的' + mn + '喚來「夜刀神‧影穿牙」' }), n2 = 0; al.forEach(function (o) { if (applyStatus(u, o, '妖蛇毒', 1, 1, null, '夜刀神‧影穿牙', true)) n2++ }); if (n2) e2.txt += '，敵方 ' + n2 + ' 體陷入「妖蛇毒」'; e2.hp = hpSnap(); return }
      if (u.tsF === 'sha') { var e3 = L0({ side: 'p', a: u.i, sk: 'enra_en', ty: 'buff', enra: 1, tg: [], txt: u.name + ' 的' + mn + '喚來「煙羅‧幻煙遁」' }); if (applyStatus(u, u, '煙遁', 2, 1, null, '煙羅‧幻煙遁', true)) e3.txt += '，進入「煙遁」'; e3.hp = hpSnap() } }
    function tsSk(u, sk, e) { if (!sk || sk.j !== 'job34' || !sk.parts || !sk.parts.length) return sk; var el = u.tsF ? TSE[u.tsF] : ''; e.tsf = u.tsF || 'none'; if (el) e.el = el; return Object.assign({}, sk, { parts: sk.parts.map(function (q) { return Object.assign({}, q, { e: el }) }) }) } /* 朧刃刺客的技能：屬性跟著型態（沒有型態 = 無屬性） */
    function tsNames(u) { return u.tsOn && u.tsF && !u.dead ? [TSN[u.tsF]] : [] }
    function vjFormSk(u, sk, e) { var r = (D.EFF[sk.id] || []).filter(function (q) { return q.effect_kind === 'bonus' && q.effect === 'form_bonus' })[0]; if (!r || !sk.parts) return sk; var add = num(r.value) || 0.6, f = u.vjF; e.smf = f || ''; if (!f) return sk; /* 聖魔終審：聖裁 +光、斷罪 +暗、神罰兩邊都加 */
      return Object.assign({}, sk, { parts: sk.parts.map(function (q) { return Object.assign({}, q, { r: q.r + ((q.e === 'light' && f !== 'sin') || (q.e === 'dark' && f !== 'holy') ? add : 0) }) }) }) }
    function vjClean(u, sk, e) { var r = (D.EFF[sk.id] || []).filter(function (q) { return q.effect_kind === 'bonus' && q.effect === 'self_cleanse' })[0]; if (!r || u.dead) return; var d = debuffs(u).filter(function (q) { return !q.swal && !q.banish && !q.rows.some(function (x) { return x.k === 'no_dispel' }) }).slice(-(num(r.value) || 1)); if (!d.length) return; d.forEach(function (s) { removeStatus(u, s) }); e.scl = [u.i]; e.txt += '，淨化自身的' + d.map(function (s) { return '「' + s.n + '」' }).join('') }
    function stNames(u) { return u.dead ? [] : u.st.filter(function (s) { return !s.paused }).map(function (s) { return s.randEl ? s.n + '|' + s.randEl : s.n === '聖光' || s.n === '秘識' || s.omen || s.stkM ? s.n + '|' + (s.stk || 1) : s.nwr != null ? s.n + '|' + s.nwr : s.bub ? s.n + '|' + s.bub : s.n }).concat(u.arc ? ['奧術充能|' + u.arc] : []).concat(vjNames(u)).concat(tsNames(u)).concat(u.fwS && fwN(u) ? ['命羅網織|' + fwN(u)] : []) } /* 奧術充能、戒律／罪業不是狀態，顯示時補上 */
    function hpSnap() { P.forEach(mhpSync); return { pm: P.map(function (u) { return u.b.mhp }), ob: P.map(function (u) { var o = obsOf(u); return o ? o.obs : null }), p: P.map(function (u) { return Math.max(0, Math.round(u.hp)) }), m: M.map(function (u) { return Math.max(0, Math.round(u.hp)) }), mm: M.map(function (u) { return u.b.mhp }), sp: P.map(stNames), sm: M.map(stNames), pp: SPM ? P.map(function (u) { return u.sp | 0 }) : null, hbp: P.map(hbN), hbm: M.map(hbN), g: M.map(function (u) { return u.gmax ? [u.dead ? 0 : u.guard | 0, u.gmax] : null }) /* 防盾值 [剩, 最大] */, pg: P.map(function (u) { return u.pgm ? [u.dead ? 0 : u.pg | 0, u.pgm] : null }) /* 聖光軍團長的防盾值 */, ug: P.map(function (u) { return u.ult ? u.ug | 0 : -1 }), pz: P.map(function (u) { return u.prism && !u.dead ? [Math.max(0, Math.round(u.prism.hp)), u.prism.mhp] : 0 }), gc: P.map(function (u) { return u.clone && !u.dead ? [Math.max(0, Math.round(u.clone.hp)), u.clone.mhp] : 0 }), arc: P.map(function (u) { return u.arc | 0 }), ab: P.map(function (u) { return u.special && u.special.some(function (x) { return x.k === 'arc_burst' }) ? (u._abN | 0) : -1 }), orb: P.map(function (u) { var q = u.dead ? null : u.st.filter(function (x) { return x.orb && !x.paused })[0]; return q ? q.orb.n : 0 }), scar: M.map(scarTot) } }
    function hbN(u) { return u.dead ? 0 : u.st.reduce(function (a, s) { return a + (!s.paused && s.hb > 0 ? s.hb : 0) }, 0) } /* 聖堂守勢剩幾面盾（畫面用） */
    function addStat(e, u, kind, v, sk) { if (u.side !== 'p' || !v) return; (e.st = e.st || []).push([u.i, kind, Math.round(v), sk]) }

    /* --- 狀態 --- */
    function capFire(tgt, list, e) { String(list).split('|').forEach(function (nm) { if (nm && applyStatus(tgt, tgt, nm, 3, 1, null) && e) e.txt += '，' + tgt.name + ' 進入「' + nm + '」' }) }
    /* 命格獻祭：發動 fate 那一行 base 寫的獻祭狀態（2 回合） */
    function fateBurst(of, tgt, e) { var r = of.rows.filter(function (q) { return q.k === 'fate' })[0]; if (!r || tgt.dead) return; /* 命格昇華（天命祭儀）：fate 列的 base 是昇華後的名稱，有同名狀態就附上 */
      var sub = r.base || of.n;
      if (e) { e.txt += '，' + tgt.name + ' 的「' + of.n + '」昇華為「' + sub + '」'; (e.fbur = e.fbur || []).push([tgt.side, tgt.i, of.n]) }
      var ar = of.rows.filter(function (q) { return q.k === 'fate_aoe' })[0]; if (ar && of.src) FBQ.push([of.src, tgt.side, ar.v, ar.el || '', sub]); /* 黑棘之殤：全場敵人受傷（行動結束後結算） */
      var hr = of.rows.filter(function (q) { return q.k === 'fate_heal' })[0]; /* 死生之賜：施法者全隊恢復魔攻 v 倍的生命 */
      if (hr && of.src && !of.src.dead) { var amt = stat(of.src, 'matk') * (hr.v || 0.5), hl = []; friends(of.src).forEach(function (f) { var g = heal(of.src, f, amt, e); if (g > 0) hl.push(f.name + ' 恢復 ' + g) }); if (e) { e.txt += (hl.length ? ' → ' + hl.join('、') : '（全隊生命已滿）'); (e.fheal = e.fheal || []).push(of.src.side) } }
      var sr = of.rows.filter(function (q) { return q.k === 'fate_self' })[0]; /* 白樺之息：宿主恢復最大生命 v、解除 1 個負面 */
      if (sr) { var g2 = heal(of.src || tgt, tgt, tgt.b.mhp * (sr.v || 0.2), e, true), dd2 = debuffs(tgt).filter(function (q) { return !q.swal && !q.banish && !q.rows.some(function (x) { return x.k === 'no_dispel' }) }), cl2 = dd2.length ? dd2[dd2.length - 1] : null; if (cl2) removeStatus(tgt, cl2); if (e) e.txt += ' → ' + tgt.name + (g2 ? ' 恢復 ' + g2 : ' 生命已滿') + (cl2 ? '、解除「' + cl2.n + '」' : '') }
      if (r.base && D.STS[r.base]) applyStatus(of.src || tgt, tgt, r.base, 2, 1, e, null, true) }
    var FBQ = [];
    function fateFlush() { if (!FBQ.length) return; var L = FBQ; FBQ = []; L.forEach(function (q) { var u = q[0]; if (u.dead) return; var side = q[1], pool = (side === 'm' ? M : P).filter(function (o) { return !o.dead && o.hp > 0 && !banished(o) && !swallowed(o) }); if (!pool.length) return;
        var e = line({ side: u.side, a: u.i, sk: 'fate_burst', ty: 'damage', thornB: 1, tg: pool.map(function (o) { return o.i }), txt: '「' + q[4] + '」爆發' });
        var sk = { id: 'fate_burst', n: q[4], t: 'enemy_all', p: '', ty: 'damage', kind: 'summon', parts: [{ d: 'm', e: q[3], r: q[2] }], hits: 1, sp: 0, cdN: 0 }; if (!D.EFF.fate_burst) D.EFF.fate_burst = [];
        doSkill(u, sk, pool, e); if (e._x) { e.txt += '，' + e._x.join('，'); delete e._x } e.hp = hpSnap() }) }
    function applyStatus(src, tgt, name, turns, chance, e, skName, sure) {
      var def = D.STS[name]; if (!def || tgt.dead) return false;
      /* 吞噬：只吞玩家；一隻怪肚子裡同時只能有一個人；已經在肚子裡的人什麼狀態都上不了 */
      var swl = def.rows.some(function (r) { return r.k === 'swallow' });
      if (swallowed(tgt)) return false;
      if (s0bn(tgt, def)) return false; /* 放逐中上不了新狀態 */
      if (banished(tgt) && def.rows.some(function (r) { return r.k === 'banish' })) return false; /* 已經在裂隙裡：不能再放逐一次（避免重放刷新回合、一直關住） */
      if (swl && (tgt.side !== 'p' || P.some(function (x) { return !x.dead && x.st.some(function (q) { return q.swal && q.src === src }) }))) return false;
      if (def.pol === 'debuff' && src && src.side !== tgt.side && tgt.special) { var imS = tgt.special.filter(function (x) { if (x.k !== 'st_immune') return false; var L = String(x.cond || '').split('|'); return L.indexOf(name) >= 0 || def.rows.some(function (r) { return L.indexOf(r.k) >= 0 }) })[0]; if (imS) { if (e) e.txt += '，' + tgt.name + ' 的「' + (D.SK[imS.id] ? D.SK[imS.id].n : '劍心通明') + '」免疫了「' + name + '」'; return false } } /* 劍心通明：免疫魅惑、恐懼、混亂、睡眠、目盲、噩夢、瘋狂 */
      if (def.pol === 'debuff' && src && src.side !== tgt.side && tgt.frenzy && !tgt._gbS && def.rows.some(function (r) { return CONTROL[r.k] || CCB[r.k] })) { if (e) e.txt += '，' + tgt.name + ' 的「' + tgt.frenzy + '」免疫了「' + name + '」'; return false } /* 殺戮狂宴：免疫所有控制（_gbS：防盾被打破的暈眩除外） */
      if (def.pol === 'debuff' && src && src.side !== tgt.side && tgt.guard > 0 && !tgt._gbS && (tgt.special || []).some(function (x) { return x.k === 'hollow' }) && def.rows.some(function (r) { return CONTROL[r.k] || CCB[r.k] })) { if (!sure && chance !== '' && chance != null && RND() >= num(chance)) return false; /* 本來就沒中：不用演出 */ if (e) { e.txt += '，' + tgt.name + ' 的「空虛之鎧」免疫了「' + name + '」'; e.xhl = e.xhl || []; if (e.xhl.indexOf(tgt.i) < 0) e.xhl.push(tgt.i) } return false } /* 空虛之鎧：防盾沒破時免疫所有控制 */
      if (def.pol === 'debuff' && src && src.side !== tgt.side && (tgt.special || []).some(function (x) { return x.k === 'faceless' }) && def.rows.some(function (r) { return r.k === 'charm' || r.k === 'fear' || r.k === 'confuse' || r.k === 'nightmare' })) { if (!sure && chance !== '' && chance != null && RND() >= num(chance)) return false; if (e) { e.txt += '，' + tgt.name + ' 的「無貌」免疫了「' + name + '」'; e.nnl = e.nnl || []; if (e.nnl.indexOf(tgt.i) < 0) e.nnl.push(tgt.i) } return false } /* 無貌（無面祭司）：免疫魅惑、恐懼、混亂、噩夢 */
      var ctl = def.rows.some(function (r) { return CONTROL[r.k] }), nob = def.rows.some(function (r) { return NOBOSS[r.k] });
      if (tgt.boss && nob) return false;
      /* 秘術護罩（debuff_block）：持續期間擋下敵人施加的新負面狀態 */
      if (tgt.st.some(function (x) { return !x.paused && x.rows.some(function (r) { return r.k === 'st_ward' && r.base === name }) })) return false; /* 冷卻：期間不會過熱 */
      if (def.pol === 'debuff' && src && src.side !== tgt.side && tgt.st.some(function (x) { return !x.paused && x.rows.some(function (r) { return r.k === 'debuff_block' || (r.k === 'debuff_block_sh' && x.shield > 0) /* 秘奧結界：護盾還在才擋 */ }) })) { if (e) e.txt += '，' + tgt.name + ' 的護罩抵擋了「' + name + '」'; return false }
      /* 樹之恩：發光的葉子擋下一次新的負面狀態（先用最快到期的那片） */
      if (def.pol === 'debuff' && src && src.side !== tgt.side) { var lv9 = tgt.st.filter(function (x) { return !x.paused && x.rows.some(function (r) { return r.k === 'leaf' }) }); if (lv9.length) { lv9.sort(function (p1, p2) { return (p1.leafP ? 1 : p1.turns) - (p2.leafP ? 1 : p2.turns) }); removeStatus(tgt, lv9[0]); if (e) { e.txt += '，' + tgt.name + ' 的「樹之恩」擋下了「' + name + '」'; (e.leafB = e.leafB || []).push([tgt.side, tgt.i]) } return false } }
      if (def.pol === 'debuff' && src && src.side !== tgt.side && def.rows.some(function (r) { return CCB[r.k] }) && tgt.st.some(function (x) { return !x.paused && x.rows.some(function (r) { return r.k === 'cc_block' }) })) { if (e) e.txt += '，' + tgt.name + ' 的「' + (tgt.st.filter(function (x) { return x.rows.some(function (r) { return r.k === 'cc_block' }) })[0] || {}).n + '」免疫了「' + name + '」'; return false } /* 無畏：免疫控制（整個狀態都擋，例如骨牢） */
      var ch = chance == null || chance === '' ? 1 : num(chance);
      if (src && src.mst && src.mst.debuff_chance && def.pol === 'debuff' && src.side !== tgt.side) ch = Math.min(1, ch + src.mst.debuff_chance.v); /* 咒術精通 */
      if (!sure) { if (tgt.boss && ctl) ch /= 2; if (RND() >= ch) return false } /* sure：深層凍結（必定凍結；護罩、免疫、黑曜七星照擋） */
      /* 黑曜七星：敵人施加的負面狀態消耗一顆星抵銷 */
      if (def.pol === 'debuff' && src && src.side !== tgt.side) { var ob9 = obsOf(tgt); if (ob9) { obsUse(tgt, ob9); if (e) e.txt += '，' + tgt.name + ' 的「' + ob9.n + '」抵銷了「' + name + '」'; return false } }
      var t = turns === 'attack' ? 'attack' : (parseInt(turns, 10) || 1);
      if (tgt.boss && def.rows.some(function (r) { return r.k === 'banish' }) && t !== 'attack') t = Math.min(t, 1);
      var omR = def.rows.filter(function (r) { return r.k === 'omen' })[0], omCap = omR ? (parseInt(omR.base, 10) || 8) : 0, omAdd = OMADD || 1;
      if (omR) { var om = tgt.st.filter(function (q) { return q.n === name })[0]; if (om) { om.stk = Math.min(omCap, (om.stk || 1) + omAdd); if (e) { e._st = e._st || {}; (e._st[name + ' ' + om.stk + ' 層'] = e._st[name + ' ' + om.stk + ' 層'] || []).push(tgt.name) } return true } } /* 死兆：每個敵人只有一個，疊層（不分施放者），最多 8 層 */
      if (def.rows.some(function (r) { return r.k === 'acid' })) { var ac = tgt.st.filter(function (q) { return q.n === name })[0]; if (ac) { ac.stk = Math.min(ACIDMAX, (ac.stk || 1) + 1); if (typeof t === 'number') ac.turns = Math.max(ac.turns, t); if (e) { e._st = e._st || {}; (e._st[name + ' ' + ac.stk + ' 層'] = e._st[name + ' ' + ac.stk + ' 層'] || []).push(tgt.name) } return true } } /* 已經有酸蝕：疊一層、刷新回合 */
      var stkR = def.rows.filter(function (r) { return r.k === 'stk' })[0]; /* 疊層狀態（蛛蝕）：不管誰上的都疊在同一個，最多 v 層，再疊時重新計時 */
      if (stkR) { var sk9 = tgt.st.filter(function (q) { return q.n === name })[0]; if (sk9) { sk9.stk = Math.min(stkR.v | 0 || 5, (sk9.stk || 1) + 1); if (typeof t === 'number') sk9.turns = Math.max(sk9.turns, t); sk9.fresh = tgt === nowAct; if (def.rows.some(function (r) { return r.k === 'mhp_rate' })) mhpSync(tgt); return true } }
      var capR = def.rows.filter(function (r) { return r.k === 'cap' })[0];
      if (capR) { var same = tgt.st.filter(function (x) { return x.n === name }); if (same.length >= (capR.v | 0)) { same.sort(function (p1, p2) { return p1.turns - p2.turns }); same[0].turns = t; same[0].fresh = tgt === nowAct; if (capR.base) capFire(tgt, capR.base, e); return true } } /* 疊層上限（預熱 3 層、光明 3 層）：滿了就刷新最舊的那層 */
      /* 命格（綴命祭祀）：每人同時只有一個命格；附上同一個只刷新，換成別的命格時舊的先獻祭（發動它的獻祭效果）再拿掉 */
      if (def.rows.some(function (r) { return r.k === 'fate' })) { var of9 = tgt.st.filter(function (q) { return q.rows.some(function (r) { return r.k === 'fate' }) })[0];
        if (of9) tgt.st.splice(tgt.st.indexOf(of9), 1) } /* 被不同命格替換：舊命格直接消失（只有天命祭儀才會獻祭） */
      var old = null; if (!def.rows.some(function (r) { return r.k === 'each' })) tgt.st.forEach(function (s) { if (s.n === name && s.src === src) old = s }); /* each：每層各自計時（風勢），每次都多一個 */
      var rows = def.rows.filter(function (r) { return !(r.base === 'not_boss' && tgt.boss) /* 縛風：王不吃命中下降 */ }).map(function (r) {
        var o = { k: r.k, v: r.v, el: r.el, dt: r.dt }; if (r.k === 'st_ward' || r.k === 'fate') o.base = r.base;
        if (r.k === 'dot' || r.k === 'hot' || r.k === 'banish' || r.k === 'shade') o.amt = r.base === 'mhp' ? r.v * tgt.b.mhp /* 幻獸木靈守護：照持有者最大生命 */ : r.v * (r.base === 'p_atk' ? stat(src, 'patk') : stat(src, 'matk'));
        if (r.k === 'shield') o.amt = r.base === 'hi_atk' ? r.v * Math.max(stat(src, 'patk'), stat(src, 'matk')) /* 幻獸：主人物攻、魔攻較高者 */ : r.base === 'm_atk' ? r.v * stat(src, 'matk') : r.base === 'p_atk' ? r.v * stat(src, 'patk') : r.base === 'mhp' ? r.v * tgt.b.mhp /* 振奮護盾：持有者最大生命 */ : r.base === 'pm_atk' ? r.v * pmAtk(src) /* 摩羯行軍：物攻＋魔攻 */ : r.v;
        return o;
      });
      var s = { n: name, src: src, turns: t, rows: rows, pol: def.pol, fresh: tgt === nowAct }; if (rows.some(function (r) { return r.k === 'acid' })) s.stk = 1; if (stkR) { s.stk = 1; s.stkM = true } if (omR) { s.omen = omR.v; s.stk = Math.min(omCap, omAdd) }
      rows.forEach(function (r) { if (r.k === 'lamb') s.lamb = true; if (r.k === 'pet_link') { s.pet = true; s.petV = r.v || 0.5 } if (r.k === 'shade') { s.stkM = true; s.stk = 1 } if (r.k === 'shadow') { s.shd = r.v | 0 || 2; s.stkM = true; s.stk = s.shd } if (r.k === 'deathcurse') s.dcurse = true; if (r.k === 'airborne') { s.air = true; var dvL = targetable(tgt.side === 'p' ? M.filter(function (x) { return !x.dead }) : P.filter(function (x) { return !x.dead }), D.SK.atk); tgt.dive = { t: dvL.length ? pickOne(dvL) : null, sk: 'skill' + (r.v | 0) } } /* 高空（獅鷲鷹揚）：施放當下就選好俯衝目標 */ if (r.k === 'hit_block') s.hb = r.v | 0; /* 聖堂守勢：可擋幾次傷害 */ if (r.k === 'shield') s.shield = r.amt; if (r.k === 'rand_res_rate') { s.randEl = pickOne(ELS); s.randV = r.v } });
      if (old) { var i = tgt.st.indexOf(old); tgt.st[i] = s } else tgt.st.push(s);
      if (src && rows.some(function (r) { return r.k === 'hunt_flag' })) U.forEach(function (o9) { if (o9 !== tgt) o9.st = o9.st.filter(function (q) { return !(q.n === name && q.src === src) }) }); /* 討伐：一位軍團長同時只有一面戰旗，插到新目標舊的就拔掉 */
      rows.forEach(function (r) { if (r.k === 'st_ward') tgt.st = tgt.st.filter(function (x) { return x.n !== r.base }) }); /* 冷卻：清除過熱 */
      if (capR && capR.base && tgt.st.filter(function (x) { return x.n === name }).length >= (capR.v | 0)) capFire(tgt, capR.base, e); /* 預熱疊滿 3 層：爆熱＋過熱 */
      if (tgt.mst && tgt.mst.rage_forge && !tgt._rfG && (name === '怒意' || name === '爆熱')) { tgt._rfG = 1; try { if (name === '怒意') { if (applyStatus(tgt, tgt, '預熱', 3, 1, e) && e) e.txt += '，「' + tgt.mst.rage_forge.n + '」' + tgt.name + ' 得到預熱' } else if (applyStatus(tgt, tgt, '怒意', 3, 1, e) && e) e.txt += '，「' + tgt.mst.rage_forge.n + '」' + tgt.name + ' 陷入怒意' } finally { tgt._rfG = 0 } } /* 熔爐狂怒（杜林加爾 60 精通）：得到怒意時 +1 預熱；爆熱時得到怒意 3 回合 */
      if (rows.some(function (r) { return r.k === 'obsidian' })) s.obs = 7; /* 黑曜七星：再次施放補滿七顆 */
      if (rows.some(function (r) { return r.k === 'mhp_rate' })) mhpSync(tgt);
      if (rows.some(function (r) { return r.k === 'banish' })) { s.banish = true; tgt.st.forEach(function (x) { if (x !== s) x.paused = true }) }
      if (swl) { s.swal = true; tgt.st.forEach(function (x) { if (x !== s) x.paused = true }); if (e) (e.swal = e.swal || []).push(tgt.i) }
      if (e) { e._st = e._st || {}; (e._st[name] = e._st[name] || []).push(tgt.name) }
      if (rows.some(function (r) { return r.k === 'stun' || r.k === 'sleep' || r.k === 'petrify' || r.k === 'seal' })) { var ch9 = tgt.st.filter(function (q) { return q.rows.some(function (r) { return r.k === 'chant' }) })[0]; if (ch9) { removeStatus(tgt, ch9); if (e) { e.txt += '，打斷了 ' + tgt.name + ' 的「' + ch9.n + '」'; (e.nbk = e.nbk || []).push(tgt.i) } } } /* 終焉禱文：詠唱中被暈眩、麻痺、凍結、睡眠、石化、封禁就中斷 */
      if (def.pol === 'debuff' && src && src.side === 'p' && tgt.side === 'm' && !tgt.dead) curseCheck(src, tgt); /* 怨咒崩流：負面狀態疊到 4 個以上 */
      if (def.pol === 'buff' && tgt.side === 'p' && rounds > 0 && !def.rows.some(function (r) { return r.k === 'display' })) envySee(tgt); /* 怨妒 */
      return true;
    }
    /* 怨妒（忌恨撕裂者）：我方得到增益就累積一層，同一次行動只算一次 */
    var ENQ = [];
    function envySee(t) { M.forEach(function (m) { if (m.dead || banished(m) || m._enA === ACTN) return; var x = (m.special || []).filter(function (q) { return q.k === 'envy' })[0]; if (!x) return; m._enA = ACTN; var nm = x.st || '怨妒', q0 = m.st.filter(function (q) { return q.n === nm })[0], n0 = q0 ? q0.stk : 0; if (!applyStatus(m, m, nm, 999, 1, null)) return; var n1 = m.st.filter(function (q) { return q.n === nm })[0].stk; if (n1 > n0) ENQ.push([m, t, x.id, nm, n1]) }) }
    /* 嫉妒之眼：搶得走的增益（純數值、護盾、回復類；不可驅散和職業機制的搶不走） */
    var STEALK = /(_atk_rate|_damage_rate|_reduce_rate|_res_rate|^crit_rate|^eva_rate|^hit_rate|^speed|^speed_rate|^heal_taken_rate|^dmg_taken_rate|^atk_flat|^str_rate|^int_rate|^hot|^shield|^lifesteal|^debuff_block)$/;
    function stealable(t) { return t.st.filter(function (q) { return q.pol === 'buff' && !q.paused && !q.banish && !q.swal && !q.air && q.rows.length && q.rows.every(function (r) { return STEALK.test(r.k) }) }) }
    function removeStatus(u, s) { var i = u.st.indexOf(s); if (i >= 0) u.st.splice(i, 1); if (s.rows.some(function (r) { return r.k === 'mhp_rate' })) mhpSync(u) }
    /* 黑曜七星：還有星星的那個狀態；用掉一顆，用完就消失 */
    function obsOf(u) { return u.st.filter(function (s) { return !s.paused && s.obs > 0 })[0] || null }
    function obsUse(u, s) { s.obs--; if (s.obs <= 0) removeStatus(u, s) }
    /* 生命上限加成（日冕祝福）：照狀態增減最大生命，加的時候生命一起加，拿掉時生命不超過上限 */
    function mhpSync(u) {
      var r = u.dead ? 0 : sv(u, 'mhp_rate'); if (!r && !u._mhpA) return;
      if (u._mhp0 == null) u._mhp0 = u.b.mhp - (u._mhpA || 0);
      var want = Math.round(u._mhp0 * r), d = want - (u._mhpA || 0); if (!d) return;
      var g0 = Math.max(0, want) - Math.max(0, u._mhpA || 0); /* 虛蝕退掉時只還生命上限，不會順便補血 */
      u.b.mhp += d; u._mhpA = want; if (g0 > 0 && !u.dead) u.hp += g0; else u.hp = Math.min(u.hp, u.b.mhp);
      if (!want) delete u._mhp0;
    }
    function debuffs(u) { return u.st.filter(function (s) { return s.pol === 'debuff' && !s.paused }) }
    function hasHot(u) { return u.st.some(function (s) { return s.rows.some(function (r) { return r.k === 'hot' }) }) }
    function banished(u) { return u.st.some(function (s) { return s.banish || s.swal || s.air }) }
    function airborne(u) { return u.st.some(function (s) { return s.air && !s.paused }) } /* 高空：任何攻擊、技能都打不到 */
    function swallowed(u) { return u.st.some(function (s) { return s.swal }) }
    function ctrl(u, k) { return u.st.some(function (s) { return !s.paused && s.rows.some(function (r) { return r.k === k || (k === 'sleep' && r.k === 'nightmare') }) }) } /* 噩夢：跟睡眠一樣不能行動（打醒的規則另外寫在 hurt） */

    /* --- 陣營與選目標 --- */
    function foes(u) { var a = u.side === 'p' ? M : P; return a.filter(function (x) { return !x.dead }) }
    function friends(u) { var a = u.side === 'p' ? P : M; return a.filter(function (x) { return !x.dead }) }
    /* 放逐（不含吞噬）：還是能被打，但只有魔法傷害有效、而且 ×2；純物理招式選目標時盡量避開 */
    function s0bn(t, def) { return banishedOnly(t) && !def.rows.some(function (r) { return r.k === 'banish' }) }
    function banishedOnly(u) { return u.st.some(function (s) { return s.banish }) }
    function voidF(u) { return has(u, 'void_form') } /* 虛空：免疫物理、受到的魔法傷害 ×3，照樣可以行動 */
    function hasMag(sk) { return !!(sk && sk.parts && sk.parts.some(function (x) { return x.d === 'm' })) }
    function targetable(list, sk) { list = list.filter(function (x) { return !airborne(x) }); var mg = hasMag(sk), ok = list.filter(function (x) { return !swallowed(x) && !((banishedOnly(x) || voidF(x)) && !mg) }); return ok.length ? ok : list.filter(function (x) { return !swallowed(x) }).length ? list.filter(function (x) { return !swallowed(x) }) : list }
    /* 謊言：自動補師避開中了謊言的人（倒下的不算；大家都中就照舊） */
    function noLie(L) { var g = L.filter(function (x) { return x.dead || !has(x, 'heal_flip') }); return g.length ? g : L }
    /* 寵兒：pet_mine = 自己的寵兒；pet_new = 攻擊力最高、還不是任何人寵兒的怪物同伴（不選其他貴婦、首領） */
    function petPick(u, k) { var L = (u.side === 'm' ? M : P).filter(function (x) { return x !== u && !x.dead && !x.undead && !banished(x) });
      if (k === 'pet_mine') return L.filter(function (x) { return x.st.some(function (q) { return q.pet && q.src === u }) }).slice(0, 1);
      L = L.filter(function (x) { return !x.boss && !(x.special || []).some(function (q) { return q.k === 'greed' }) && !x.st.some(function (q) { return q.pet }) });
      return L.length ? [L.reduce(function (b, x) { return Math.max(stat(x, 'patk'), stat(x, 'matk')) > Math.max(stat(b, 'patk'), stat(b, 'matk')) ? x : b })] : [] }
    function pickTargets(u, sk, charmed, confused) {
      if (sk.p === 'pet_new' || sk.p === 'pet_mine') return petPick(u, sk.p); /* 慾孽貴婦：寵愛、恩寵之鞭只會對怪物同伴 */
      var t = sk.t, F = charmed ? friends(u) : foes(u), A = charmed ? foes(u) : friends(u); if (sk.ty === 'heal' && t !== 'ally_all') A = noLie(A);
      if (charmed) F = F.filter(function (x) { return x !== u });
      var stn = ((D.EFF[sk.id] || []).filter(function (e) { return e.effect_kind === 'status' })[0] || {}).status_name;
      if (confused && t !== 'self') { var all = U.filter(function (x) { return !x.dead && x !== u }); if (!all.length) return []; return t === 'enemy_all' || t === 'ally_all' || t === 'ally_others' ? all : [pickOne(all)] }
      if (t === 'self') return [u];
      if (t === 'enemy_all') return targetable(F, { parts: [{ d: 'm' }] }); /* 全體招式照樣打到放逐中的（物理部分會顯示無效） */
      if (t === 'ally_all') return A;
      if (t === 'ally_others') return A.filter(function (x) { return x !== u });
      if (t === 'ally_single') { if (sk.p === 'fate_cleanse') { var Dq = A.filter(function (x) { return debuffs(x).some(function (q) { return !q.swal && !q.banish && !q.rows.some(function (r) { return r.k === 'no_dispel' }) }) }); if (Dq.length) { var mxd = Math.max.apply(null, Dq.map(function (x) { return debuffs(x).length })); return [choose(Dq.filter(function (x) { return debuffs(x).length === mxd }), 'lowest_hp', stn)] } var A4 = A.filter(function (x) { return x !== u }); return [choose(A4.length ? A4 : A, 'fate_target', stn)] } /* 冬青之命：先給負面最多的人（含自己），沒人有負面就照命格的選法 */ if (sk.p === 'fate_target') { var A3 = A.filter(function (x) { return x !== u }); if (A3.length) return [choose(A3, sk.p, stn)] } /* 命格：優先給自己以外的隊友（補師自己魔攻高，不然常常給到自己） */ return A.length ? [choose(A, sk.p, stn)] : [] }
      if (t === 'ally_any') { var DA = (u.side === 'p' ? P : M).filter(function (x) { return x.dead && !x.summoned }); if (DA.length) return [DA.reduce(function (a, b) { return (b._dt || 0) < (a._dt || 0) ? b : a })]; if (!A.length) return []; var nfA = A.filter(function (x) { return !x.st.some(function (q) { return q.rows.some(function (r) { return r.k === 'fate' }) }) }); return [(nfA.length ? nfA : A).reduce(function (a, b) { return b.hp / b.b.mhp < a.hp / a.b.mhp ? b : a })] } /* 白樺之命：有人倒下先救最早倒下的；否則沒有命格、生命比例最低的 */
      if (t === 'ally_dead') { var DD = (u.side === 'p' ? P : M).filter(function (x) { return x.dead && !x.summoned }); return DD.length ? [DD.reduce(function (a, b) { return (b._dt || 0) < (a._dt || 0) ? b : a })] : [] } /* 復生術：陣亡的隊友 */
      if (t === 'ally_other_single') { var A2 = A.filter(function (x) { return x !== u && !x.dead }); return A2.length ? [choose(A2, sk.p, stn)] : [] } /* 自己以外的一名同伴（牧羊權柄） */
      if (t === 'enemy_single') {
        var c = targetable(F, sk); if (!c.length) return [];
        var tn = c.filter(function (x) { return has(x, 'taunt') }); if (tn.length && !charmed) c = tn;
        else if (u.side === 'm' && !charmed && stn !== '處刑') { var xq = c.filter(function (x) { return has(x, 'exe_mark') }); if (xq.length) c = xq } /* 處刑令：怪物的單體攻擊優先打被標記的人（嘲諷優先） */
        return [choose(c, sk.p, stn)];
      }
      return [];
    }
    function choose(list, pick, stn) {
      if (pick === 'boss_high') { var bl = list.filter(function (x) { return x.boss }); return (bl.length ? bl : list).reduce(function (b, x) { return x.hp > b.hp ? x : b }) } /* 王獵閃光：優先打王，沒有王打血最多的 */
      if (pick === 'boss_debuff') { var bl2 = list.filter(function (x) { return x.boss }); if (bl2.length) return bl2.reduce(function (b, x) { return x.hp > b.hp ? x : b }); var mx = Math.max.apply(null, list.map(function (x) { return debuffs(x).length })); return pickOne(list.filter(function (x) { return debuffs(x).length === mx })) } /* 質量崩解：優先打王，沒有王打負面狀態最多的 */
      if (pick === 'prefer_hunt') { var hf = list.filter(function (x) { return x.st && x.st.some(function (q) { return !q.paused && q.rows.some(function (r) { return r.k === 'hunt_flag' }) }) }); if (hf.length) return hf.reduce(function (b, x) { return x.hp > b.hp ? x : b }) } /* 審判之槍：優先打插著戰旗的目標 */
      if (pick === 'most_debuff') { var md = Math.max.apply(null, list.map(function (x) { return debuffs(x).length })); return list.filter(function (x) { return debuffs(x).length === md }).reduce(function (b, x) { return x.hp > b.hp ? x : b }) } /* 死魂收割：負面最多的，一樣多打血最多的 */
      if (pick === 'fate_enemy') { var nf2 = list.filter(function (x) { return !x.st.some(function (q) { return q.rows.some(function (r) { return r.k === 'fate' }) }) }); return (nf2.length ? nf2 : list).reduce(function (b, x) { return x.hp > b.hp ? x : b }) } /* 黑刺李之命：先打還沒有凶命、血最多的敵人 */
      if (pick === 'fate_target') { var nf = list.filter(function (x) { return !x.st.some(function (q) { return q.rows.some(function (r) { return r.k === 'fate' }) }) }); /* 橡樹之命：先給還沒有命格、攻擊力最高的隊友；大家都有就給血量比例最低的 */
        if (nf.length) return nf.reduce(function (b, x) { return Math.max(stat(x, 'patk'), stat(x, 'matk')) > Math.max(stat(b, 'patk'), stat(b, 'matk')) ? x : b });
        return list.reduce(function (b, x) { return x.hp / x.b.mhp < b.hp / b.b.mhp ? x : b }, list[0]) }
      if (pick === 'most_buff') { var mb = Math.max.apply(null, list.map(function (x) { return stealable(x).length })); return pickOne(list.filter(function (x) { return stealable(x).length === mb })) } /* 嫉妒之眼 */
      if (pick === 'most_hurt') { var mh9 = Math.max.apply(null, list.map(function (x) { return x._hP || 0 })); return pickOne(list.filter(function (x) { return (x._hP || 0) === mh9 })) } /* 舊痛重演：上一回合受傷最重的人 */
      if (pick === 'in_night') { var nn9 = list.filter(function (x) { return has(x, 'nightmare') }); if (nn9.length) return pickOne(nn9) } /* 啃食恐懼：優先咬在噩夢裡的人 */
      if (pick === 'lowest_hp') return list.reduce(function (b, x) { return x.hp / x.b.mhp < b.hp / b.b.mhp ? x : b }, list[0]);
      if (pick === 'prefer_without_status' && stn) { var w = list.filter(function (x) { return !x.st.some(function (s) { return s.n === stn }) }); if (w.length) return pickOne(w) }
      if (pick === 'prefer_with_debuff') { var d = list.filter(function (x) { return debuffs(x).length }); if (d.length) return pickOne(d) }
      return pickOne(list);
    }

    /* --- 傷害 --- */
    var SEGN = 0; /* 每一段攻擊（每個傷害數字）一個編號：防盾一段只扣一層 */
    var GSK = null; /* 這一段傷害來自哪一招（防盾用） */
    function dmgOnce(a, d, parts, sk, o) { SEGN++; GSK = sk && sk.id ? sk : null;
      /* o: {mult, extraCrit, sure, noReact} → {miss, crit, amt, blocked, absorbed, txt} */
      o = o || {};
      if (swallowed(d)) return { amt: 0, void: true };
      if (banishedOnly(d)) { parts = parts.filter(function (x) { return x.d === 'm' }); if (!parts.length) return { amt: 0, void: true }; o = Object.assign({}, o, { mult: (o.mult || 1) * 3, noReact: true }) } /* 放逐中：物理無效、魔法 ×2、不會反應 */
      else if (voidF(d)) { parts = parts.filter(function (x) { return x.d === 'm' }); if (!parts.length) return { amt: 0, void: true }; o = Object.assign({}, o, { mult: (o.mult || 1) * 3 }) } /* 虛空 */
      var isP = parts.some(function (x) { return x.d === 'p' }), isM = parts.some(function (x) { return x.d === 'm' });
      var r = { miss: false, crit: false, amt: 0 };
      if (!o.sure && !sk.sure) { var hc = 1 - stat(d, 'eva') + stat(a, 'hit') + sv(d, 'hit_taken_rate') + (a.boss && a.side === 'm' ? 0.2 : 0) /* 首領的命中 +20 個百分點（壓制高閃避） */ + (o.hitAdd || 0) /* 獵物標記 */; if (RND() >= clamp(hc, 0.05, 1)) { r.miss = true; return r } }
      /* 反應技（受擊前） */
      var re = o.noReact ? null : react(d, a, isP, isM, parts);
      if (re && re.block) { r.blocked = true; r.re = re; return r }
      var cr = a.fixCr != null ? a.fixCr /* 冥界使骸：固定暴擊率 */ : stat(a, 'crit') + (sk.cr || 0) + (o.extraCrit || 0) + sv(d, 'crit_taken_rate');
      var sureCrit = o.sureCrit || has(a, 'sure_crit_next');
      r.crit = sureCrit || RND() < cr;
      var mysS = r.crit && a.st ? a.st.filter(function (q) { return q.n === '秘識' && !q.paused })[0] : null, mysV = 0; if (mysS) { mysV = (mysS.rows.filter(function (q) { return q.k === 'mys_cdmg' })[0] || { v: 0.5 }).v * (mysS.stk || 1); r.mys = mysS.stk || 1; removeStatus(a, mysS) } /* 秘識：傷害暴擊時一次用掉全部層數，每層暴傷 +50% */
      var cm = r.crit && a.fixCd != null ? 1 + a.fixCd /* 冥界使骸：固定暴傷 */ : r.crit ? 1 + mysV + stat(a, 'cdmg') + (sk.cd || 0) + (o.cdAdd || 0) /* 白虎凶牙噬：低血量目標的暴擊傷害 */ + (a.mst && a.mst.debuff_chance && a.mst.debuff_chance.v2 && debuffs(d).length ? a.mst.debuff_chance.v2 : 0) /* 咒術精通：對有負面狀態的敵人爆傷 +200% */ : 1, tot = 0, byEl = {};
      parts.forEach(function (x) {
        var atk = x.d === 'm' ? stat(a, 'matk') : stat(a, 'patk'), inc = x.d === 'm' ? stat(a, 'mdmg') : stat(a, 'pdmg'), red = x.d === 'm' ? stat(d, 'mred') : stat(d, 'pred');
        if (o.redPierce && red > 0) red = Math.max(0, red - o.redPierce); if (a.tsF === 'thu' && x.d === 'p' && red > 0) red = Math.max(0, red - (a.tsS ? a.tsS.v || 0.15 : 0.15)); /* 雷遁：無視 15% 物理減傷 */ /* 無視減傷（爆炎轟 20%、裂空俯衝全部）：只扣掉正的減傷 */
        var rs0 = resOf(d, x.e); if (x.e === 'wind') rs0 = windIgn(a, d, rs0); if (o.resIgnore && rs0 > 0) rs0 = 0; if (o.resCut && rs0 > 0) rs0 = Math.max(0, rs0 - o.resCut); /* 邪法矛：無視 30% 黑暗抗性 */ /* 無視屬性抗性（爆炎轟）：正的抗性當作 0 */
        var v = (a.side === 'm' && vjA().holy ? 1 - VJ.aOut : 1) /* 聖裁靈氣：敵人造成的傷害 −15% */ * atk * x.r * (1 + inc) * (1 + sv(a, 'next_dmg')) /* 晶角共鳴：下一次傷害 ×1.5 */ * (1 - Math.min(red, 0.9)) * (1 - Math.min(rs0 - (x.e ? (o.resPierce || 0) : 0), rs0 >= 1 ? 1 : 0.9)) /* 抗性 100%（褻瀆之光的暗）= 完全免疫 */ * (1 + sv(d, 'dmg_taken_rate') + curseField(d) + sv(d, 'rift_taken') /* 秘法裂痕 +12%（持續傷害不吃） */ + sv(d, 'hunt_taken') /* 討伐：受到傷害 +10%（跟易傷分開、一起算；持續傷害不吃） */ + sv(d, x.d === 'm' ? 'm_dmg_taken_rate' : 'p_dmg_taken_rate')) * cm * (o.mult || 1) * (a._mysB && sk && a._mysB.id === sk.id ? a._mysB.m : 1) /* 秘識解放：每層秘識 +0.3 倍 */ * (x.d === 'm' && d.special ? d.special.reduce(function (t9, p9) { return p9.k === 'm_taken' ? t9 * (1 + p9.v) : t9 }, 1) : 1) /* 龍鱗 */ * (a.side !== d.side ? 1 - Math.min(sv(d, 'orb_red'), 0.9) : 1) /* 天球秘儀：敵人攻擊 −50% */ * (0.95 + RND() * 0.1) * (a._ebst && x.e && a._ebst[x.e] ? 1 + a._ebst[x.e] : 1) /* 精靈共鳴：該屬性 +40% */ * (x.e === 'light' && a._holy ? 1 + a._holy : 1) /* 聖光蓄能 */ * (x.d === 'm' && a._aby ? 1 + a._aby : 1) /* 深淵之力 */;
        if (a._bkm !== 0 && a.special) { if (a._bkm == null) { var bk = a.special.filter(function (x) { return x.k === 'hundred_mark' })[0]; a._bkm = bk ? (bk.v || 0.05) : 0; a._bkc = bk ? parseInt(bk.cond, 10) || 5 : 0 } if (a._bkm) v *= 1 + Math.min(a._bkc, debuffs(d).length) * a._bkm } /* 百鬼之印：敵人每 1 個負面狀態傷害 +5%（最多 5 個） */
        if (a.tsF === 'sha' && d.hp < d.b.mhp * 0.5) v *= 1 + (a.tsS ? num(a.tsS.cond) || 0.2 : 0.2); /* 影遁：對生命 50% 以下的敵人增傷 20% */
        if (re && re.refl) re.reflAmt = (re.reflAmt || 0) + v * re.refl;
        if (re && re.reduce) v *= 1 - re.reduce;
        byEl[x.e] = (byEl[x.e] || 0) + v; tot += v;
      });
      if (re && re.absorb) { var ab = 0; re.absorb.forEach(function (el) { ab += byEl[el] || 0 }); if (ab > 0) { tot -= ab; r.absorbed = Math.round(ab); heal(d, d, ab, null, true) } }
      r.amt = Math.max(tot > 0 ? 1 : 0, Math.round(tot)); r.re = re; if (r.amt > 0 && a.side !== d.side) orbMark(d); if (r.amt > 0 && a.side === 'p' && d.side === 'm') riftEcho(a, d);
      return r;
    }
    /* 風勢：每層無視風抗 v，只抵銷「原本的」風抗（最低到 0）；負面狀態的減抗（縛風）另外再扣 */
    function windIgn(a, d, rs) { var wi = sv(a, 'wind_ign'); if (!(wi > 0)) return rs; var neg = 0; d.st.forEach(function (s) { if (!s.paused && s.pol === 'debuff') s.rows.forEach(function (r) { if (r.k === 'wind_res_rate' && r.v < 0) neg += r.v }) }); var base = rs - neg; if (base > 0) base = Math.max(0, base - wi); return base + neg }
    function windN(u) { return u.st.filter(function (s) { return s.n === '風勢' && !s.paused }).length }
    /* 獵物標記：t 身上由 u 標記的（每個獵人各算各的），回傳增傷值 */
    function preyV(t, u) { var s = t.st.filter(function (q) { return !q.paused && q.src === u && q.rows.some(function (r) { return r.k === 'prey' }) })[0]; return s ? (s.rows.filter(function (r) { return r.k === 'prey' })[0].v || 0.15) : 0 }
    /* 樞機神使：技能治療（過量恩典：溢出轉神聖護盾，上限目標最大生命 35%、3 回合）；u._didHeal 給聖光蓄能判斷 */
    /* 命力分流（綴命祭祀 Lv5）：自己主動施放單體治療時，把完整治療量（含暴擊、不扣溢出）的 value 比例分給其他每位隊友（含自己），不再吃受治療加成 */
    function lifeFlow(u, mt, v, e) { var lf = u.special && u.special.filter(function (x) { return x.k === 'life_flow' })[0]; if (!lf || !e || !mt || !(v > 0)) return;
      var amt = v * (lf.v || 0.25), out = [], to = [];
      friends(u).forEach(function (f) { if (f === mt || f.dead || banished(f)) return; NC = { h: 1 }; var g = heal(u, f, amt, e, true); NC = null; if (g) { out.push(f.name + ' 恢復 ' + g); addStat(e, u, 'heal', g, '命流') } if (f.side === 'p') to.push(f.i) });
      if (out.length) e.txt += '，命力分流 → ' + out.join('、'); if (mt.side === 'p' && to.length) (e.lflow = e.lflow || []).push({ f: mt.i, t: to }) }
    function skHeal(u, t, v, e) { if (t.dead) return 0; var want = healCalc(t, v), got = heal(u, t, v); u._didHeal = 1; var og = u.special && u.special.filter(function (x) { return x.k === 'over_grace' })[0], over = want - got;
      if (og && over > 0 && !t.dead) { var cap = Math.round(t.b.mhp * (og.v || 0.35)), sh = t.st.filter(function (q) { return q.n === '神聖護盾' && !q.paused })[0];
        if (sh) { sh.shield = Math.min(cap, (sh.shield || 0) + over); sh.turns = 3; sh.fresh = t === nowAct } else if (applyStatus(u, t, '神聖護盾', 3, 1, null)) { sh = t.st.filter(function (q) { return q.n === '神聖護盾' })[0]; if (sh) sh.shield = Math.min(cap, over) }
        if (sh && e) (e.gsh = e.gsh || []).push([t.side, t.i]) }
      return got }
    function holyN(u) { var s = u.st.filter(function (q) { return q.n === '聖光' && !q.paused })[0]; return s ? s.stk || 1 : 0 }
    function holyAdd(u, e) { var hs = u.special && u.special.filter(function (x) { return x.k === 'holy_stack' })[0]; if (!hs || u.dead) return; var s = u.st.filter(function (q) { return q.n === '聖光' })[0];
      if (s) s.stk = Math.min(parseInt(hs.cond, 10) || 5, (s.stk || 1) + 1); else if (applyStatus(u, u, '聖光', 999, 1, null)) { s = u.st.filter(function (q) { return q.n === '聖光' })[0]; if (s) s.stk = 1 }
      if (s && e) (e._x = e._x || []).push('聖光 ' + s.stk + ' 層') }
    /* 破防：防盾打光 → 暈眩 1 回合（王也吃）、「破防」3 回合（自己的行動算），結束時防盾回滿 */
    function guardBreak(d, src) { var e = ev[ev.length - 1]; d.guard = 0; applyStatus(src, d, '破防', 3, 1, null, null, true); d._gbS = 1; var stn = !(d.special || []).some(function (x) { return x.k === 'brk_nostun' }) /* brk_nostun：破防也不會暈（目前沒有怪在用） */ && applyStatus(src, d, '暈眩', 1, 1, null, null, true); d._gbS = 0;
      if (e) { (e._x = e._x || []).push(d.name + ' 的防盾被打破！破防' + (stn ? '（暈眩 1 回合）' : '')); (e.gbrk = e.gbrk || []).push([d.i, NC && NC.h || 0]) } }
    /* 奧義值 */
    function ugAdd(u, v) { if (!u || !u.ult || u.dead || !(v > 0)) return; u.ug = Math.min(100, (u.ug | 0) + v) }
    /* 討伐（聖光軍團長 破曉戰旗）：打有戰旗的敵人，出手的人奧義值 +5；不是插旗者本人時插旗者再 +2；同一個人每次行動只算一次 */
    function pgAdd(u, n, e, why) { if (!u.pgm || u.dead || !(n > 0)) return 0; var p0 = u.pg | 0; u.pg = Math.min(u.pgm, p0 + n); var got = u.pg - p0; if (got > 0 && e) { (e.pgg = e.pgg || []).push([u.i, u.pg, got]); (e._x = e._x || []).push((why ? '「' + why + '」' : '') + u.name + ' 防盾值 +' + got + '（' + u.pg + ' 層）') } return got } /* 聖光軍團長：獲得防盾值 */
    function dawnTick(u, e, nm) { /* 晨曦守望：全隊回復各自最大生命 7%（不吃治療加成、不暴擊），自己防盾值 +1 */ var tot = 0; friends(u).forEach(function (q) { if (banished(q)) return; var g = heal(u, q, q.b.mhp * 0.07, null, true); if (g) { tot += g; addStat(e, u, 'heal', g, nm || '晨曦守望') } }); var pg = pgAdd(u, 1, null); e.dawn = [u.i, u.pg]; (e._x = e._x || []).push('「' + (nm || '晨曦守望') + '」全隊恢復生命' + (pg ? '，' + u.name + ' 防盾值 +1（' + u.pg + ' 層）' : '')); if (pg) (e.pgg = e.pgg || []).push([u.i, u.pg, pg]) }
    function huntFlags(t) { return t && t.st ? t.st.filter(function (q) { return !q.paused && q.rows.some(function (r) { return r.k === 'hunt_flag' }) }) : [] }
    function huntBurstPre(u, sk, tg) { if (!(D.EFF[sk.id] || []).some(function (r) { return r.effect_kind === 'bonus' && r.effect === 'hunt_burst' })) return null; var t = tg && tg[0]; return t && t.side !== u.side && huntFlags(t).length ? t : null }
    function hburstLine(u, t0, sk) { /* 審判之槍：移除討伐、奧義值 +10，戰旗爆出一圈衝擊波打敵方全體 0.5 倍光屬性物理 */
      var r0 = (D.EFF[sk.id] || []).filter(function (r) { return r.effect_kind === 'bonus' && r.effect === 'hunt_burst' })[0], v = num(r0 && r0.value) || 0.5;
      huntFlags(t0).forEach(function (q) { removeStatus(t0, q) }); ugAdd(u, 10);
      var L = foes(u).filter(function (t) { return !t.dead && !banished(t) && !airborne(t) }), out = [];
      var r = line({ side: u.side, a: u.i, rk: 'hburst', hf: t0.i, ty: 'damage', tg: L.filter(function (t) { return t.side === 'm' }).map(function (t) { return t.i }), txt: '' });
      L.forEach(function (t) { var x = dmgOnce(u, t, [{ d: 'p', e: 'light', r: v }], { cr: 0, cd: 0 }, { noReact: true });
        if (x.miss) { numAdd(t, 0, 'miss'); out.push(t.name + ' 閃開'); return } if (x.void) { out.push(t.name + ' 無效'); return }
        NC = { el: 'light', dt: 'p', c: x.crit }; var rl = x.amt ? hurt(t, x.amt, u) : 0; out.push(t.name + (x.crit ? ' 暴擊！' : ' ') + rl); addStat(r, u, 'dmg', rl, sk.n); addStat(r, t, 'taken', rl, u.name + ' ' + sk.n); checkDeath(t, r) });
      r.txt = u.name + ' 引爆了 ' + t0.name + ' 身上的戰旗（討伐解除、奧義值 +10）：' + out.join('、') + ' 傷害'; flushSt(r); flushRel(r); r.hp = hpSnap() }
    /* 榮光遠征（奧義）：存活的隊友各自用自己的數值，對敵方全體打 1 倍光物理 + 1 倍光魔法（分開判定暴擊；招式本身的暴擊率 +20%、暴傷 +100% 也算進去）；
       在軍團長自己的兩段之前結算，跳字 h = 2 + 2×順序（軍團長自己是 h 0、1） */
    function gloryAllies(u, sk, e) {
      var r0 = (D.EFF[sk.id] || []).filter(function (r) { return r.effect_kind === 'bonus' && r.effect === 'glory_march' })[0]; if (!r0 || u.side !== 'p') return;
      var v = num(r0.value) || 1, AL = P.filter(function (x) { return x !== u && !x.dead && !x.summoned && !banished(x) && !swallowed(x) && x.hp > 0 }), out = [];
      e.glA = AL.map(function (x) { return x.i });
      AL.forEach(function (a, j) { var hs = [];
        [['p', 0], ['m', 1]].forEach(function (pq) { if (a.dead) return;
          targetable(foes(u), sk).filter(function (t) { return !t.dead && t.hp > 0 }).forEach(function (t) {
            var x = dmgOnce(a, t, [{ d: pq[0], e: 'light', r: v }], sk, { noReact: true }), hh = 2 + j * 2 + pq[1];
            if (x.miss) { numAdd(t, 0, 'miss', { h: hh }); return } if (x.void || !x.amt) return;
            NC = { el: 'light', dt: pq[0], c: x.crit, h: hh }; var rl = hurt(t, x.amt, a); hs.push(t.name + (x.crit ? ' 暴擊 ' : ' ') + rl);
            addStat(e, a, 'dmg', rl, sk.n); addStat(e, t, 'taken', rl, a.name + ' ' + sk.n); checkDeath(t, e) }) });
        if (hs.length) out.push(a.name + '：' + hs.join('、')) });
      NC = null; if (out.length) (e._x = e._x || []).push('號令隊友進攻 → ' + out.join('；'))
    }
    /* ===== 符文鍛造者：刻符文 → 用相剋元素打觸發反應 =====
       火＋冰＝凍融（冰屬性物理 0.7、融甲 2 回合）、火＋雷＝超載（火屬性物理 1.0）、冰＋雷＝磁導（雷屬性物理 0.7、磁化 2 回合）；
       一隻敵人同時只有一枚符文；觸發會消耗符文；同一次行動對同一隻只觸發一次；持續傷害不觸發；反應傷害用刻符者的數值、算在刻符者身上 */
    var RUNE_N = { fire: '火焰符文', frost: '冰霜符文', lightning: '雷電符文', doom: '厄運符文' }, RXT = { 'fire>frost': 'melt', 'frost>fire': 'melt', 'fire>lightning': 'over', 'lightning>fire': 'over', 'frost>lightning': 'mag', 'lightning>frost': 'mag', 'fire>fire': 'burn', 'frost>frost': 'seal', 'lightning>lightning': 'chain' },
      CURSE_N = { fire: '火焰詛咒', frost: '冰霜詛咒', lightning: '雷電詛咒', wind: '疾風詛咒', nature: '自然詛咒', light: '光明詛咒', dark: '暗影詛咒' }; /* 同屬性：火＋火爆燃、冰＋冰冰封、雷＋雷雷鏈；厄運符文：任何元素都觸發「災厄應驗」 */
    var RXD = { melt: { n: '凍融', e: 'frost', r: 0.7, st: '融甲' }, over: { n: '超載', e: 'fire', r: 1.0 }, mag: { n: '磁導', e: 'lightning', r: 0.7, st: '磁化' },
      burn: { n: '爆燃', e: 'fire', r: 0.8, aoe: 1 } /* 火＋火：全體 0.8 倍火焰物理 */, seal: { n: '冰封', e: 'frost', r: 0.7, ctl: '凍結', ch: 0.3 } /* 冰＋冰：30% 凍結 1 回合（首領減半） */,
      chain: { n: '雷鏈', e: 'lightning', r: 0.7, bn: 2, br: 0.5, ctl: '麻痺', ch: 0.3 } /* 雷＋雷：再彈到另外 2 隻（0.5 倍），被打到的各 30% 麻痺 1 回合（首領減半） */,
      doom: { n: '災厄應驗', r: 0.8, aoe: 1, curse: 1 } /* 厄運符文：觸發元素的全體 0.8 倍物理＋該元素詛咒 3 回合 */ }, RXB = 0;
    function runeOf(d) { return d.st.filter(function (s) { return !s.paused && s.rows.some(function (r) { return r.k === 'rune_mark' }) })[0] || null }
    function runeReact(d, src, el, h) {
      if (RXB || d.side !== 'm' || d.dead || d.hp <= 0 || d._rxA === ACTN) return; var rs = runeOf(d); if (!rs) return; var rel = (rs.rows.filter(function (r) { return r.k === 'rune_mark' })[0] || {}).el, rk = rel === 'doom' ? (CURSE_N[el] ? 'doom' : null) : RXT[rel + '>' + el]; if (!rk) return;
      var C = rs.src; if (!C || C.dead) return; d._rxA = ACTN; removeStatus(d, rs); var X = RXD[rk], amp = 0; (C.special || []).forEach(function (x) { if (x.k === 'rune_amp') amp += x.v || 0 });
      var e = ev[ev.length - 1], NC0 = NC; RXB = 1;
      var XE = X.e || el, oth = [], hitL = [d], ex = [];
      if (X.aoe) oth = M.filter(function (o) { return o !== d && !o.dead && o.hp > 0 && !banished(o) && !swallowed(o) });
      else if (X.bn) { var pool = M.filter(function (o) { return o !== d && !o.dead && o.hp > 0 && !banished(o) && !swallowed(o) }); for (var bi = 0; bi < X.bn && pool.length; bi++) oth.push(pool.splice(Math.floor(RND() * pool.length), 1)[0]) }
      var one = function (t, r, hh) { var x = dmgOnce(C, t, [{ d: 'p', e: XE, r: r * (1 + amp) }], { id: 'rune_rx', n: X.n }, { noReact: true, sure: true }); if (x.void || !(x.amt > 0)) return ''; NC = { el: XE, dt: 'p', c: x.crit, h: hh, rx: 1 }; var rl = hurt(t, x.amt, C); NC = null;
        if (e) { addStat(e, C, 'dmg', rl, '符文反應‧' + X.n); addStat(e, t, 'taken', rl, C.name + ' ' + X.n) } return (x.crit ? '暴擊 ' : '') + rl };
      var t1 = one(d, X.r, h || 0); if (e && t1) (e._x = e._x || []).push(d.name + ' 的「' + rs.n + '」觸發【' + X.n + '】' + t1);
      oth.forEach(function (o, k) { var tx = one(o, X.bn ? X.br : X.r, X.bn ? (h || 0) + 1 + k : (h || 0)); if (tx) { ex.push(o.name + ' ' + tx); hitL.push(o) } if (o.hp <= 0 && !o.dead) checkDeath(o, e) });
      if (e && ex.length) (e._x = e._x || []).push('【' + X.n + '】波及 ' + ex.join('、'));
      if (e) (e.rxL = e.rxL || []).push([d.i, rk, rel, h || 0, XE, oth.map(function (o) { return o.i })]);
      NC = null; if (X.st && !d.dead && d.hp > 0) applyStatus(C, d, X.st, 2, 1, e, X.n);
      if (X.ctl) hitL.forEach(function (t) { if (!t.dead && t.hp > 0 && RND() < X.ch) applyStatus(C, t, X.ctl, 1, 1, e, X.n) /* 首領機率減半由 applyStatus 處理 */ });
      if (X.curse && CURSE_N[XE]) hitL.forEach(function (t) { if (!t.dead && t.hp > 0) applyStatus(C, t, CURSE_N[XE], 3, 1, e, X.n) });
      var so = (C.special || []).filter(function (q) { return q.k === 'rune_sonata' })[0];
      if (so && !C.dead) { if (SPM && C._rxR !== rounds) { C._rxR = rounds; var s0 = C.sp | 0; C.sp = Math.min(SPMAX, s0 + 1); if (C.sp > s0) { NC = null; numAdd(C, 1, 'sp') } }
        var nw = C.st.filter(function (q) { return q.n === '戰鋒符文' }).length; if (nw < 5) applyStatus(C, C, '戰鋒符文', 4, 1, e, so.n || '符文奏鳴'); C.st.forEach(function (q) { if (q.n === '戰鋒符文') { q.turns = 4; q.fresh = C === nowAct } }); /* 全部一起刷新 */ if (e) (e.wfr = e.wfr || []).push([C.i, Math.min(5, nw + 1), h || 0]) }
      var mt = C.mst && C.mst.rune_tune, cat = { burn: 'f', over: 'f', seal: 'i', melt: 'i', chain: 'l', mag: 'l', doom: 'd' }[rk]; /* 精通「符文調律」：火焰反應預熱 +1、冰霜反應清除過熱、雷電反應回血、災厄應驗戰鋒符文 +2（每次行動每類最多一次） */
      if (mt && cat && !C.dead) { C._rtA = C._rtA || {}; if (C._rtA[cat] !== ACTN) { C._rtA[cat] = ACTN; var mn = mt.n || '符文調律', rtx = '', ok = 0;
        if (cat === 'f') { if (applyStatus(C, C, '預熱', 3, 1, e, mn)) { ok = 1; rtx = '預熱 +1' } }
        else if (cat === 'i') { if (C.st.some(function (q) { return q.n === '過熱' })) { C.st = C.st.filter(function (q) { return q.n !== '過熱' }); ok = 1; rtx = '清除「過熱」' } else ok = 1 }
        else if (cat === 'l') { NC = { h: h || 0 }; var hv = heal(C, C, C.b.mhp * (mt.v2 || 0.08), e, true); NC = null; ok = 1; if (hv) { rtx = '恢復 ' + hv + ' 生命'; if (e) addStat(e, C, 'heal', hv, mn) } }
        else { for (var wk = 0; wk < 2; wk++) { var nw2 = C.st.filter(function (q) { return q.n === '戰鋒符文' }).length; if (nw2 < 5) applyStatus(C, C, '戰鋒符文', 4, 1, e, mn) } C.st.forEach(function (q) { if (q.n === '戰鋒符文') { q.turns = 4; q.fresh = C === nowAct } }); ok = 1; rtx = '戰鋒符文 +2'; if (e) (e.wfr = e.wfr || []).push([C.i, C.st.filter(function (q) { return q.n === '戰鋒符文' }).length, h || 0]) }
        if (ok && e) { (e.rtn = e.rtn || []).push([C.i, cat, h || 0]); if (rtx) (e._x = e._x || []).push('「' + mn + '」' + C.name + ' ' + rtx) } } }
      RXB = 0; NC = NC0
    }
    function runeCarve(u, sk, tg, e) { var r0 = (D.EFF[sk.id] || []).filter(function (r) { return r.effect_kind === 'bonus' && r.effect === 'rune_carve' })[0]; if (!r0) return; var el = r0.element || r0.value, nm = RUNE_N[el]; if (!nm) return;
      (tg || []).forEach(function (t) { if (!t || t.dead || t.hp <= 0 || t.side === u.side || t._hitA !== ACTN) return; t.st = t.st.filter(function (q) { return !q.rows.some(function (r) { return r.k === 'rune_mark' }) }); if (applyStatus(u, t, nm, 3, 1, e, sk.n) && e) (e.rmk = e.rmk || []).push([t.i, el]) }) }
    /* 熔爐重燃：技能欄裡剩餘冷卻最長的一招立刻重置（同樣長隨機一招，不含自己） */
    function forgePost(u, sk, e) { if (!(D.EFF[sk.id] || []).some(function (r) { return r.effect_kind === 'bonus' && r.effect === 'cd_reset' }) || !u.cd) return;
      var best = 0, L = []; Object.keys(u.cd).forEach(function (k) { if (k === sk.id || !(u.cd[k] > 0)) return; if (u.cd[k] > best) { best = u.cd[k]; L = [k] } else if (u.cd[k] === best) L.push(k) });
      if (!L.length) { e.txt += '（沒有冷卻中的技能）'; return } var pk = L[Math.floor(RND() * L.length)]; delete u.cd[pk]; e.cdr = [u.i, pk]; e.txt += '，重置了「' + (D.SK[pk] ? D.SK[pk].n : pk) + '」的冷卻' }
    /* 巨神鍛造（奧義）：先把敵方身上所有符文吸走（不觸發反應），火／冰／雷三劍各 0.5 倍＋每枚同屬性符文 0.2（厄運符文三劍各 0.1），最後三劍齊落 1.5 倍無屬性；四段各自跳數字 */
    function giantForgePre(u, sk, e) { var r0 = (D.EFF[sk.id] || []).filter(function (r) { return r.effect_kind === 'bonus' && r.effect === 'giant_forge' })[0]; if (!r0) return sk;
      var v = String(r0.value || '0.5/0.2/0.1/1.5').split('/').map(Number), cnt = { fire: 0, frost: 0, lightning: 0, doom: 0 }, ab = [];
      M.forEach(function (m) { if (m.dead || m.hp <= 0) return; m.st = m.st.filter(function (s9) { var rr = s9.rows.filter(function (r9) { return r9.k === 'rune_mark' })[0]; if (!rr) return true; if (cnt[rr.el] != null) { cnt[rr.el]++; ab.push([m.i, rr.el]) } return false }) });
      var b = function (el) { return v[0] + cnt[el] * v[1] + cnt.doom * v[2] }; e.gfAb = ab; e.gfR = [b('fire'), b('frost'), b('lightning'), v[3]];
      if (ab.length) e.txt += '，吸收 ' + ab.length + ' 枚符文（火 ' + cnt.fire + '、冰 ' + cnt.frost + '、雷 ' + cnt.lightning + '、厄運 ' + cnt.doom + '）';
      return Object.assign({}, sk, { parts: [{ d: 'p', e: 'fire', r: b('fire') }, { d: 'p', e: 'frost', r: b('frost') }, { d: 'p', e: 'lightning', r: b('lightning') }, { d: 'p', e: '', r: v[3] }] }) }
    function legionPost(u, sk, e) { (D.EFF[sk.id] || []).forEach(function (r) { if (r.effect_kind !== 'bonus') return; if (r.effect === 'pg_add') pgAdd(u, num(r.value) || 1, e, sk.n); if (r.effect === 'dawn_now') dawnTick(u, e, sk.n) }) }
    function huntUg(src, d) { var fl = d.st.filter(function (q) { return !q.paused && q.rows.some(function (r) { return r.k === 'hunt_flag' }) }); if (!fl.length || src._huntA === ACTN) return; src._huntA = ACTN; ugAdd(src, 5); fl.forEach(function (q) { if (q.src && q.src !== src && q.src.side === src.side) ugAdd(q.src, 2) }) }
    /* 逐風追獵者：一次出手結束後結算（整招打完才上標記；爆擊只疊一層風勢；追獵本能追加一箭） */
    function huntPost(u, hit, pre, crit, e) {
      if (u.side !== 'p' || !u.special || u.dead) return; var uq = function (L) { return L.filter(function (x, i) { return L.indexOf(x) === i }) }; hit = uq(hit);
      var ch = u.mst && u.mst.chase_arrow, c = uq(pre).filter(function (t) { return !t.dead && t.hp > 0 && hit.indexOf(t) >= 0 });
      var cLow = ch && ch.v2 ? c.filter(function (t9) { return t9.hp / Math.max(1, t9.b.mhp) < ch.v2 }) : []; /* 幽影追獵：生命低於門檻的目標必定追加 */
      if (ch && c.length && (cLow.length || RND() < ch.ch)) { var t = pickOne(cLow.length ? cLow : c), cEl = ch.el || 'wind', pv = preyV(t, u), x = dmgOnce(u, t, [{ d: 'p', e: cEl, r: ch.v || 0.5 }], { cr: 0, cd: 0 }, { noReact: true, mult: 1 + pv, hitAdd: pv ? 0.1 : 0 });
        (e.chase = e.chase || []).push([t.side, t.i, cEl]);
        if (x.miss) { numAdd(t, 0, 'miss', { h: 90 }); (e._x = e._x || []).push('「' + ch.n + '」追加的' + (cEl === 'wind' ? '風箭' : '影箭') + '被閃開') }
        else if (x.amt) { NC = { el: cEl, dt: 'p', c: x.crit, h: 90 }; var rl = hurt(t, x.amt, u); if (x.crit) crit = true; (e._x = e._x || []).push('「' + ch.n + '」追加' + (cEl === 'wind' ? '風箭' : '影箭') + ' → ' + t.name + (x.crit ? ' 暴擊！' : ' ') + rl); addStat(e, u, 'dmg', rl, ch.n); addStat(e, t, 'taken', rl, u.name + ' ' + ch.n); checkDeath(t, e) } }
      var bh = u.mst && u.mst.blaze_hammer; if (bh && u.st.some(function (s9) { return s9.n === '爆熱' && !s9.paused })) { var c2 = hit.filter(function (t) { return !t.dead && t.hp > 0 && t.side !== u.side }); if (c2.length) { var t2 = pickOne(c2), x2 = dmgOnce(u, t2, [{ d: 'p', e: 'fire', r: bh.v || 0.3 }], { cr: 0, cd: 0 }, { noReact: true, mult: 1 }); if (!x2.miss && x2.amt) { NC = { el: 'fire', dt: 'p', c: x2.crit, h: 90 }; var r2 = hurt(t2, x2.amt, u); (e._x = e._x || []).push('「' + bh.n + '」追加錘擊 → ' + t2.name + (x2.crit ? ' 暴擊！' : ' ') + r2); addStat(e, u, 'dmg', r2, bh.n); addStat(e, t2, 'taken', r2, u.name + ' ' + bh.n); checkDeath(t2, e) } } } /* 矮靈之錘（杜林加爾 120 精通）：爆熱期間每次出手追加一次 30% 火屬性物理錘擊 */
      if (u.special.some(function (s) { return s.k === 'prey_mark' })) hit.forEach(function (t) { if (!t.dead && t.hp > 0 && t.side !== u.side) applyStatus(u, t, '獵物標記', 2, 1, null) });
      if (crit && u.special.some(function (s) { return s.k === 'crit_wind' }) && applyStatus(u, u, '風勢', 4, 1, null)) { (e._x = e._x || []).push('「順風獵殺」風勢 ' + windN(u) + ' 層'); e.cwind = 1 }
    }
    /* 職業精通（冠軍勇士）：每次受到傷害（含自己消耗生命）有機率獲得狀態 */
    function onHurt(d) { mstHurt(d); dfzCheck(d) }
    /* 深層凍結：生命掉到 50% 以下（被打倒也算）→ 解除、全體敵人必定凍結 2 回合（王 1 回合） */
    function dfzCheck(d) { var s = d.st.filter(function (q) { return q.n === '深層凍結' && !q.paused })[0]; if (!s || d.hp >= d.b.mhp * 0.5) return; removeStatus(d, s); var he = ev[ev.length - 1], fz = [];
      foes(d).forEach(function (f) { if (f.dead || banished(f)) return; if (applyStatus(d, f, '凍結', f.boss ? 1 : 2, 1, null, null, true)) fz.push(f.name) });
      if (he) { (he._x = he._x || []).push(d.name + ' 的「深層凍結」爆發' + (fz.length ? '，' + fz.join('、') + ' 被凍結' : '')); (he.dfz = he.dfz || []).push([d.side, d.i]) } }
    function mstHurt(d) { watchOn(d); mstHurt0(d) }
    /* 不滅守望（蓋爾 120 級）：受傷時機率進入「守望」（期間不重複觸發） */
    function watchOn(d) { var w = d.mst && d.mst.watch_share; if (!w || d.dead || d.hp <= 0) return; var nm = w.st || '守望'; if (d.st.some(function (q) { return q.n === nm })) return; if (RND() >= w.ch) return; if (applyStatus(d, d, nm, w.turns || 2, 1, null)) { var he = ev[ev.length - 1]; if (he) { (he._x = he._x || []).push(d.name + ' 的「' + w.n + '」：進入「' + nm + '」'); (he.wtOn = he.wtOn || []).push(d.i) } } }
    function mstHurt0(d) { var m = d.mst && d.mst.status_on_hurt; if (!m || !m.st || d.dead || d.hp <= 0 || RND() >= m.ch) return; if (applyStatus(d, d, m.st, m.turns, 1, null)) { var he = ev[ev.length - 1]; if (he) (he._x = he._x || []).push(d.name + ' 的「' + m.n + '」：獲得「' + m.st + '」') } }
    function hurt(d, amt, src, dot) {
      /* 扣血（先扣護盾）；回傳實際扣掉的生命與是否倒下 */
      /* 不滅供奉：自己以外還有同伴活著時，不受持續傷害、最少留 1 滴血 */
      var undy = d.special && d.special.some(function (x) { return x.k === 'offering' }) /* 不滅供奉（不要跟骨兵的 undying 搞混） */ && (d.side === 'm' ? M : P).some(function (x) { return x !== d && !x.dead });
      if (undy && dot) return 0;
      if (!dot && src && src !== d && src.side !== d.side && amt > 0 && NC && NC.dt === 'm' && src.special) arcBarrierGain(src, amt); /* 秘法壁壘：自己造成的魔法傷害 20% 轉護盾 */
      if (!dot && d.side === 'p' && d.clone && src && src.side !== d.side && amt > 0) { amt = cloneTake(d, amt); if (amt <= 0) return 0 } /* 黃金分身：先替本尊承受 */
      /* 牧羊權柄：被指定為羔羊的同伴替施放者扛一半傷害 */
      if (amt > 1 && !dot) { var lamb = (d.side === 'm' ? M : P).filter(function (x) { return x !== d && !x.dead && x.st.some(function (q) { return q.lamb && q.src === d }) })[0];
        if (lamb) { var half = Math.floor(amt / 2); amt -= half; var lt = hurt(lamb, half, src, true); var le = ev[ev.length - 1]; if (le) { (le.lamb = le.lamb || []).push([d.i, lamb.i]); if (lt) (le._x = le._x || []).push(lamb.name + ' 替 ' + d.name + ' 承受 ' + lt + ' 傷害') } if (lamb.hp <= 0 && !lamb.dead) checkDeath(lamb, le) } }
      /* 寵愛：慾孽貴婦受到的傷害，一半轉給她的寵兒 */
      if (amt > 1 && !dot && d.side === 'm') { var pet = M.filter(function (x) { return x !== d && !x.dead && x.hp > 0 && x.st.some(function (q) { return q.pet && !q.paused && q.src === d }) })[0];
        if (pet) { var pq = pet.st.filter(function (q) { return q.pet && q.src === d })[0], ph = Math.floor(amt * (pq.petV || 0.5)); amt -= ph; var NCp = NC; NC = { h: NCp && NCp.h, dt: NCp && NCp.dt }; var pt = hurt(pet, ph, src, true); NC = NCp; var pe = ev[ev.length - 1]; if (pe) { (pe.petl = pe.petl || []).push([d.i, pet.i]); if (pt) (pe._x = pe._x || []).push(pet.name + ' 替 ' + d.name + ' 承受 ' + pt + ' 傷害') } if (pet.hp <= 0 && !pet.dead) checkDeath(pet, pe) } }
      /* 守望：隊友受到敵人的傷害，一部分轉給身上有「守望」的人（轉過來的再吃他自己的減傷；持續傷害不轉） */
      if (amt > 1 && !dot && d.side === 'p' && src && src.side !== d.side) { var wg = P.filter(function (x) { return x !== d && !x.dead && x.hp > 0 && !banished(x) && x.st.some(function (q) { return !q.paused && q.rows.some(function (r) { return r.k === 'watch' }) }) })[0];
        if (wg) { var wr = 0; wg.st.forEach(function (q) { if (!q.paused) q.rows.forEach(function (r) { if (r.k === 'watch') wr = Math.max(wr, r.v || 0.3) }) }); var wpart = Math.floor(amt * wr); if (wpart > 0) { amt -= wpart; var wred = NC && NC.dt === 'm' ? stat(wg, 'mred') : stat(wg, 'pred'), wamt = Math.max(1, Math.round(wpart * (1 - Math.min(Math.max(wred, 0), 0.9)))), NCw = NC; NC = { h: NCw && NCw.h }; var wt = hurt(wg, wamt, src, true); NC = NCw; var we = ev[ev.length - 1]; if (we) { (we.wtch = we.wtch || []).push([d.i, wg.i, NCw && NCw.h || 0]); if (wt) (we._x = we._x || []).push(wg.name + ' 替 ' + d.name + ' 承受 ' + wt + ' 傷害') } if (wg.hp <= 0 && !wg.dead) checkDeath(wg, we) } } }
      /* 蛛神使徒之印：每一段命中（不含持續傷害）幫目標疊 1 層蛛蝕 */
      if (!dot && amt > 0 && src && src.mst && src.mst.spider_mark && src.side !== d.side && !d.dead) { var smk = src.mst.spider_mark; applyStatus(src, d, smk.st || '蛛蝕', smk.turns || 5, 1, null) }
      if (undy && amt >= d.hp) { amt = Math.max(0, Math.ceil(d.hp) - 1); var ue = ev[ev.length - 1]; if (ue && !ue._undy) { ue._undy = 1; (ue._x = ue._x || []).push(d.name + ' 的「不滅供奉」護住了最後一口氣') } }
      if (NC && NC.el === 'fire' && amt > 0) { var ftk = 0; d.st.forEach(function (s9) { if (!s9.paused) s9.rows.forEach(function (r9) { if (r9.k === 'fire_taken') ftk = Math.max(ftk, r9.v) }) }); /* 被兩隻狗各毒一次也只算一次 */ if (ftk) amt = Math.round(amt * (1 + ftk)) } /* 硫磺毒：受到的火焰傷害 ×(1+v)（技能、持續傷害、焦土、殉爆……只要是火焰都算） */
      /* 防盾值：擋次數的效果之後、扣量護盾之前；每一段傷害 ×0.2（減 80%，跟減傷分開乘），一段扣一層；持續傷害不吃也不扣 */
      if (!dot && d.side === 'm' && d.gmax && d.guard > 0 && src && src.side !== d.side && amt > 0 && !d.dead) {
        var gk = GSK; if (!(gk && gk.gp)) amt = Math.max(1, Math.round(amt * 0.2)); /* 有盾：該段傷害減 80%（無視防盾的招式不減） */
        if (d._gS !== SEGN) { d._gS = SEGN; if (d._gA !== ACTN) { d._gA = ACTN; d._gN = 0; d._gK = null; d._gX = 0 }
          var gpl = src.mst && src.mst.guard_plus ? src.mst.guard_plus.v : 0; /* 魔武合一：每次行動多扣 1 層，上限也 +1（2 → 3） */
          var take = 1; if (gk && gk.gb) { var key = gk.id + '@' + ACTN; take = d._gK === key ? 0 : gk.gb; d._gK = key } /* 指定破盾層數的招式：整招對這個目標扣一次 */
          if (gpl && !d._gX && take > 0) { take += gpl; d._gX = 1 }
          take = Math.min(take, 2 + gpl - d._gN, d.guard); /* 每次行動最多扣 2 層（有魔武合一：3 層） */
          if (take > 0) { d._gN += take; d.guard -= take; if (d.guard <= 0) guardBreak(d, src) } } }
      /* 聖光軍團長的防盾值：有盾時每段傷害 -50%，一段扣一層，同一次行動最多扣 2 層；持續傷害不吃也不扣；歸零不會暈 */
      if (!dot && d.side === 'p' && d.pgm && d.pg > 0 && src && src.side !== d.side && amt > 0 && !d.dead) {
        amt = Math.max(1, Math.round(amt * 0.5));
        if (d._gS !== SEGN) { d._gS = SEGN; if (d._gA !== ACTN) { d._gA = ACTN; d._gN = 0 }
          if (d._gN < 2) { d._gN++; d.pg--; var pe9 = ev[ev.length - 1]; if (pe9) (pe9.pgl = pe9.pgl || []).push([d.i, d.pg, NC && NC.h || 0]) } } }
      if (!dot && src && amt > 0 && src.side !== d.side) huntUg(src, d); /* 討伐：打插旗的敵人加奧義值 */
      var left = amt; if (src && amt > 0 && src !== d) d._lh = src; /* 記下最後打到牠的人（擊殺 +1 SP） */
      var shg = 0; d.st.slice().sort(function (p1, p2) { return shOrd(p1) - shOrd(p2) }).forEach(function (s) { if (left > 0 && s.shield > 0) { var x = Math.min(s.shield, left); s.shield -= x; left -= x; s.rows.forEach(function (r) { if (r.k === 'shield_heal') shg += x * (r.v || 0) }) } }); /* 血羽庇護：擋下的傷害一部分轉成回血 */
      d.st = d.st.filter(function (s) { return !(s.rows.some(function (r) { return r.k === 'shield' }) && s.shield <= 0 && !s.rows.some(function (r) { return r.k === 'debuff_block' })) }); /* 秘術護罩：盾破了也留著，繼續抵擋負面狀態到回合結束 */
      /* 幻獸：狐化身（致命傷害擋一次）、不屈聖護（生命最低剩 1） */
      if (left > 0 && left >= d.hp && d.hp > 0 && !d.dead) {
        var lb = d.st.filter(function (s) { return !s.paused && s.rows.some(function (r) { return r.k === 'lethal_block' }) })[0], le2 = ev[ev.length - 1];
        if (lb) { removeStatus(d, lb); if (le2) { (le2._x = le2._x || []).push('「' + lb.n + '」替 ' + d.name + ' 擋下了致命一擊'); (le2.lblk = le2.lblk || []).push([d.side, d.i]) } numAdd(d, 0, 'block', { h: NC && NC.h }); return 0 }
        var ud = d.st.filter(function (s) { return !s.paused && s.rows.some(function (r) { return r.k === 'undying1' }) })[0];
        if (ud) { left = Math.max(0, Math.ceil(d.hp) - 1); ud.rows = ud.rows.filter(function (r) { return r.k !== 'undying1' }); if (le2) { (le2._x = le2._x || []).push(d.name + ' 的「' + ud.n + '」撐住了致命一擊'); (le2.udy = le2.udy || []).push([d.side, d.i]) } } /* 神威：第一次致命傷留 1 滴血，之後只剩增傷減傷 */
        else if (has(d, 'min_hp1')) { left = Math.max(0, Math.ceil(d.hp) - 1); if (le2 && !le2._mh1) { le2._mh1 = 1; (le2._x = le2._x || []).push(d.name + ' 的「' + (d.st.filter(function (s) { return s.rows.some(function (r) { return r.k === 'min_hp1' }) })[0] || {}).n + '」撐住了最後一口氣') } }
      }
      d.hp -= left; numHit(d, amt, left); if (left > 0 && d.side === 'p') d._hR = (d._hR || 0) + left; /* 舊痛重演用 */
      if (left > 0 && !dot && d.ult && src && src !== d && src.side !== d.side) { var pc = left / Math.max(1, d.b.mhp); ugAdd(d, pc >= 0.4 ? 30 : pc >= 0.25 ? 20 : pc >= 0.1 ? 10 : 5) } /* 奧義值：被敵人攻擊，照這一下扣的生命比例 */
      if (left > 0) onHurt(d);
      if (left > 0) {
        /* 妖槲寄生：身上有寄生的目標每次受傷，施放者（幻獸）的主人回復該傷害的一定比例 */
        d.st.forEach(function (s) { if (s.paused || !s.src) return; s.rows.forEach(function (r) { if (r.k !== 'leech') return; var o9 = s.src.owner || s.src; if (o9 && !o9.dead && o9 !== d) { var NC9 = NC; NC = { ls: 1 }; heal(o9, o9, left * r.v, null, true); NC = NC9 } }) });
        /* 冥府命泉：同伴失去生命時，失去量的一定比例補到持有者身上 */
        (d.side === 'p' ? P : M).forEach(function (x) { if (x === d || x.dead) return; var v9 = sv(x, 'share_pain'); if (v9 > 0) { var NC8 = NC; NC = null; heal(x, x, left * v9, null, true); NC = NC8 } });
      }
      if (shg > 0 && d.hp > 0) { var sg = heal(d, d, shg, null, true); var se = ev[ev.length - 1]; if (sg && se) { (se._x = se._x || []).push(d.name + ' 的「血羽庇護」轉化恢復 ' + sg); (se.bfh = se.bfh || []).push([d.side, d.i]) } }
      if (left > 0 && !dot) d.st = d.st.filter(function (s) { return s.nwA === ACTN || !s.rows.some(function (r) { return r.k === 'sleep' }) }); /* 幻夢睡眠：同一次行動裡後面的傷害（例如增三和弦）不會把剛睡著的敵人打醒 */
      if (left > 0 && !dot && src && src.side !== d.side) d.st = d.st.filter(function (s) { return !s.rows.some(function (r) { return r.k === 'nightmare' }) }); /* 噩夢：只有被敵人打到才會醒，隊友打不醒 */
      if (!dot && amt > 0 && src && src.side !== d.side && d.side === 'm') { d._hitA = ACTN; if (NC && NC.el && !NC.rx) runeReact(d, src, NC.el, NC.h) } /* 符文鍛造者：被冰火雷打到觸發反應 */
      return left;
    }
    /* 算出來的治療數字（含目標的受治療加成、禁療，但不扣「已滿血」）：鹿之守護、月之淨化用這個，溢出也算 */
    function healCalc(t, amt) { if (t.dead || banished(t) || has(t, 'heal_flip')) return 0; return Math.max(0, Math.round(amt * (1 + sv(t, 'heal_taken_rate')))) }
    function heal(src, t, amt, e, raw) {
      if (t.dead || banished(t)) return 0;
      if (amt > 0 && has(t, 'heal_flip')) { /* 謊言：受到治療改為扣血（治療量的一半，最少留 1 滴）；吸血、被動回復只是沒有效果 */
        if (raw || (NC && NC.ls)) return 0; var lz = Math.min(Math.round(amt * sv(t, 'heal_flip') * (1 + Math.max(0, sv(t, 'heal_taken_rate')))), Math.max(0, Math.ceil(t.hp) - 1));
        if (lz > 0) { t.hp -= lz; numAdd(t, lz, 'd', { el: 'dark', dt: 'm', h: NC && NC.h }); var lze = ev[ev.length - 1]; if (lze) { if ((lze.lieF = lze.lieF || []).indexOf(t.i) < 0) lze.lieF.push(t.i); var lk = t.name + ' 因「謊言」反而受到 ', lp = (lze._x = lze._x || []).filter(function (q) { return q.indexOf(lk) === 0 })[0]; if (lp) lze._x[lze._x.indexOf(lp)] = lk + ((parseInt(lp.slice(lk.length), 10) || 0) + lz) + ' 傷害'; else lze._x.push(lk + lz + ' 傷害') } } return 0 }
      var v = raw ? amt : amt * (1 + sv(t, 'heal_taken_rate'));
      var real = Math.max(0, Math.min(Math.round(v), t.b.mhp - Math.round(t.hp)));
      t.hp += real; if (real > 0) numAdd(t, real, 'h', { ls: NC && NC.ls, h: NC && NC.h }); if (real > 0 && src !== t && t.hp >= t.b.mhp * 0.8 && t.st.some(function (s) { return s.dcurse })) t.st = t.st.filter(function (s) { return !s.dcurse }); /* 死之詛咒：被別人補血、補到 80% 以上才解除（自己身上的回復被動不算） */ return real;
    }
    /* 技能使用條件（skill_effect 的 use_if）：hp_below = 生命比例低於 value 才能用、hp_above = 高於 value 才能用、not_full = 場上活著的怪少於 value 隻才能用（呼喚同伴滿了改普攻） */
    function useOk(u, id) { return (D.EFF[id] || []).every(function (r) { if (r.effect_kind !== 'use_if') return true; var v = num(r.value), h = u.hp / Math.max(1, u.b.mhp); return r.effect === 'foe_lacks' ? foes(u).some(function (x) { return !banished(x) && !x.st.some(function (q) { return q.n === r.status_name }) }) /* 夢魘降臨：還有人沒中噩夢才放 */ : r.effect === 'pet_new' ? !petPick(u, 'pet_mine').length && petPick(u, 'pet_new').length > 0 /* 寵愛：沒有寵兒、而且有同伴可選 */ : r.effect === 'pet_mine' ? petPick(u, 'pet_mine').length > 0 /* 恩寵之鞭：要有寵兒 */ : r.effect === 'one_wall' ? M.some(function (x) { return x !== u && !x.dead && !x.undead && !banished(x) }) && !M.some(function (x) { return !x.dead && has(x, 'protect') }) /* 晦暗壁壘：還有同伴要保護、而且沒有別的騎士開著 */ : r.effect === 'cd' ? !u._cdm || u._cdm[id] == null || (u._acn | 0) - u._cdm[id] >= v /* 怪物冷卻：隔 v 次行動才能再放（遁入虛空、詭影） */ : r.effect === 'arc_min' ? (u.arc | 0) >= (v || 1) : r.effect === 'debuff_or_sp' ? debuffs(u).some(function (q) { return !q.swal && !q.banish }) || (u.sp | 0) < (v || 2) /* 明心鏡止水：身上有負面狀態或 SP 不夠才放 */ : r.effect === 'fate_min' ? P.concat(M).filter(function (t) { return !t.dead && t.st.some(function (q) { return q.rows.some(function (x) { return x.k === 'fate' }) }) }).length >= (v || 2) /* 天命祭儀：場上至少 v 個命格才放 */ : r.effect === 'min_enemies' ? foes(u).filter(function (x) { return !x.dead && !banished(x) }).length >= (v || 2) : r.effect === 'prism_need' ? (!u.prism || u.prism.hp < u.prism.mhp * (v || 0.5)) : r.effect === 'has_other' ? friends(u).some(function (x) { return x !== u && !x.dead }) : r.effect === 'lacks_status' ? !u.st.some(function (q) { return q.n === r.status_name }) /* 身上已經有這個狀態就不放（自燃） */ : r.effect === 'hp_below' ? h < v : r.effect === 'hp_above' ? h > v : r.effect === 'not_full' ? M.filter(function (m) { return !m.dead }).length < (v || 5) : r.effect === 'ally_below' ? (u.side === 'm' ? M : P).some(function (m) { return !m.dead && m.hp / Math.max(1, m.b.mhp) < v }) /* 有同伴（含自己）生命低於 v 才放（天使史萊姆的群體治療） */ : true }) }
    /* 自動戰鬥使用條件（玩家、NPC 的戰鬥技能格）：code 空字串 = 依技能類型的預設（恢復：有人生命低於 70%、增益：自己身上沒有這個增益、其他：無條件） */
    function condDef(k) { return !k ? 'none' : k.ty === 'heal' ? 'hp70' : k.ty === 'buff' ? 'nobuff' : 'none' }
    function condOk(u, id, code) {
      var k = D.SK[id]; code = code || condDef(k); if (code === 'none') return true;
      var fo = foes(u), al = (u.side === 'p' ? P : M).filter(function (x) { return !x.summoned && (x.dead || !(k && k.ty === 'heal') || !has(x, 'heal_flip')) /* 中了謊言的人不算需要補 */ }), live = al.filter(function (x) { return !x.dead }), r = function (x) { return x.hp / Math.max(1, x.b.mhp) };
      if (code === 'foe2') return fo.length >= 2; if (code === 'foe3') return fo.length >= 3;
      if (code === 'boss') return fo.some(function (x) { return x.boss });
      if (code === 'low50' || code === 'low30') { var lv = code === 'low50' ? 0.5 : 0.3; return fo.some(function (x) { return r(x) < lv }) }
      if (code === 'sp4') return (u.sp | 0) >= 4;
      if (code === 'hp70' || code === 'hp50' || code === 'hp30') { var hv = code === 'hp70' ? 0.7 : code === 'hp50' ? 0.5 : 0.3; return al.some(function (x) { return x.dead ? !!(k && k.t === 'ally_any') : r(x) < hv }) }
      if (code === 'hp70x2') return live.filter(function (x) { return r(x) < 0.7 }).length >= 2;
      if (code === 'dead') return al.some(function (x) { return x.dead });
      if (code === 'debuff') return live.some(function (x) { return x.st.some(function (q) { return q.pol === 'debuff' && !q.paused }) });
      if (code === 'nobuff') { var ns = (D.EFF[id] || []).filter(function (q) { return q.effect_kind === 'status' && q.status_name && (D.STS[q.status_name] || {}).pol !== 'debuff' }).map(function (q) { return q.status_name }); return !ns.length || !ns.every(function (n) { return u.st.some(function (q) { return q.n === n }) }) }
      return true }
    function morph(u, mid) { morphUnit(u, mid, D); if (u.cycle && u.cycle.length) u.cy = Math.floor(RND() * u.cycle.length) /* 重生後從隨機一招開始 */ }
    /* 永冬誓言（被動 summon_hp）：生命第一次掉到 value 比例以下時，召喚 condition 那隻怪上場（每場一次） */
    /* 叫一隻怪上場（跟召喚者同樣的生命／攻擊倍率），回傳新的怪 */
    function spawnMon(u, mid) {
      var nu = monster(D.mon[mid], u.stg || 1, D); nu.b.mhp = Math.round(nu.b.mhp * (u.hs || 1)); nu.stg = u.stg; nu.hs = u.hs; if (u.as) { nu.b.patk = Math.round(nu.b.patk * u.as); nu.b.matk = Math.round(nu.b.matk * u.as); nu.as = u.as }
      var same = M.filter(function (m) { return m.mid === mid }).length; nu.name += ' ' + 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[Math.min(25, same)];
      nu.i = M.length; nu.hp = nu.b.mhp; nu.st = []; nu.cy = Math.floor(RND() * nu.cycle.length); nu.dead = false; nu.used = {}; nu.flags = {}; nu.dragon = 0; nu.summoned = true; M.push(nu); U.push(nu);
      (nu.aura || []).forEach(function (a) { var key = a.id + '|' + a.k; if (!auraSeenM[key]) auraSeenM[key] = nu }); return nu;
    }
    function summonHp(u, e) {
      /* 殘存神性（被動 low_heal）：生命第一次掉到 condition 比例以下時，立刻恢復最大生命的 value（每場一次） */
      if (!u.dead && u.special && !u.flags.lowh) { var lh = u.special.filter(function (x) { return x.k === 'low_heal' })[0]; if (lh && u.hp / Math.max(1, u.b.mhp) < (num(lh.cond) || 0.3)) { u.flags.lowh = 1; var amt0 = Math.round(u.b.mhp * lh.v), got0 = Math.min(amt0, u.b.mhp - u.hp); u.hp += got0; var ll = line({ side: u.side, a: u.i, idle: 1, txt: u.name + ' 的「' + (D.SK[lh.id] ? D.SK[lh.id].n : '殘存神性') + '」發動，恢復 ' + got0 }); ll.hp = hpSnap(); ll.lowh = 1 } }
      if (u.side !== 'm' || u.flags.sumhp || !u.special) return; var sp = u.special.filter(function (x) { return x.k === 'summon_hp' && D.mon[x.cond] })[0]; if (!sp || u.hp / Math.max(1, u.b.mhp) >= sp.v) return;
      u.flags.sumhp = 1; var nu = monster(D.mon[sp.cond], u.stg || 1, D); nu.b.mhp = Math.round(nu.b.mhp * (u.hs || 1)); nu.stg = u.stg; nu.hs = u.hs; if (u.as) { nu.b.patk = Math.round(nu.b.patk * u.as); nu.b.matk = Math.round(nu.b.matk * u.as); nu.as = u.as }
      nu.i = M.length; nu.hp = nu.b.mhp; nu.st = []; nu.cy = Math.floor(RND() * nu.cycle.length); nu.dead = false; nu.used = {}; nu.flags = {}; nu.dragon = 0; nu.summoned = true; M.push(nu); U.push(nu);
      (nu.aura || []).forEach(function (a) { var key = a.id + '|' + a.k; if (!auraSeenM[key]) auraSeenM[key] = nu });
      var sl = line({ side: 'm', a: u.i, idle: 1, summon: [nu.i], sumFx: 'frostgate', txt: u.name + ' 的「' + (D.SK[sp.id] ? D.SK[sp.id].n : '召喚') + '」：' + nu.name + ' 降臨戰場！' }); sl.hp = hpSnap();
    }
    /* 殺戮狂宴（被動 frenzy）：生命第一次低於 value 比例，之後每回合行動兩次、免疫所有控制，直到戰鬥結束 */
    function frenzyOn(u) { if (u.side !== 'm' || u.dead || u.frenzy || !u.special) return; var f = u.special.filter(function (x) { return x.k === 'frenzy' })[0]; if (!f || u.hp / Math.max(1, u.b.mhp) >= (f.v || 0.5)) return;
      u.frenzy = D.SK[f.id] ? D.SK[f.id].n : '殺戮狂宴'; u.st = u.st.filter(function (q) { return !(q.pol === 'debuff' && q.rows.some(function (r) { return CONTROL[r.k] || CCB[r.k] })) }); if (f.st) applyStatus(u, u, f.st, 999, 1, null, null, true); FZQ.push([u, f]) }
    var FZQ = [], KHQ = [];
    /* 巴爾的同伴（活著、不含詭影分身） */
    function kinOf(u) { return M.filter(function (x) { return x !== u && !x.dead && !x.undead && x.hp > 0 }) }
    /* 血祭眷屬：有同伴低於 50%，或自己低於 30%（這時不管同伴剩多少血）→ 生命比例最低的那隻 */
    function sacPick(u) { var sp = (u.special || []).filter(function (x) { return x.k === 'sacrifice' })[0]; if (!sp) return null; var L = kinOf(u).filter(function (x) { return !banished(x) }), r = function (x) { return x.hp / Math.max(1, x.b.mhp) }; if (!L.length) return null;
      var w = L.reduce(function (a, b) { return r(b) < r(a) ? b : a }); return r(w) < (sp.v || 0.5) || r(u) < (num(sp.cond) || 0.3) ? w : null }
    var DSEQ = 0;
    function checkDeath(u, e) {
      if (!u.dead && u.hp > 0) { summonHp(u, e); frenzyOn(u) }
      if (u.dead || u.hp > 0) return false;
      DSEQ++; u._dt = DSEQ; /* 倒下順序（復生：先救最先倒下的） */
      u.hp = 0;
      if (swallowed(u)) { u.flags.r17 = 99; u.flags.grace = 1 } /* 在肚子裡被消化完：不能復活 */
      /* 不死（骨兵）：倒下就散成骨堆，無限次；骨堆倒數（死掉那回合不算）結束後滿血變回骨兵，見 round() */
      var und = u.side === 'm' ? (u.special || []).filter(function (x) { return x.k === 'undying' && D.mon[x.cond] })[0] : null;
      if (und) {
        if (e) (e.hz = e.hz || []).push(u.i); /* 打倒牠的那一招：血條先歸零 */ var back = u.mid, old0 = u.name; morph(u, und.cond); u.undead = { back: back, n: num(und.v) || 3, born: rounds };
        var tb = line({ side: 'm', a: u.i, txt: old0 + ' 散成一堆白骨……（' + u.undead.n + ' 回合後重生）', tf: [u.i, u.sprite, u.name, 'bone'], cd: [u.i, u.undead.n] }); tb.hp = hpSnap();
        return false;
      }
      /* 變身（冥屍龍的亡骸化）：倒下時化為另一隻怪復活一次，生命全滿、狀態清空，召喚出來的同伴留著 */
      var tfx = u.side === 'm' && !u.flags.tf ? (u.special || []).filter(function (x) { return x.k === 'transform' && x.tr === 'death' && D.mon[x.cond] })[0] : null;
      if (tfx) {
        if (e) (e.hz = e.hz || []).push(u.i); u.flags.tf = 1; var nu = monster(D.mon[tfx.cond], u.stg || 1, D), old = u.name;
        u.name = nu.name; u.mid = nu.mid; u.sprite = nu.sprite; u.b = nu.b; u.b.mhp = Math.round(u.b.mhp * (u.hs || 1)); if (u.as) { u.b.patk = Math.round(u.b.patk * u.as); u.b.matk = Math.round(u.b.matk * u.as) } /* as = 秘境攻擊倍率，變身後保留 */ u.hp = u.b.mhp; u.st = [];
        u.cycle = nu.cycle; u.cy = 0; u.reaction = nu.reaction; u.special = nu.special; u.aura = nu.aura; u.gmax = nu.gmax; u.guard = nu.gmax; /* 變身：防盾值補滿 */
        u.aura.forEach(function (a) { var key = a.id + '|' + a.k; if (!auraSeenM[key]) auraSeenM[key] = u });
        if (e) e.txt += '；' + old + ' 倒下了';
        var tr = tfx.el === 'demon' ? line({ side: 'm', a: u.i, txt: '教皇的外皮剝落，附身的惡魔現出了形貌！「' + u.name + '」降臨', tf: [u.i, u.sprite, u.name, 'demon', u.aura.map(function (a) { return a.id }).filter(function (x, i, a) { return a.indexOf(x) === i })] }) : line({ side: 'm', a: u.i, txt: old + (tfx.el === 'blood' ? ' 化為「' + u.name + '」暴走了！' : ' 化為「' + u.name + '」復活了！'), tf: tfx.el === 'blood' ? [u.i, u.sprite, u.name, 'blood', u.aura.map(function (a) { return a.id }).filter(function (x, i, a) { return a.indexOf(x) === i })] : [u.i, u.sprite, u.name] } /* blood = 尤里烏斯：不消散，腳下血法陣一閃就變身 */); tr.hp = hpSnap();
        if (tfx.el === 'demon') { (u.special || []).forEach(function (x) { if (x.k !== 'enter_summon' || !D.mon[x.cond]) return; var ids = []; for (var q = 0; q < ((x.v | 0) || 2); q++) ids.push(spawnMon(u, x.cond).i); tr.summon = ids; tr.sumFx = 'demon'; tr.txt += '，惡魔法陣同時召喚了 ' + ids.map(function (i) { return M[i].name }).join('、') }); tr.hp = hpSnap() } /* 惡魔化：法陣裡一起叫出小兵 */
        return false;
      }
      /* 先祖之鄉（必定、一次）→ 神恩（機率、一次） */
      if (u.runes.indexOf('rune17') >= 0 && (u.flags.r17 | 0) < RV(D, 'rune17', 1, 1, u)) { u.flags.r17 = (u.flags.r17 | 0) + 1; /* 先祖之鄉：Lv10 每場可以復活 2 次 */ revive(u, RV(D, 'rune17', 0, 0.5, u), '先祖之鄉', e, 1); return false }
      var sf = u.side === 'm' ? (u.special || []).filter(function (x) { return x.k === 'soul_feast' })[0] : null;
      if (sf && (u.souls || []).length) { var sv0 = u.souls.shift(); u.hp = Math.max(1, Math.round(u.b.mhp * sf.v)); if (u.gmax) { u.guard = u.gmax; u.st = u.st.filter(function (q) { return q.n !== '破防' }) } /* 魂火復活：防盾值補滿 */ if (e) (e.hz = e.hz || []).push(u.i); /* 打倒他的那一招：血條先歸零 */ reQ.push([u, sv0, u.souls.length, u.hp]); return false } /* 火焰獻祭：吞一顆魂火復活，狀態保留 */
      var ob0 = u.side === 'm' ? (u.special || []).filter(function (x) { return x.k === 'obsess' })[0] : null;
      if (ob0 && RND() < (ob0.v || 0.2)) { u.hp = 1; u.st = []; if (e) (e.hz = e.hz || []).push(u.i); VRQ.push([u, ob0]); return false } /* 魔王的執念：致命傷害時機率以 1 點生命復活，沒有次數限制 */
      var g = u.special.filter(function (x) { return x.k === 'revive_self' })[0];
      if (g && !u.flags.grace) { u.flags.grace = 1; if (RND() < g.ch) { revive(u, g.v, D.SK[g.id] ? D.SK[g.id].n : '神恩', e, 1); return false } }
      if (u.side === 'p' && !swallowed(u) && !(u.flags && u.flags.r17 >= 99)) { var bo = null; P.forEach(function (L) { if (bo || L === u || L.dead || banished(L) || L.hp <= 1) return; var x = (L.special || []).filter(function (q) { return q.k === 'blood_oath' })[0]; if (!x || L.st.some(function (q) { return q.n === '聖血誓約' })) return; if (RND() < x.ch) bo = [L, x] });
        if (bo) { var L9 = bo[0], cost = Math.min(L9.hp - 1, Math.round(L9.hp * (bo[1].v || 0.3))); L9.hp -= cost; revive(u, 0.3, '聖血誓約', e, 0); applyStatus(L9, L9, '聖血誓約', 3, 1, null, null, true); if (e) { e.boath = [L9.i, u.i]; e.txt += '（' + L9.name + ' 讓渡 ' + cost + ' 生命，獲得「聖血誓約」）' } return false } } /* 聖血誓約：隊友倒下時 20% 讓渡自己當下 30% 生命，讓他以 30% 生命復活 */
      var hadNw = u.side === 'p' && u.st.some(function (q) { return q.nwr != null });
      u.dead = true; u.st = []; u.prism = null; u.clone = null; /* 本尊倒下：稜鏡、分身一起消失 */
      if (hadNw && e) { e.txt += '（' + u.name + ' 的冥界使骸隨之消散）'; e.nwrEnd = u.i } /* 冥界使骸：召喚者倒下，使骸跟著消散（寫進戰報、播消散特效） */
      if (u.side === 'm') nwrKill(); /* 冥界使骸：每有一個敵人死亡，鬼火 +1 */
      redRefine(e, u.side, u.i);
      if (u.side === 'm') { M.forEach(function (x) { x.st = x.st.filter(function (q) { return !(q.pet && q.src === u) }) }); /* 貴婦倒下：寵兒恢復自由 */ if (M.some(function (x) { return x !== u && !x.dead && (x.special || []).some(function (q) { return q.k === 'devour' }) })) EATQ.push(u) } /* 吞食：等這一招結算完才吃 */
      if (u.side === 'm' && !u._sac) M.forEach(function (o) { var kh = o !== u && !o.dead && (o.special || []).filter(function (x) { return x.k === 'kin_heal' })[0]; if (kh) KHQ.push([o, u, kh]) }); /* 血祭眷屬：同伴被打倒也會回血 */
      var wl0 = u.side === 'm' ? (u.special || []).filter(function (x) { return x.k === 'death_wail' })[0] : null; if (wl0 && u._lh && u._lh.side === 'p') WLQ.push([u, u._lh.owner || u._lh, wl0]); /* 臨終的怨嘆 */
      if (u.side === 'm' && (u.special || []).some(function (x) { return x.k === 'death_boom' })) booms.push(u);
      if (u.side === 'm') { u.sun = null; M.forEach(function (o) { if (o !== u && !o.dead && (o.special || []).some(function (x) { return x.k === 'soul_feast' })) soulQ.push([o, u]) }) } /* 火焰獻祭：等這一招結算完才變成魂火 */ /* 烈焰殉爆：等這一招結算完再炸 */
      if (u.side === 'm' && u._lh && u._lh.side === 'p' && !u._lh.dead) ugAdd(u._lh, 20); /* 奧義值：擊倒 +20 */
      if (SPM && u.side === 'm' && u._lh && u._lh.side === 'p' && !u._lh.dead) { var k0 = u._lh.sp | 0; u._lh.sp = Math.min(SPMAX, k0 + 1); if (u._lh.sp > k0) numAdd(u._lh, 1, 'sp', { h: NC && NC.h }); if (u._lh.mst && u._lh.mst.sp_on_kill && RND() < u._lh.mst.sp_on_kill.ch) { var k1 = u._lh.sp | 0; u._lh.sp = Math.min(SPMAX, k1 + 1); if (u._lh.sp > k1) { numAdd(u._lh, 1, 'sp', { h: NC && NC.h }); var wk1 = u._lh.mst.sp_on_kill.n } } /* 意志迴流 */ if (e) { (e.spk = e.spk || []).push(u._lh.i); (e._spk = e._spk || []).push(u._lh.name + ' 擊倒 ' + u.name + (u._lh.sp > k0 ? '，恢復 1 SP' : '（SP 已滿）') + (wk1 ? '，「' + wk1 + '」再 +1 SP' : '')) } }
      /* 吞噬者倒下：肚子裡的人回來（血量維持、狀態恢復計時） */
      if (u.side === 'm') P.forEach(function (x) { var q = x.st.filter(function (s) { return s.swal && s.src === u })[0]; if (!q || x.dead) return; removeStatus(x, q); x.st.forEach(function (s) { s.paused = false }); if (e) { (e._rel = e._rel || []).push(x.name + ' 從 ' + u.name + ' 的肚子裡逃出來了'); (e.relS = e.relS || []).push(x.i) /* 被吞的人逃出來（不要跟反擊的隨機屬性 rel 撞名） */ } });
      if (e) { if (u.side === 'm') (e.dead = e.dead || []).push(u.i); else (e.pko = e.pko || []).push(u.i) }
      return true;
    }
    /* 逃出肚子的文字等這一行的傷害寫完才接在後面 */
    function flushRel(e) { if (e && e._rel) { e.txt += '；' + e._rel.join('；'); delete e._rel } if (e && e._spk) { e.txt += '；' + e._spk.join('；'); delete e._spk } if (e && e._spm) { e.txt += '；' + e._spm.join('；'); delete e._spm } }
    function revive(u, f, why, e, pil) { u.st = []; if (u.gmax) u.guard = u.gmax; /* 復活：防盾值補滿 */ u.hp = Math.max(1, Math.round(u.b.mhp * f)); if (e) { e.txt += '；' + u.name + ' 因「' + why + '」復活（' + u.hp + ' 生命）'; (e.rev = e.rev || []).push([u.side, u.i]); if (pil && u.side === 'p') (e.rvr = e.rvr || []).push(u.i) /* 先祖之鄉、神恩：畫面上金色光柱往上升 */ } }

    /* --- 反應技 --- */
    function react(d, a, isP, isM, parts) {
      if (!d.reaction || d.dead || ctrl(d, 'stun') || ctrl(d, 'sleep') || ctrl(d, 'petrify')) return null;
      var rows = (D.EFF[d.reaction] || []).filter(function (e) { return e.effect_kind === 'reaction' });
      if (!rows.length) return null;
      var tr = rows[0].trigger, ok = tr === 'hit_any' || tr === 'damaged' || (tr === 'hit_p' && isP) || (tr === 'hit_m' && isM);
      if (ok && rows.some(function (r) { return r.effect === 'holy_revenge' })) { if (a.side === d.side || !(d.pgm && d.pg > 0) || d._hrA === ACTN) return null; d._hrA = ACTN } /* 神聖復仇：有防盾時、敵人的攻擊才觸發；一次行動只判定一次 */
      if (ok && rows.some(function (r) { return r.effect === 'zanshin' })) { if (a.side === d.side || d._zsA === ACTN) return null; d._zsA = ACTN } /* 劍殘心：只有敵人的攻擊才觸發；同一個敵人的一次行動（範圍、多段）只判定一次 */
      if (ok && rows.some(function (r) { return r.effect === 'mys_sp' })) { if (a.side === d.side || d._msA === ACTN) return null; d._msA = ACTN } /* 秘能回授：只有敵人的攻擊；一次行動只判定一次 */
      if (ok && rows.some(function (r) { return r.effect === 'aqua_sp' })) { if (a.side === d.side || d._aqA === ACTN) return null; d._aqA = ACTN } /* 寶瓶聖詠詩：只有敵人的攻擊才觸發；一次行動只判定一次 */
      if (!ok || RND() >= (num(rows[0].trigger_chance) || 0)) return null;
      var out = { name: D.SK[d.reaction].n, post: [] };
      rows.forEach(function (r) {
        var k = r.effect;
        if (k === 'block') out.block = true;
        else if (k === 'reduce') out.reduce = num(r.value);
        else if (k === 'reflect') { out.refl = num(r.value); out.post.push(r) } /* 聖鏡反照 */
        else if (k === 'absorb') { var els = String(r.condition || '').split(';').filter(Boolean); if (parts.some(function (x) { return els.indexOf(x.e) >= 0 })) out.absorb = els; else out.none = true }
        else if (k === 'apply_status' && r.target === 'self') applyStatus(d, d, r.status_name, r.turns, 1, null);
        else out.post.push(r);
      });
      if (out.none && !out.block && !out.reduce && !out.post.length) return null;
      return out;
    }
    /* 反應技：擋下／減傷／吸收在受擊當下就生效（影響那一下的傷害），
       但「發動」本身排進佇列，等敵人整招（含招式後的符文）結算完，才依速度順序一個一個演出、結算反擊／回血／上狀態 */
    function isCtr(r) { return r.effect === 'counter' }
    /* 同一招技能，每個被打的人最多反擊一次（多段招式不會被反擊好幾次）；格擋、減傷等防禦效果照常每段判定 */
    function reactPost(d, a, re, e) {
      if (!re) return; e._rq = e._rq || [];
      if (re.post.some(isCtr) && e._rq.some(function (z) { return z.d === d && z.a === a && z.re.post.some(isCtr) })) {
        re = Object.assign({}, re, { post: re.post.filter(function (r) { return !isCtr(r) }) });
        if (!re.block && !re.reduce && !re.absorb && !re.post.length) return;
      }
      e._rq.push({ d: d, a: a, re: re });
    }
    /* 幻獸給主人的被擊效果（t = 被打的人、u = 攻擊者）：
       九幽龍鱗盾（反彈傷害的一定比例，整招結束後才反彈）、風壁庇護（幻獸反擊，一招只反擊一次）、靜電鍍膜（機率麻痺攻擊者，一招只判定一次） */
    function bstOnHurt(t, u, real, e) {
      if (u.owner) return; /* 幻獸本身不會被反彈、反擊 */
      t.st.forEach(function (s) { if (s.paused) return; s.rows.forEach(function (r) {
        if (r.k === 'reflect') { var ra = Math.round(real * r.v); if (ra > 0) (e._th = e._th || []).push({ d: t, a: u, amt: ra, nm: s.n }) }
        else if (r.k === 'beast_counter' && t.bst && u.side !== t.side) { e._bc = e._bc || []; if (!e._bc.some(function (z) { return z.d === t && z.a === u })) e._bc.push({ d: t, a: u, v: r.v, nm: s.n }) }
        else if (r.k === 'para_on_hurt') { e._pz = e._pz || []; if (e._pz.some(function (z) { return z[0] === t && z[1] === u })) return; e._pz.push([t, u]); if (!u.dead && applyStatus(t, u, '麻痺', 1, r.v, null)) (e._x = e._x || []).push(t.name + ' 的「' + s.n + '」讓 ' + u.name + ' 陷入「麻痺」') }
      }) });
    }
    /* 風壁庇護的反擊：幻獸衝出去打攻擊者（幻獸攻擊力 × v 的疾風傷害，必中、不觸發反應） */
    function bstCounter(x) {
      var d = x.d, a = x.a; if (d.dead || a.dead || banished(a) || !d.bst) return;
      var px = bproxy(d, false), hiM = stat(d, 'matk') > stat(d, 'patk'), parts = [{ d: hiM ? 'm' : 'p', e: 'wind', r: x.v }];
      var r = line({ side: 'p', a: d.i, bst: ['wind', 0], ty: 'damage', tg: a.side === 'm' ? [a.i] : [], tgP: a.side === 'p' ? [a.i] : [], txt: '' });
      var y = dmgOnce(px, a, parts, { cr: 0, cd: 0 }, { sure: true, noReact: true });
      if (y.void) { r.txt = d.bst.name + '（幻獸）的「' + x.nm + '」反擊 ' + a.name + '，但沒有效果'; r.hp = hpSnap(); return }
      NC = { el: 'wind', dt: parts[0].d, c: y.crit }; var real = y.amt ? hurt(a, y.amt, px) : 0;
      r.txt = d.bst.name + '（幻獸）的「' + x.nm + '」反擊 ' + a.name + (y.crit ? ' 暴擊！' : ' ') + real + ' 疾風傷害'; addStat(r, d, 'dmg', real, x.nm); checkDeath(a, r); flushRel(r); r.hp = hpSnap();
    }
    /* 符文佇列：攻擊方的符文在招式結束後一個一個獨立成行（rn = 符文編號，畫面用 rfx 決定特效） */
    function rq(e, rid, run) { (e._rn = e._rn || []).push({ rid: rid, run: run }) }
    function fxOn(r, fx, src, tgs) { r.rfx = fx; r.side = src.side; r.a = src.i; r.rtg = tgs.map(function (t) { return [t.side, t.i] }) }
    var RUNEN = { rune01: '火炬之光', rune02: '霜之停滯', rune03: '雷神之鎚', rune04: '風之氣息' };
    var RUNEST = { rune01: 'fire', rune02: '霜凝', rune03: '麻痺', rune04: '風化' }; /* 元素符文附加的狀態（fire = 依攻擊力高低選血沸或魂灼） */
    function flushRunes(e) {
      var q = e._rn || []; delete e._rn; if (!q.length) return;
      /* 元素符文：同一個符文的所有目標合成一行，排在最前面（緊接著主攻擊） */
      var els = {}, order = [];
      q.forEach(function (x) { if (!x.elx) return; if (!els[x.rid]) { els[x.rid] = []; order.push(x.rid) } els[x.rid].push(x) });
      order.forEach(function (rid) {
        var L = els[rid], u = L[0].u, out = [], tgs = []; if (u.dead) return;
        var r = line({ rn: rid, txt: '' });
        L.forEach(function (x) { if (x.t.dead || banished(x.t)) return; NC = { el: L[0].el, dt: x.dt || 'm' }; var d = hurt(x.t, x.amt, u); addStat(r, u, 'dmg', d, RUNEN[rid]); addStat(r, x.t, 'taken', d, u.name + ' ' + RUNEN[rid]); out.push(x.t.name + ' ' + d); if (tgs.indexOf(x.t) < 0) tgs.push(x.t); checkDeath(x.t, r) });
        if (!out.length) { ev.pop(); return }
        var dt = L[0].dt; r.txt = u.name + ' 的「' + RUNEN[rid] + '」：' + out.join('、') + ' ' + ELN[L[0].el] + (dt === 'p' ? '物理' : dt === 'm' ? '魔法' : '') + '傷害'; r.el = L[0].el; fxOn(r, 'el', u, tgs);
        /* 附加狀態：每個被追加傷害的目標各一次。火炬之光看物攻、魔攻較高者（血沸／魂灼）；雷神之鎚的麻痺對 Boss 無效 */
        var sn = RUNEST[rid] === 'fire' ? (stat(u, 'patk') >= stat(u, 'matk') ? '血沸' : '魂灼') : RUNEST[rid], tn = RV(D, rid, 1, rid === 'rune03' ? 1 : 3, u), ch = RV(D, rid, 2, rid === 'rune03' ? 0.15 : 1, u), chB = RV(D, rid, 3, 0.05, u);
        if (sn && !u.dead) tgs.forEach(function (t) { if (t.dead || banished(t)) return; applyStatus(u, t, sn, tn, rid === 'rune03' && t.boss ? chB * 2 : ch, r) /* 雷神之鎚：對首領用另一個機率（applyStatus 對首領控制會減半，所以先乘 2） */ });
        flushSt(r); flushRel(r); r.hp = hpSnap();
      });
      q.forEach(function (x) { if (x.elx) return; var r = line({ rn: x.rid, txt: '' }); if (x.run(r) === false) { ev.splice(ev.indexOf(r), 1); return } flushSt(r); flushRel(r); r.hp = hpSnap() });
    }
    function flushReact(e) {
      var q = e._rq || [], th = e._th || [], bc = e._bc || [], items = [], tm = {}; delete e._rq; delete e._th; delete e._bc; delete e._pz;
      q.forEach(function (x) { items.push({ k: 'r', d: x.d, a: x.a, re: x.re }) });
      bc.forEach(function (x) { items.push({ k: 'b', d: x.d, a: x.a, v: x.v, nm: x.nm }) });
      /* 荊棘之皇冠：同一個人被多段打到，合併成一次反彈 */
      th.forEach(function (x) { var key = x.d.side + x.d.i + '>' + x.a.side + x.a.i + (x.fr || '') + (x.nm || ''); if (!tm[key]) { tm[key] = { k: 't', d: x.d, a: x.a, amt: 0, fr: x.fr, nm: x.nm, fire: x.fire, el: x.el, st: x.st, turns: x.turns, acid: x.acid }; items.push(tm[key]) } tm[key].amt += x.amt });
      if (!items.length) return;
      /* 速度高的先反應（同速維持觸發順序） */
      items = items.map(function (x, n) { return { x: x, n: n, s: stat(x.d, 'speed') } }).sort(function (p, q) { return q.s - p.s || p.n - q.n }).map(function (p) { return p.x });
      items.forEach(function (x) { if (x.k === 't') thornLine(x); else if (x.k === 'b') bstCounter(x); else reactLine(x.d, x.a, x.re) });
    }
    function thornLine(x) {
      var d = x.d, a = x.a; if (a.dead || x.amt <= 0) return;
      var r = line({ side: d.side, a: d.i, rk: 'thorn', rn: x.fr || x.nm ? '' : 'rune11', frost: x.fr && !x.fire ? 1 : 0, fire: x.fire ? 1 : 0, acid: x.acid ? 1 : 0, rt: [a.side, a.i], txt: '' }); if (x.el) NC = { el: x.el, dt: 'p' };
      var th = hurt(a, x.amt, d), nm = x.fr || x.nm || '荊棘之皇冠'; r.txt = d.name + ' 的「' + nm + '」反彈 ' + th + (x.fire ? ' 火焰傷害給 ' : x.fr ? ' 冰霜傷害給 ' : x.el ? ' ' + (ELN[x.el] || '') + '傷害給 ' : ' 真實傷害給 ') + a.name; if (x.st && !a.dead) applyStatus(d, a, x.st, x.turns || 3, 1, r); flushSt(r);
      addStat(r, d, 'dmg', th, nm); addStat(r, a, 'taken', th, d.name + ' ' + nm); checkDeath(a, r); flushRel(r); r.hp = hpSnap();
    }
    function reactLine(d, a, re) {
      if (d.dead) return;
      var zs = re.post.filter(function (r) { return r.effect === 'zanshin' })[0]; if (zs) { zanshinLine(d, re, zs); return }
      var hr = re.post.filter(function (r) { return r.effect === 'holy_revenge' })[0];
      if (hr) { if (a.dead || banished(a)) return; var rq9 = line({ side: d.side, a: d.i, rk: 'holyrev', rt: [a.side, a.i], rname: re.name, txt: d.name + ' 發動「' + re.name + '」' }); /* 神聖復仇：軍團長最大生命 100% 的光屬性物理傷害（扣防禦、光抗，有浮動，不暴擊） */
        var pa9 = Math.max(1, stat(d, 'patk')), y9 = dmgOnce(d, a, [{ d: 'p', e: 'light', r: d.b.mhp * (num(hr.value) || 1) / pa9 }], { cr: -9, cd: 0 }, { noReact: true, sure: true });
        if (y9.amt) { NC = { el: 'light', dt: 'p', c: false }; var rl9 = hurt(a, y9.amt, d); rq9.txt += '，對 ' + a.name + ' 造成 ' + rl9 + ' 光屬性傷害'; addStat(rq9, d, 'dmg', rl9, re.name); addStat(rq9, a, 'taken', rl9, d.name + ' ' + re.name); checkDeath(a, rq9) } else rq9.txt += '，但沒有效果';
        flushSt(rq9); flushRel(rq9); rq9.hp = hpSnap(); return }
      var ctr = re.post.filter(function (r) { return r.effect === 'counter' }), canCtr = ctr.length && !a.dead && (!hooks.counter || hooks.counter(d, a));
      var sts = re.post.filter(function (r) { return r.effect === 'apply_status' && r.target === 'attacker' }), hl = re.post.filter(function (r) { return r.effect === 'heal' });
      var def = re.block || re.reduce || re.absorb;
      if (ctr.length && !canCtr && !def && !hl.length && !(sts.length && !a.dead)) return; /* 只剩打不到的反擊（攻擊者已倒下）：不演 */
      /* rk：counter = 攻擊動作打回去；debuff = 攻擊動作＋對方腳下向下的光圈；buff = 自己發光 */
      var r = line({ side: d.side, a: d.i, rk: canCtr ? 'counter' : re.refl && !a.dead ? 'refl' : (sts.length && !a.dead) ? 'debuff' : 'buff', rt: [a.side, a.i], rname: re.name,
        txt: d.name + ' 發動「' + re.name + '」' + (re.block ? '，擋下攻擊' : re.reduce ? '，減輕傷害' : re.absorb ? '，吸收屬性傷害' : '') });
      if (canCtr) {
        var rEl = pickOne(EL4), parts = ctr.map(function (q) { return { d: q.dmg_type || 'p', e: q.element === 'rand4' ? rEl : (q.element || ''), r: num(q.value) } }); if (ctr.some(function (q) { return q.element === 'vjform' })) { var vf = d.vjF, vr = num(ctr[0].value) || 1; parts = vf === 'holy' ? [{ d: 'p', e: 'light', r: vr }] : vf === 'sin' ? [{ d: 'p', e: 'dark', r: vr }] : vf === 'div' ? [{ d: 'p', e: 'light', r: vr / 2 }, { d: 'p', e: 'dark', r: vr / 2 }] : [{ d: 'p', e: '', r: vr }]; r.vjc = vf || 'none' } /* 聖罪回響：反擊屬性跟著型態 */ if (ctr.some(function (q) { return q.element === 'tsform' })) { var tf9 = d.tsF, tr9 = num(ctr[0].value) || 1; parts = [{ d: 'p', e: tf9 ? TSE[tf9] : '', r: tr9 }]; r.utsu = tf9 || 'none' } /* 化狸‧空蟬：反擊屬性跟著三相流轉的型態 */ if (ctr.some(function (q) { return q.element === 'rand4' })) r.rel = rEl; /* 元素反衝：隨機屬性 */
        var pvC = d.side === 'p' ? preyV(a, d) : 0;
        if (d.special && d.special.some(function (x) { return x.k === 'arc_burst' })) d._abN = (d._abN | 0) + 1; /* 奧術爆裂：回擊也算一次攻擊 */
        if (ctr.some(function (q) { return q.condition === 'split' })) { var outS = []; parts.forEach(function (pq, hi) { if (a.dead || a.hp <= 0) return; var xs = dmgOnce(d, a, [pq], { cr: 0, cd: 0 }, { noReact: true, mult: 1 + pvC }); if (xs.miss) { numAdd(a, 0, 'miss', { h: hi }); outS.push('閃開'); return } NC = { el: pq.e || '', dt: pq.d, c: xs.crit, h: hi }; var rs = hurt(a, xs.amt, d); outS.push((xs.crit ? '暴擊 ' : '') + rs); addStat(r, d, 'dmg', rs, re.name); addStat(r, a, 'taken', rs, d.name + ' ' + re.name) }); r.txt += '，反擊 ' + a.name + ' ' + outS.join('、') + ' 傷害'; r._land = 1; r.rsplit = parts.length; checkDeath(a, r); if (r._x) { r.txt += '（' + r._x.join('，') + '）'; delete r._x } } else { /* 空圓舞：物理、魔法各算一下 */
        var x = dmgOnce(d, a, parts, { cr: 0, cd: 0 }, { noReact: true, mult: 1 + pvC, hitAdd: pvC ? 0.1 : 0 });
        if (r.vjc && r.vjc !== 'none' && !d.dead && !x.miss) vjGain(d, { id: 'vjc', parts: parts }, r); /* 反擊也疊戒律／罪業 */
        if (x.miss) { r.txt += '，反擊被閃開'; r.rmiss = 1; numAdd(a, 0, 'miss') }
        else if (x.amt) { var cp = parts.reduce(function (p1, p2) { return p2.r > p1.r ? p2 : p1 }, parts[0]); NC = { el: cp.e || '', dt: cp.d, c: x.crit }; var real = hurt(a, x.amt, d); r.txt += '，反擊 ' + a.name + (x.crit ? ' 暴擊！' : ' ') + real + ' 傷害'; addStat(r, d, 'dmg', real, re.name); addStat(r, a, 'taken', real, d.name + ' ' + re.name);
          ctr.forEach(function (q) { var cvm = /^carve:(\w+)$/.exec(q.condition || ''); if (cvm && RUNE_N[cvm[1]] && !a.dead && a.hp > 0 && a.side === 'm') { a.st = a.st.filter(function (s9) { return !s9.rows.some(function (r9) { return r9.k === 'rune_mark' }) }); if (applyStatus(d, a, RUNE_N[cvm[1]], 3, 1, r, re.name)) (r.rmk = r.rmk || []).push([a.i, cvm[1]]) } /* 熔火迴擊：反擊打完刻火焰符文 */ if (q.condition === 'el_status' && r.rel && !a.dead && a.hp > 0 && ELST[r.rel] && applyStatus(d, a, ELST[r.rel], parseInt(q.turns, 10) || 3, 1, r)) r.dring = 1 }); r._land = 1; checkDeath(a, r); huntPost(d, [a], pvC ? [a] : [], x.crit, r); if (r._x) { r.txt += '（' + r._x.join('，') + '）'; delete r._x } } }
      }
      hl.forEach(function (q) { if (d.dead) return; var h = num(q.value) * (q.base === 'p_atk' ? stat(d, 'patk') : stat(d, 'matk')), c = RND() < stat(d, 'crit'); h *= (1 + d.b.heal) * (c ? 1 + stat(d, 'cdmg') : 1); var got = heal(d, d, h); if (got) { r.txt += '，' + d.name + (c ? ' 暴擊！' : ' ') + '恢復 ' + got + ' 生命'; addStat(r, d, 'heal', got, re.name) } });
      if (re.reflAmt > 0 && !a.dead && a.hp > 0) { NC = { el: 'light', dt: 'm', tr: 1 }; var rfl = hurt(a, Math.max(1, Math.round(re.reflAmt)), d); r.txt += '，反彈 ' + rfl + ' 傷害給 ' + a.name; r.refl = 1; addStat(r, d, 'dmg', rfl, re.name); addStat(r, a, 'taken', rfl, d.name + ' ' + re.name); checkDeath(a, r) } /* 聖鏡反照：反彈這次傷害（減傷前）的 70% */
      re.post.forEach(function (q) { if (q.effect !== 'gold_clone' || d.dead) return; var mh = Math.max(1, Math.round(d.b.mhp * (num(q.value) || 0.5))); if (d.clone) { d.clone.mhp = mh; d.clone.hp = mh; r.txt += '，黃金分身補滿（' + mh + ' 生命）' } else { d.clone = { hp: mh, mhp: mh }; r.txt += '，在身前創造黃金分身（' + mh + ' 生命）' } r.gcS = [d.i]; r.rk = 'buff' }); /* 黃金造物 */
      if (re.post.some(function (q) { return q.effect === 'mys_sp' }) && !d.dead) { var cand = friends(d).filter(function (f) { return f.side === 'p' && f !== d && !f.dead && !banished(f) && !swallowed(f) }); if (!cand.length) cand = [d]; var mn = Math.min.apply(null, cand.map(function (f) { return f.sp | 0 })), pool = cand.filter(function (f) { return (f.sp | 0) === mn }), tf = pool[Math.floor(RND() * pool.length)]; if (SPM) { var s1 = tf.sp | 0; tf.sp = Math.min(SPMAX, s1 + 1); if (tf.sp > s1) numAdd(tf, 1, 'sp') } r.msp = [d.i, tf.i]; if (SPM) r.txt += '，' + tf.name + ' SP +1' } /* 秘能回授：SP 最少的隊友（不含自己，同樣少隨機）SP +1 */
      if (re.post.some(function (q) { return q.effect === 'aqua_sp' }) && !d.dead) { var aq = []; friends(d).forEach(function (f) { if (f.side !== 'p' || f.dead || banished(f) || swallowed(f)) return; aq.push(f.i); if (SPM) { var s0 = f.sp | 0; f.sp = Math.min(SPMAX, s0 + 1); if (f.sp > s0) numAdd(f, 1, 'sp') } }); r.aqua = [d.i, aq]; if (SPM) r.txt += '，全隊 SP +1' } /* 寶瓶聖詠詩 */
      sts.forEach(function (q) { if (q.condition === 'on_hit' && !r._land) return; /* 風纏箭：反擊打中才附加 */ var sn = String(q.status_name || ''); if (sn.indexOf('|') >= 0) sn = pickOne(sn.split('|')); /* 復仇亡咒：從清單隨機挑一個 */ if (!a.dead && applyStatus(d, a, sn, q.turns, 1, r)) r.dring = 1 }); delete r._land;
      flushSt(r); flushRel(r); r.hp = hpSnap();
    }

    /* --- 一次行動 --- */
    function act(u) { if (begin(u)) finish(u) }
    /* 以懼為食（魘夢惡魔）：在噩夢裡的人輪到自己行動時失去最大生命 v，牠恢復同樣的量（一次只有一隻吸；不會把人吵醒） */
    function fearFeed(u) {
      if (u.side !== 'p' || banished(u)) return; var ns = u.st.filter(function (q) { return !q.paused && q.rows.some(function (r) { return r.k === 'nightmare' }) })[0]; if (!ns) return;
      var F = M.filter(function (x) { return !x.dead && !banished(x) && (x.special || []).some(function (q) { return q.k === 'fear_feed' }) }); if (!F.length) return;
      var f = F.indexOf(ns.src) >= 0 ? ns.src : F[0], sp = f.special.filter(function (q) { return q.k === 'fear_feed' })[0], nm = D.SK[sp.id] ? D.SK[sp.id].n : '以懼為食', r = line({ side: 'm', a: f.i, sk: sp.id, ty: 'buff', feedT: u.i, txt: '' });
      NC = { el: 'dark', dt: 'm' }; var v = hurt(u, Math.max(1, Math.round(u.b.mhp * (sp.v || 0.05))), f, true); NC = { h: 0 }; var g = heal(f, f, v, null, true); NC = null; addStat(r, u, 'taken', v, f.name + ' ' + nm);
      r.txt = f.name + ' 的「' + nm + '」：' + u.name + ' 失去 ' + v + ' 生命' + (g ? '，' + f.name + ' 恢復 ' + g : ''); checkDeath(u, r); flushRel(r); r.hp = hpSnap() }
    /* 不可名狀之影：時間到就發作（施放當下的魔攻 × v 的黑暗魔法傷害；不吃防盾、不會把噩夢中的人打醒） */
    function shadeBurst(u, L) { L.forEach(function (s) { if (u.dead || banished(u)) return; var q = s.rows.filter(function (r) { return r.k === 'shade' })[0], c = s.src; 
      var v = Math.max(1, Math.round(q.amt * (1 - Math.min(stat(u, 'mred'), 0.9)) * (1 - Math.min(resOf(u, 'dark'), 0.9)) * (1 + sv(u, 'dmg_taken_rate')))), r = line({ side: 'p', a: u.i, shadeX: u.i, txt: '' });
      NC = { el: 'dark', dt: 'm' }; var d = hurt(u, v, c, true); NC = null; addStat(r, u, 'taken', d, c.name + ' ' + s.n); r.txt = '「' + s.n + '」發作，' + u.name + ' 受到 ' + d + ' 黑暗魔法傷害'; checkDeath(u, r); flushRel(r); r.hp = hpSnap() }) }
    /* 行動開始的結算；回傳 false = 這次不能行動（放逐中、被持續傷害打倒、昏迷／睡眠／石化），已經記完戰報 */
    function begin(u) {
      flushBoom(); /* 保險：別的地方打倒、還沒炸的先炸 */
      nowAct = u;
      if (u._xtra) { /* 翠嵐順風：立刻再行動一次（持續傷害、回復、每回合觸發的效果都不再算一次） */
        var ex = line({ side: u.side, a: u.i, txt: '' });
        if (u.dead || banished(u) || ctrl(u, 'deathcurse') || ctrl(u, 'stun') || ctrl(u, 'sleep') || ctrl(u, 'petrify')) { ex.txt = u.name + ' 無法行動'; ex.idle = 1; ex.hp = hpSnap(); endAct(u, null); nwrTurn(u); return false }
        u._e = ex; return true;
      }
      if (u.st.some(function (q) { return q.rows.some(function (r) { return r.k === 'wclone' }) })) u.st = u.st.filter(function (q) { return !q.rows.some(function (r) { return r.k === 'wclone' }) }); /* 明鏡止水：到下次行動開始還沒被打就散掉（不給 SP） */
      if (!u.dead && !u.undead && u.special && u.special.some(function (x) { return x.k === 'scorch' })) scorchTick(u);
      if (!u.dead && !u.undead) selfBurn(u);
      if (u.st.some(function (q) { return q.rows.some(function (r) { return r.k === 'until_act' }) })) u.st = u.st.filter(function (q) { return !q.rows.some(function (r) { return r.k === 'until_act' }) }); /* 星儀異象：到下次行動前為止 */
      if (!u.dead && !u.undead) beastPulse(u);
      if (!u.dead) fearFeed(u);
      if (u.dead) { flushBoom(); return false }
      var e = line({ side: u.side, a: u.i, txt: '' });
      /* 行動開始：聖潔驅散 → 放逐回歸 → 持續傷害／回復 */
      var sw = u.st.filter(function (s) { return s.swal })[0];
      if (sw) { e.txt = u.name + ' 在 ' + sw.src.name + ' 的肚子裡'; e.idle = 1; e.hp = hpSnap(); nwrTurn(u); return false }
      var ban = u.st.filter(function (s) { return s.banish })[0];
      if (ban) {
        if (ban.turns <= 0) {
          removeStatus(u, ban); u.st.forEach(function (s) { s.paused = false });
          var src = ban.src, r0 = ban.rows.filter(function (r) { return r.k === 'banish' })[0], c = RND() < stat(src, 'crit');
          var amt = Math.round(r0.amt * (1 + stat(src, 'mdmg')) * (1 - Math.min(stat(u, 'mred'), 0.9)) * (c ? 1 + stat(src, 'cdmg') : 1));
          NC = { el: '', dt: 'm', c: c }; var real = hurt(u, amt, src); e.txt = u.name + ' 從裂隙回來，' + (c ? '暴擊！' : '') + '受到 ' + real + ' 魔法傷害'; addStat(e, src, 'dmg', real, '秘法裂隙'); e.snap = 1;
          if (checkDeath(u, e) || u.undead) { flushRel(e); e.hp = hpSnap(); flushBoom(); return false }
          e.hp = hpSnap(); e = line({ side: u.side, a: u.i, txt: '' });
        } else { ban.turns--; e.txt = u.name + ' 被放逐在時空裂隙中'; e.idle = 1; e.hp = hpSnap(); nwrTurn(u); return false }
      }
      var tick = [];
      /* 職業精通：每回合開始（自己行動開始時，被控制也照樣觸發）。回血、SP 只跳數字不寫戰報；驅魔、劍心有發動才寫 */
      var MS = u.mst || {};
      if (MS.regen_self) { var gS = heal(u, u, u.b.mhp * MS.regen_self.v, null, true); if (gS) numAdd(u, gS, 'h') }
      if (MS.heal_lowest) { var fl = friends(u).filter(function (q) { return !q.dead && !banished(q) && q.hp < q.b.mhp }); if (fl.length) { var lw = fl.reduce(function (a, b) { return b.hp / b.b.mhp < a.hp / a.b.mhp ? b : a }); var gL = heal(u, lw, lw.b.mhp * MS.heal_lowest.v, null, true); if (gL) { numAdd(lw, gL, 'h'); addStat(e, u, 'heal', gL, MS.heal_lowest.n) } } }
      if (MS.cleanse && RND() < (MS.cleanse.ch == null ? 1 : MS.cleanse.ch)) { /* 驅魔：精通機率（牧師 50%） */ if (true) { var fc = friends(u).filter(function (q) { return !q.dead && debuffs(q).some(function (s) { return !s.swal && !s.banish }) }); if (fc.length) { var ct = pickOne(fc), cs = pickOne(debuffs(ct).filter(function (s) { return !s.swal && !s.banish })); removeStatus(ct, cs); tick.push('「' + MS.cleanse.n + '」解除 ' + ct.name + ' 的「' + cs.n + '」') } } }
      if (MS.sp_turn && SPM && rounds > 1 && RND() < MS.sp_turn.ch) { var s0 = u.sp | 0; u.sp = Math.min(SPMAX, s0 + 1); if (u.sp > s0) { numAdd(u, 1, 'sp'); tick.push('「' + MS.sp_turn.n + '」SP +1') } } /* 跟每回合自然回 SP 一樣，第 1 回合不觸發 */
      if (MS.verdict_balance && u.vjOn && RND() < MS.verdict_balance.ch) { var vbD = RND() < 0.5; if (vbD) { u.vjD = Math.min(u.vjMax, (u.vjD | 0) + 1); u.vjDt = u.vjT } else { u.vjL = Math.min(u.vjMax, (u.vjL | 0) + 1); u.vjLt = u.vjT } u.vjLast = vbD ? 'dark' : 'light'; tick.push('「' + MS.verdict_balance.n + '」' + (vbD ? '罪業 ' + u.vjD : '戒律 ' + u.vjL)); e.vjg = [u.i, u.vjL, u.vjD]; vjForm(u, e) } /* 聖律歸衡：每回合 35% 隨機得到 1 層戒律或罪業 */
      if (MS.mys_turn && RND() < MS.mys_turn.ch) { mysAdd(u, 1, null); var ms9 = u.st.filter(function (q) { return q.n === '秘識' })[0]; tick.push('「' + MS.mys_turn.n + '」秘識 ' + (ms9 ? ms9.stk : 1) + ' 層'); e.mysT = u.i } /* 星輝啟示：每回合 30% 得到 1 層秘識 */
      if (MS.abyss_orb && !u.st.some(function (q) { return q.n === (MS.abyss_orb.st || '深淵之力') }) && RND() < MS.abyss_orb.ch && applyStatus(u, u, MS.abyss_orb.st || '深淵之力', MS.abyss_orb.turns || 6, 1, null)) { tick.push('「' + MS.abyss_orb.n + '」獲得「' + (MS.abyss_orb.st || '深淵之力') + '」'); e.abyN = 1 } /* 深淵之遺（瑟琳 120 級）：每回合機率獲得深淵之力（最多 1 顆） */
      if (MS.orb_turn && RND() < MS.orb_turn.ch) { var miss = EL4.filter(function (el) { return !u.st.some(function (q) { return q.n === ORB[el] }) }); if (miss.length) { var oe = pickOne(miss); if (applyStatus(u, u, ORB[oe], MS.orb_turn.turns || 6, 1, null)) { tick.push('「' + MS.orb_turn.n + '」獲得「' + ORB[oe] + '」'); e.orbN = [ORB[oe]] } } } /* 精靈祝福：每回合機率獲得一顆還沒有的光球 */
      var spE = u.special && u.special.filter(function (x) { return x.k === 'sp_elem' })[0];
      if (spE && SPM) { var EDB = String(spE.cond || '').split('|').filter(Boolean), seen = {}; foes(u).forEach(function (f) { f.st.forEach(function (q) { if (!q.paused && EDB.indexOf(q.n) >= 0) seen[q.n] = 1 }) }); if (Object.keys(seen).length >= 2) { var s1 = u.sp | 0; u.sp = Math.min(SPMAX, s1 + (spE.v | 0 || 1)); if (u.sp > s1) { numAdd(u, u.sp - s1, 'sp'); tick.push('「' + (D.SK[spE.id] ? D.SK[spE.id].n : '元素汲取') + '」SP +' + (u.sp - s1)) } } } /* 元素汲取：敵方合計 2 種以上元素減益 */
      var wpI = u.special && u.special.filter(function (x) { return x.k === 'wpn_infuse' })[0]; if (wpI && RND() < (wpI.v || 0.3) && applyStatus(u, u, wpI.st || '武器賦能', parseInt(wpI.turns, 10) || 2, 1, null)) { tick.push('「' + (D.SK[wpI.id] ? D.SK[wpI.id].n : '武器賦能') + '」武器纏上奧術符文'); e.wpI = 1 } /* 武器賦能 */
      var pnS = u.special && u.special.filter(function (x) { return x.k === 'pisces_noc' })[0]; /* 雙魚小夜曲：自己回合開始時機率發動，全隊回復最大生命 10%＋「雙魚撫慰」（物理、魔法減傷 +10%）到這回合結束 */
      if (pnS && RND() < (pnS.v || 0.25)) { var pnN = D.SK[pnS.id] ? D.SK[pnS.id].n : '雙魚小夜曲', pnT = []; friends(u).forEach(function (f) { if (f.dead || banished(f) || swallowed(f)) return; var g = heal(u, f, f.b.mhp * (num(pnS.cond) || 0.1), null, true); if (g) numAdd(f, g, 'h'); f.st = f.st.filter(function (q) { return q.n !== (pnS.st || '雙魚撫慰') }); if (applyStatus(u, f, pnS.st || '雙魚撫慰', 99, 1, null)) { var q0 = f.st.filter(function (q) { return q.n === (pnS.st || '雙魚撫慰') })[0]; if (q0) q0.rndEnd = 1 } if (f.side === 'p') pnT.push(f.i) }); tick.push('「' + pnN + '」全隊回復 ' + Math.round((num(pnS.cond) || 0.1) * 100) + '% 生命，獲得「' + (pnS.st || '雙魚撫慰') + '」'); e.pnc = [u.i, pnT] }
      var abS = u.st.filter(function (q) { return q.n === '秘法壁壘' })[0]; if (abS) { abS.shield -= u.b.mhp * 0.15; if (abS.shield <= 0) { removeStatus(u, abS); tick.push('秘法壁壘消散') } else tick.push('秘法壁壘衰減（剩 ' + Math.round(abS.shield) + '）') } /* 秘法壁壘：每回合開始減少最大生命 15% */
      if (MS.preheat_turn && RND() < MS.preheat_turn.ch && applyStatus(u, u, '預熱', 3, 1, null)) tick.push('「' + MS.preheat_turn.n + '」預熱 +1'); /* 精工鍛造 */
      var cdR = u.special && u.special.filter(function (x) { return x.k === 'cd_ramp' })[0]; if (cdR) { var cap9 = num(cdR.cond) || 1.2; if ((u._cdr || 0) < cap9 - 1e-9) u._cdr = Math.min(cap9, (u._cdr || 0) + cdR.v) } /* 知識累積：每回合爆傷 +30%，最多 +120% */
      if (u.special && u.special.some(function (x) { return x.k === 'leaf_turn' })) { u.st = u.st.filter(function (q) { return !q.leafP }); if (applyStatus(u, u, '樹之恩', 1, 1, null)) { var lq = u.st.filter(function (q) { return q.n === '樹之恩' }); lq[lq.length - 1].leafP = true } } /* 樹之恩：每次行動開始換一片新的，撐到下次行動 */
      if (MS.buff_turn && MS.buff_turn.st && RND() < MS.buff_turn.ch) { if (applyStatus(u, u, MS.buff_turn.st, MS.buff_turn.turns, 1, null)) tick.push('「' + MS.buff_turn.n + '」獲得「' + MS.buff_turn.st + '」') }
      if (u.pgm) { u._ownT = (u._ownT | 0) + 1; var pgT = u.special.filter(function (x) { return x.k === 'pg_turn' })[0]; if (pgT && u._ownT % 2 === 1) { var gp = pgAdd(u, 1, null); if (gp) { (e.pgg = e.pgg || []).push([u.i, u.pg, gp]); tick.push('「' + (D.SK[pgT.id] ? D.SK[pgT.id].n : '鋼鐵軍紀') + '」防盾值 +1（' + u.pg + ' 層）') } } } /* 鋼鐵軍紀：自己第 1、3、5…回合開始 +1 層 */
      u.st.forEach(function (s) { if (!s.paused && s.rows.some(function (r) { return r.k === 'dawn_watch' })) { dawnTick(u, e, s.n); var dx = e._x.pop(); tick.push(dx) } }); /* 晨曦守望：之後兩個回合開始各生效一次 */
      u.special.forEach(function (x) { if (x.k === 'regen') { var g = heal(u, u, u.b.mhp * x.v, null, true); if (g) tick.push('「' + (D.SK[x.id] ? D.SK[x.id].n : '再生') + '」恢復 ' + g) } });
      u.st.slice().forEach(function (s) {
        if (s.paused) return;
        s.rows.forEach(function (r) {
          if (r.k === 'dot' && r.amt && !(r.dt === 'p' && voidF(u))) { var red = r.dt === 'm' ? stat(u, 'mred') : stat(u, 'pred'), v = Math.max(1, Math.round(r.amt * (r.dt === 'm' && voidF(u) ? 3 : 1) * (1 - Math.min(red, 0.9)) * (1 - Math.min(resOf(u, r.el), 0.9)) * (1 + sv(u, 'dmg_taken_rate') + curseField(u))));
            NC = { el: r.el || '', dt: r.dt }; var real = hurt(u, v, s.src, true); tick.push('「' + s.n + '」' + real + ' 傷害'); if (s.n === '死氣') e.mias = u.i; if (s.rows.some(function (q) { return q.k === 'fate' })) e.thornT = [u.side, u.i]; /* 凶命扣血：畫面上荊棘環收緊 */ /* 死氣：畫面上死霧閃一下 */ addStat(e, s.src, 'dmg', real, s.n); addStat(e, u, 'taken', real, s.n);
            if (s.rows.some(function (q) { return q.k === 'drain' }) && !s.src.dead) { NC = { ls: 1 }; var g = heal(s.src, s.src, real, null, true); if (g) { addStat(e, s.src, 'heal', g, s.n); (e.drain = e.drain || []).push([s.src.side, s.src.i]) } } }
          if (r.k === 'deathcurse') { var dl = Math.max(1, Math.round(u.b.mhp * (r.v || 0.1))); NC = { el: '', dt: 'm' }; var rdl = hurt(u, dl, s.src, true); tick.push('「' + s.n + '」失去 ' + rdl + ' 生命'); addStat(e, s.src, 'dmg', rdl, s.n); addStat(e, u, 'taken', rdl, s.n) } /* 死之詛咒：每回合失去最大生命的 v */
          if (r.k === 'plague') { var pl = Math.max(1, Math.round(u.b.mhp * (r.v || 0.05))); NC = { el: 'nature', dt: 'm' }; var rpl = hurt(u, pl, s.src, true); tick.push('「' + s.n + '」失去 ' + rpl + ' 生命'); addStat(e, s.src, 'dmg', rpl, s.n); addStat(e, u, 'taken', rpl, s.n) } /* 疫病：每回合失去最大生命的 v */
          if (r.k === 'hot' && r.amt) { var hp9 = u.hp, h = heal(s.src, u, r.amt); if (!h && u.hp < hp9 && e._x) tick.push(e._x.pop().slice(u.name.length + 1)); if (h) { tick.push('「' + s.n + '」恢復 ' + h); addStat(e, s.src, 'heal', h, s.n) } }
        });
      });
      if (tick.length) { e.txt = u.name + ' ' + tick.join('、'); e.tick = 1; if (checkDeath(u, e) || u.undead) { flushRel(e); e.hp = hpSnap(); flushBoom(); return false }/* 持續傷害打倒骨兵 → 變成骨堆，這回合不再行動 */ e.hp = hpSnap(); e = line({ side: u.side, a: u.i, txt: '' }) }
      /* 高空（獅鷲鷹揚）：輪到自己時先從天上俯衝打施放時選好的目標（目標倒下就撲空），落地後這回合照常行動 */
      var air = u.st.filter(function (s) { return s.air })[0];
      if (air) {
        u.st = u.st.filter(function (s) { return s !== air }); var dv = u.dive || {}, dt0 = dv.t, dsk = D.SK[dv.sk]; delete u.dive;
        if (!dsk || !dt0 || dt0.dead || swallowed(dt0) || airborne(dt0)) { e.txt = u.name + ' 從高空俯衝而下，撲空了'; if (dsk) { e.sk = dsk.id; e.ty = 'damage' } e.dive = 1; e.hp = hpSnap() }
        else { e.sk = dsk.id; e.ty = dsk.ty; e.dive = 1; e.txt = u.name + ' 從高空「' + dsk.n + '」而下'; doSkill(u, dsk, [dt0], e); flushSt(e); afterSkill(u, dsk, [dt0], e, false); flushRel(e); if (!e.hp) e.hp = hpSnap(); if (u.dead || u.undead) return false }
        e = line({ side: u.side, a: u.i, txt: '' });
      }
      if (MS.stance_jutsu && u.tsOn && u.tsF && !u.dead && !banished(u) && !swallowed(u) && !ctrl(u, 'deathcurse') && !ctrl(u, 'stun') && !ctrl(u, 'sleep') && !ctrl(u, 'petrify') && RND() < MS.stance_jutsu.ch) { if (e.txt) e = line({ side: u.side, a: u.i, txt: '' }); tsJutsu(u, e); e = line({ side: u.side, a: u.i, txt: '' }) } /* 精通 猛‧迅‧幻：輪到自己行動時發動（被控制時不會發動） */
      /* 無法行動 */
      if (ctrl(u, 'deathcurse')) { e.txt = u.name + ' 在死之詛咒中倒地不起'; e.idle = 1; e.hp = hpSnap(); endAct(u, null); return false } /* 死之詛咒：倒地閉眼，不能行動 */
      if (ctrl(u, 'stun') || ctrl(u, 'sleep') || ctrl(u, 'petrify')) { e.txt = u.name + (has(u, 'nightmare') ? ' 陷在噩夢裡，' : ' ') + '無法行動'; e.idle = 1; e.hp = hpSnap(); endAct(u, null); nwrTurn(u); return false }
      /* 恐懼：每次輪到行動時有 value 機率（預設 50%）被嚇得不動 */
      var fr0 = 0; u.st.forEach(function (s) { if (!s.paused) s.rows.forEach(function (r) { if (r.k === 'fear') fr0 = Math.max(fr0, r.v || 0.5) }) });
      if (fr0 && RND() < fr0) { e.txt = u.name + ' 陷入恐懼，被嚇得無法行動'; e.idle = 1; e.hp = hpSnap(); endAct(u, null); nwrTurn(u); return false }
      u._e = e;
      return true;
    }
    /* 出手。forced = {sk: 技能 id, tg: [目標]} 時照指定的打（戰棋）；沒給就照技能循環自己選（自動戰鬥） */
    function finish(u, forced) {
      var e = u._e || line({ side: u.side, a: u.i, txt: '' }); delete u._e; nowAct = u; ACTN++; if (u.side === 'm') u._acn = (u._acn | 0) + 1;
      var mad = ctrl(u, 'mad') /* 瘋狂：只能普攻，敵我不分隨機打一個人 */, charmed = ctrl(u, 'charm') && !mad, confused = ctrl(u, 'confuse') || mad, sealed = ctrl(u, 'seal') || mad, sk = null, tg = []; if (mad) forced = null;
      if (forced) {
        sk = D.SK[sealed ? 'atk' : forced.sk] || D.SK.atk;
        if (SPM && u.side === 'p' && sk.id !== 'atk' && !canUse(u, sk)) { sk = D.SK.atk; forced = { sk: 'atk', tg: pickTargets(u, sk, charmed, confused) } }
        tg = (forced.tg || []).filter(function (x) { return x && (sk.t === 'ally_dead' ? x.dead && !x.summoned : sk.t === 'ally_any' ? !x.summoned : !x.dead) && !(x.side !== u.side && airborne(x)) }); /* 復生：手動點倒下的隊友 */
        if (!tg.length && sk.t !== 'self') sk = null; else if (sk.t === 'self') tg = [u];
      }
      /* 選技能：封禁只能普攻；沒有可用目標就換下一招。
         SP 制度：輪到的招冷卻中 → 跳下一招；SP 不夠 → 這次普攻、這招保留到下次 */
      if (!forced && u.side === 'm' && !sealed && !charmed && !confused && u.special) { var sv8 = sacPick(u), ss8 = sv8 && u.special.filter(function (x) { return x.k === 'sacrifice' })[0]; if (sv8 && D.SK[ss8.id]) { sk = D.SK[ss8.id]; tg = pickTargets(u, sk, false, false); u._sacT = sv8 } } /* 血祭眷屬 */
      if (!forced && !sk && u.side === 'm' && !sealed && !charmed && !confused) { var cs9 = u.st.filter(function (q) { return !q.paused && q.rows.some(function (r) { return r.k === 'chant' }) })[0], cr9 = cs9 && D.SK[((D.STS[cs9.n] || { rows: [] }).rows.filter(function (r) { return r.k === 'chant' })[0] || {}).base]; if (cr9) { var ct9 = pickTargets(u, cr9, false, false); if (ct9.length) { removeStatus(u, cs9); sk = cr9; tg = ct9 } else cr9 = null } } /* 終焉禱文：上一次行動詠唱完，這次放出來（狀態的 base = 要放的招） */
      /* 奧義（自動）：輪到時 SP 夠、冷卻好了就優先放，不管技能循環排到哪 */
      if (!forced && u.side === 'p' && u.ult && !sealed && D.SK[u.ult] && canUse(u, D.SK[u.ult]) && useOk(u, u.ult)) { var tU = pickTargets(u, D.SK[u.ult], charmed, confused); if (tU.length) { sk = D.SK[u.ult]; tg = tU } }
      /* 我方自動（SP 制度）：每次都從技能循環第 1 格往下找，第一個「冷卻好、SP 夠、條件符合、有目標」的招就放；都不行才普攻（2026-12） */
      var prio = !forced && SPM && u.side === 'p' && !sealed, chF = false;
      if (prio && !sk) for (var pi = 0; pi < u.cycle.length && !sk; pi++) {
        var pid = u.cycle[pi]; if (pid === 'atk' || !D.SK[pid] || cdOf(u, pid) > 0 || (u.sp | 0) < D.SK[pid].sp) continue; if (!condOk(u, pid, (u.cond || [])[pi])) continue; /* 自動戰鬥的使用條件：不符就往下找 */
        if (!useOk(u, pid)) { var alt8 = (D.EFF[pid] || []).filter(function (r) { return r.effect_kind === 'use_else' })[0]; if (alt8 && D.SK[alt8.effect] && useOk(u, alt8.effect) && cdOf(u, alt8.effect) <= 0 && (u.sp | 0) >= D.SK[alt8.effect].sp) pid = alt8.effect; else continue }
        var pk = D.SK[pid], pt = pickTargets(u, pk, charmed, confused);
        if (pt.length) { sk = pk; tg = pt } else if (charmed && pk.ty === 'damage') chF = true;
      }
      if (prio && !sk && chF && !pickTargets(u, D.SK.atk, charmed, confused).length) { e.txt = u.name + ' 被魅惑，找不到可以攻擊的同伴'; e.idle = 1; e.hp = hpSnap(); endAct(u, null); return }
      for (var tries = 0; !forced && !prio && !sk && tries < 4; tries++) {
        var id = u.cycle[u.cy % u.cycle.length]; if (id.indexOf('|') > 0) id = pickOne(id.split('|')).trim(); /* 「a|b」= 這格隨機放其中一招（教皇的偽神救贖／輝光枷鎖） */
        if (SPM && u.side === 'p' && id !== 'atk' && D.SK[id] && !sealed) {
          if (cdOf(u, id) > 0) { u.cy++; continue }
          if ((u.sp | 0) < D.SK[id].sp) { id = 'atk' } else u.cy++;
        } else u.cy++;
        if (sealed) id = 'atk';
        if (id !== 'atk' && !useOk(u, id)) { var alt9 = (D.EFF[id] || []).filter(function (r) { return r.effect_kind === 'use_else' })[0]; id = alt9 && D.SK[alt9.effect] && useOk(u, alt9.effect) ? alt9.effect : 'atk' } /* use_else：條件不符時改放另一招（提豐：魔日映照 ↔ 超新星殉爆） */
        /* 使用條件不符（例如冥想石化：生命低於 30% 才放）→ 普攻 */
        var k = D.SK[id] || D.SK.atk;
        var t0 = pickTargets(u, k, charmed, confused);
        if (k.t === 'ally_others' && !t0.length) continue;
        if (charmed && k.ty === 'damage' && !t0.length) { e.txt = u.name + ' 被魅惑，找不到可以攻擊的同伴'; e.idle = 1; e.hp = hpSnap(); endAct(u, null); return }
        if (t0.length) { sk = k; tg = t0; break }
      }
      if (!sk && SPM && u.side === 'p' && !forced) { var ta = pickTargets(u, D.SK.atk, charmed, confused); if (ta.length) { sk = D.SK.atk; tg = ta } } /* 四招都在冷卻：普攻 */
      if (!sk) { e.txt = u.name + (foes(u).some(airborne) ? ' 的目標飛到高空，攻擊落空' : ' 沒有可以行動的目標'); e.idle = 1; e.hp = hpSnap(); endAct(u, null); return }
      if (u.side === 'p' && sk.id !== 'atk' && sk.kind !== 'ultimate') { var fg9 = 0; u.st.forEach(function (q) { if (!q.paused) q.rows.forEach(function (r) { if (r.k === 'forget') fg9 = Math.max(fg9, r.v || 0.5) }) }); if (fg9 && RND() < fg9) { e.txt = u.name + '忘了怎麼施展' + sk.n; e.forg = u.i; e.fn = sk.n; e.idle = 1; e.hp = hpSnap(); endAct(u, null); nwrTurn(u); return } } /* 遺忘：奧義、普攻以外的技能有機率施展失敗（不扣 SP、不進冷卻） */
      if (u.side === 'm') { u._cdm = u._cdm || {}; u._cdm[sk.id] = u._acn }
      e.sk = sk.id; e.ty = sk.ty; e.txt = u.name + (mad ? ' 陷入瘋狂，胡亂' : ' ') + '使用「' + sk.n + '」'; if (u.side === 'm') { if (cr9) e.txt = u.name + ' 詠唱完成，放出「' + sk.n + '」'; else if ((D.EFF[sk.id] || []).some(function (r) { return r.effect_kind === 'status' && r.target === 'self' && D.STS[r.status_name] && D.STS[r.status_name].rows.some(function (q) { return q.k === 'chant' }) })) e.txt = u.name + ' 開始詠唱「' + sk.n + '」' } if (sk.kind === 'ultimate') { e.ult = 1; e.txt = u.name + ' 發動奧義「' + sk.n + '」'; u.ug = 0 } else if (u.side === 'p') ugAdd(u, 10) /* 奧義值：自己每次行動 +10 */
      if (SPM && u.side === 'p' && sk.id !== 'atk') { u.sp = Math.max(0, (u.sp | 0) - sk.sp); if (sk.cdN > 0) u.cd[sk.id] = sk.cdN + 1; if (sk.sp) e.txt += '（' + sk.sp + ' SP）';
        /* 職業精通：巧手回收（自己 SP +1）、餘韻（隨機一名同伴 SP +1），只算消耗 SP 的技能 */
        if (sk.sp > 0 && u.special.some(function (x) { return x.k === 'eq_exchange' })) { for (var q7 = 0; q7 < sk.sp; q7++) applyStatus(u, u, '等價交換', 4, 1, null); e.eqx = [u.i, sk.sp | 0]; e._spm = (e._spm || []).concat('「轉化：等價交換」獲得 ' + sk.sp + ' 層') } /* 等價交換：每花 1 SP 疊一層魔攻 +5% */
        if (u.mst && u.mst.decree_echo && /^律令/.test(sk.n) && RND() < u.mst.decree_echo.ch) { var s8 = u.sp | 0; u.sp = Math.min(SPMAX, s8 + (sk.sp | 0)); delete u.cd[sk.id]; if (u.sp > s8) numAdd(u, u.sp - s8, 'sp'); e.decho = 1; e._spm = (e._spm || []).concat('「' + u.mst.decree_echo.n + '」退還 ' + (sk.sp | 0) + ' SP、不進入冷卻') } /* 律令迴響 */
        if (u.mst && u.mst.fate_eternal && sk.id === 'skill643' && RND() < u.mst.fate_eternal.ch) { delete u.cd[sk.id]; e.fetn = 1; e._spm = (e._spm || []).concat('「' + u.mst.fate_eternal.n + '」：天命祭儀冷卻歸零') } /* 綴命永續 */
        if (sk.sp && u.mst) {
          if (u.mst.sp_on_skill && RND() < u.mst.sp_on_skill.ch) { var q0 = u.sp | 0; u.sp = Math.min(SPMAX, q0 + 1); if (u.sp > q0) { numAdd(u, 1, 'sp'); e._spm = (e._spm || []).concat('「' + u.mst.sp_on_skill.n + '」' + u.name + ' SP +1') } }
          if (u.mst.sp_ally_on_skill && RND() < u.mst.sp_ally_on_skill.ch) { var oa = P.filter(function (q) { return !q.dead && !banished(q) }); if (oa.length) { var ob = pickOne(oa); if ((ob.sp | 0) < SPMAX) { ob.sp = (ob.sp | 0) + 1; numAdd(ob, 1, 'sp') } if (u.mst.sp_ally_on_skill.st) u._yyT = ob; /* 餘韻：含自己；招式結束後再給「餘音」 */ e._spm = (e._spm || []).concat('「' + u.mst.sp_ally_on_skill.n + '」' + ob.name + ' SP +1') } }
        } }
      arcPre(u, sk, e); mysBurstPre(u, sk, e); u._didHeal = 0; var hbT = huntBurstPre(u, sk, tg); gloryAllies(u, sk, e); sk = giantForgePre(u, sk, e); if (u.side === 'p') { vjClean(u, sk, e); sk = vjFormSk(u, sk, e); sk = tsSk(u, sk, e) } if (sk.id === 'atk' && u.side === 'p' && (u.weapon === '杖' || u.weapon === '書') && D.ATKM) sk = D.ATKM; /* 杖、書的普通攻擊：0.6 倍魔法傷害 */ doSkill(u, sk, tg, e); if (u.side === 'p') vjGain(u, sk, e); genesisPost(u, sk, e); arcPost(u, sk, e); legionPost(u, sk, e); mysPost(u, sk, e); siphonPost(u, sk, e); nwrPost(u, sk, e); forgePost(u, sk, e); ivPost(u, sk, e); randStPost(u, sk, tg, e); runeCarve(u, sk, tg, e);
      if (u._didHeal) holyAdd(u, e); u._didHeal = 0; /* 聖光蓄能：用一招治療技能疊 1 層 */
      if (u.side === 'p' && !u.dead) {
        if (sk.ty === 'damage' && u.special) { var phC = 0, phN = []; u.special.forEach(function (x) { if (x.k === 'preheat_atk') { phC += x.v; phN.push(D.SK[x.id] ? D.SK[x.id].n : '錘專精') } }); if (phC > 0 && RND() < phC && applyStatus(u, u, '預熱', 3, 1, null)) e.txt += '，「' + phN.join('、') + '」預熱 +1' } /* 錘專精、錘宗師：攻擊時各 30% 預熱，兩個都裝時機率相加（擲一次，最多 +1 層） */
        if (u.mst && u.mst.light_stack && sk.ty !== 'damage' && sk.id !== 'atk' && applyStatus(u, u, u.mst.light_stack.st || '光明', u.mst.light_stack.turns || 3, 1, null)) e.txt += '，「' + u.mst.light_stack.n + '」光明 +1'; /* 祭司長精通：非傷害技能後疊光明 */
      }
      if (u._yyT) { var yT = u._yyT; delete u._yyT; if (!yT.dead && applyStatus(u, yT, u.mst.sp_ally_on_skill.st, 99, 1, null)) { if (yT === u && sk.ty === 'damage') { var yS = u.st.filter(function (q) { return q.n === u.mst.sp_ally_on_skill.st }); yS[yS.length - 1].yyNew = true } e.txt += '，' + yT.name + ' 得到「' + u.mst.sp_ally_on_skill.st + '」' } } /* 餘音：下一次攻擊才生效（這一招不算） */
      if (SPM && u.side === 'p' && sk.id !== 'atk' && !/^enemy/.test(sk.t || '') && sk.ty !== 'damage' && !u.dead) u.special.forEach(function (x) { if (x.k === 'sp_support' && RND() < x.v) { var s9 = u.sp | 0; u.sp = Math.min(SPMAX, s9 + 1); if (u.sp > s9) { numAdd(u, 1, 'sp'); e._spm = (e._spm || []).concat('「' + (D.SK[x.id] ? D.SK[x.id].n : '神恩迴向') + '」' + u.name + ' SP +1') } } }); /* 神恩迴向 */
      if (e._x) { e.txt += '（' + e._x.join('，') + '）'; delete e._x }
      flushSt(e);
      afterSkill(u, sk, tg, e, false);
      flushRel(e);
      if (!e.hp) e.hp = hpSnap();
      wclFlush(); scarFlush();
      if (hbT && !u.dead) hburstLine(u, hbT, sk); /* 審判之槍：打中有討伐的目標 → 引爆戰旗 */
      /* 光速連攜（幻獸）：這次攻擊後再重複一次同樣的動作（不耗 SP） */
      if (sk.ty === 'damage' && !u.dead && foes(u).length) { var rpS = u.st.filter(function (q) { return !q.paused && q.rows.some(function (r) { return r.k === 'repeat_next' }) })[0];
        if (rpS) { removeStatus(u, rpS); var t2 = tg.filter(function (x) { return !x.dead && !(x.side !== u.side && airborne(x)) }); if (!t2.length) t2 = pickTargets(u, sk, false, false);
          if (t2.length) { var e2 = line({ side: u.side, a: u.i, sk: sk.id, ty: sk.ty, txt: u.name + ' 的「' + rpS.n + '」重複「' + sk.n + '」' }); doSkill(u, sk, t2, e2); flushSt(e2); afterSkill(u, sk, t2, e2, true); flushRel(e2); if (!e2.hp) e2.hp = hpSnap() } } }
      if (u.side === 'm') u._killM = (D.EFF[sk.id] || []).some(function (r) { return r.effect_kind === 'bonus' && r.effect === 'kill_again' }) && tg.some(function (t) { return t.side !== u.side && t.dead }) ? 1 : 0;
      endAct(u, sk);
      fieldPulse(u);
      flushBoom();
      beastTurn(u);
      prismRay(u);
      arcBurstCheck(u);
      chordCheck(u);
      riftFlush();
      curseFlush();
      fateFlush(); /* 凶命獻祭 */
      nwrTurn(u); /* 冥界使骸：召喚者行動結束後出手 */
      if (u.side === 'm' && !u.dead && u._killM) { u._killM = 0; if ((u._kn | 0) < 2 && foes(u).length) { u._kn = (u._kn | 0) + 1; u._again = true; var kz = line({ side: 'm', a: u.i, idle: 1, knx: u.i, txt: u.name + ' 殺紅了眼，立刻再行動一次！' }); kz.hp = hpSnap() } } /* 虐戮之眼：打倒人就再動一次（每回合最多兩次） */
      if (u.side === 'm' && !u.dead && u.frenzy && !u._again && !u._fz2 && foes(u).length) { u._fz2 = 1; u._again = true } /* 殺戮狂宴：每回合行動兩次 */
      /* 翠嵐順風：這次行動結束後立刻再行動一次（插在行動順序裡自己的下一位） */
      if (u._again) { u._again = false; var j9 = curOrder ? curOrder.lastIndexOf(u) : -1; if (j9 >= 0 && !u.dead) { curOrder.splice(j9 + 1, 0, u); u._xtra = true } }
    }
    /* 幻獸：主人行動結束後 25% 機率，從裝備的兩招隨機放一招。
       幻獸沒有生命、不能被選為目標；打敵人的招用幻獸自己的數值（主人當下的物攻、魔攻較高者 × 50%，傷害類型跟著較高的那個），
       作用在主人身上的招（守護）用主人的數值。敵人的反擊、反彈不會打到幻獸；幻獸打倒敵人的擊殺 SP 算主人的 */
    function bproxy(u, full) {
      var key = full ? '_bpF' : '_bpD', x = u[key];
      if (!x) { x = u[key] = { side: 'p', i: u.i, name: u.bst.name, boss: false, st: [], runes: [], special: [], aura: [], mst: null, used: {}, flags: {}, dead: false, hp: 1, dragon: 0, owner: u };
        Object.defineProperty(x, 'sp', { get: function () { return u.sp }, set: function (v) { u.sp = v } }); Object.defineProperty(x, 'i', { get: function () { return u.i } }); Object.defineProperty(x, 'dead', { get: function () { return u.dead }, set: function () {} }) }
      var hi = Math.max(stat(u, 'patk'), stat(u, 'matk')) * (full ? 1 : 0.5);
      x.b = { mhp: u.b.mhp, patk: hi, matk: hi, pdmg: stat(u, 'pdmg'), mdmg: stat(u, 'mdmg'), eva: 0, crit: stat(u, 'crit'), cdmg: stat(u, 'cdmg'), pred: 0, mred: 0, res: {}, heal: u.b.heal || 0, speed: stat(u, 'speed'), hit: 0 };
      return x;
    }
    function beastTurn(u) {
      if (!u.bst || u.side !== 'p' || u.dead || u.undead || banished(u) || !foes(u).length || RND() >= (opt.beastCh != null ? opt.beastCh : BCH)) return;
      var b = u.bst, xtOk = function (i) { return !(u._xr === rounds && (D.EFF[bsid(b, i)] || []).some(function (r) { return r.effect_kind === 'extra_turn' })) } /* 這回合已經再行動過：不再放翠嵐順風 */, SKs = b.sk.filter(xtOk); if (!SKs.length) return;
      var L = SKs.filter(function (i) { var k0 = D.SK[bsid(b, i)]; return k0 && !(k0.t === 'self' && u.st.some(function (q) { return q.n === k0.n && !q.paused })) }) /* 守護還在身上就放另一招 */, idx = pickOne(L.length ? L : SKs), sk = D.SK[bsid(b, idx)]; if (!sk) return;
      var self = sk.t === 'self', px = bproxy(u, self), hiM = stat(u, 'matk') > stat(u, 'patk');
      if (sk.parts && sk.parts.length) { var k2 = {}; Object.keys(sk).forEach(function (q) { k2[q] = sk[q] }); k2.parts = sk.parts.map(function (q) { return { d: hiM ? 'm' : 'p', e: q.e, r: q.r } }); sk = k2 }
      px.hiM = hiM;
      var tg = self ? [u] : pickTargets(px, sk, false, false);
      if (!tg.length && sk.t === 'ally_dead') { /* 森靈輝光：沒有人陣亡時，改為生命比例最低的隊友回復 */
        var lw = friends(u).filter(function (q) { return !banished(q) }); if (!lw.length) return; lw = lw.reduce(function (a, q) { return q.hp / q.b.mhp < a.hp / a.b.mhp ? q : a });
        var eh = line({ side: 'p', a: u.i, bst: bvis(b, idx), ty: 'buff', txt: b.name + '（幻獸）使用「' + sk.n + '」' }); nowAct = null;
        var gh = heal(u, lw, lw.b.mhp * (num(sk.raw && sk.raw.part1_ratio) || 0.1), null, true); eh.txt += '，' + lw.name + (gh ? ' 恢復 ' + gh : ' 生命已滿'); addStat(eh, u, 'heal', gh, sk.n); eh.tg = []; eh.hl = [lw.i]; eh.hp = hpSnap(); return;
      }
      if (!tg.length) return;
      var e = line({ side: 'p', a: u.i, bst: bvis(b, idx), ty: sk.ty, txt: b.name + '（幻獸）使用「' + sk.n + '」' }); nowAct = null;
      doSkill(px, sk, tg, e); delete e._rq; delete e._th; delete e._rn; delete e._bc; delete e._pz; /* 反擊、反彈、符文都不算幻獸的 */
      if (self) { e.tg = []; e.hl = [u.i] }
      flushSt(e); flushRel(e); e.hp = hpSnap(); flushBoom();
    }
    /* 行動結束觸發的力場（雷暴龍的雷電力場）：機率對全體敵人造成「各自最大生命 × value」的屬性傷害，吃減傷與抗性；獨立一行，畫面用 rfx = zap 電一下 */
    function fieldPulse(u) {
      if (u.dead || !u.special) return;
      u.special.forEach(function (x) {
        if (x.k !== 'field_dmg' || x.tr !== 'act_end' || u.dead || RND() >= x.ch) return;
        var tgs = foes(u).filter(function (q) { return !banished(q) }); if (!tgs.length) return;
        var nm = D.SK[x.id] ? D.SK[x.id].n : '力場', r = line({ side: u.side, a: u.i, txt: '' }), out = [];
        tgs.forEach(function (q) { var red = x.dt === 'm' ? stat(q, 'mred') : stat(q, 'pred'), amt = Math.max(1, Math.round(q.b.mhp * x.v * (1 - Math.min(red, 0.9)) * (1 - Math.min(resOf(q, x.el), 0.9))));
          var d = hurt(q, amt, u); addStat(r, u, 'dmg', d, nm); addStat(r, q, 'taken', d, u.name + ' ' + nm); out.push(q.name + ' ' + d); checkDeath(q, r) });
        r.txt = u.name + ' 的「' + nm + '」：' + out.join('、') + ' ' + (ELN[x.el] || '') + '傷害'; fxOn(r, 'zap', u, tgs); flushRel(r); r.hp = hpSnap();
      });
    }
    /* 技能結算後才判定的符文：墓之土、啟示之書、鷹之勇氣、命運之輪（追加的那次不再觸發後兩者） */
    /* 烈焰殉爆：倒下的怪炸出一圈火焰，對敵方全體造成（自己的）魔攻 ×v 的屬性傷害；可以打倒人，我方全滅就算輸 */
    var booms = [], soulQ = [], reQ = []; /* reQ：提豐吞魂火重燃，招式結束後獨立兩行（先攫取魂火的特效，再回血） */
    /* ===== 奧法領主 ===== */
    var ARC7 = ['fire', 'frost', 'lightning', 'wind', 'nature', 'light', 'dark'];
    /* 護盾扣除順序：別人給、有時限的先扣；自己累積、會長期保留的最後扣（黃金分身在更前面另外處理） */
    var SHO = { '秘術護罩': 2, '羽翼庇護': 2, '血羽庇護': 2, '聖護光刃': 2, '冰牆': 3, '蒼穹羽盾': 3, '古木壁壘': 3, '生命守護': 4, '振奮護盾': 5, '神聖護盾': 6, '秘法壁壘': 7 };
    function shOrd(q) { return SHO[q.n] || 2.5 }
    function arcBarrierGain(src, amt) { var ab = src.special.filter(function (x) { return x.k === 'arc_barrier' })[0]; if (!ab || src.dead) return; var cap = src.b.mhp * 0.3, add = amt * (ab.v || 0.2), s0 = src.st.filter(function (q) { return q.n === '秘法壁壘' })[0];
      if (!s0) { if (!applyStatus(src, src, '秘法壁壘', 999, 1, null)) return; s0 = src.st.filter(function (q) { return q.n === '秘法壁壘' })[0]; if (!s0) return; s0.shield = 0; s0.fresh = false }
      s0.turns = 999; s0.shield = Math.min(cap, (s0.shield || 0) + add); src._abG = 1 }
    function arcPre(u, sk, e) { var r = (D.EFF[sk.id] || []).filter(function (x) { return x.effect_kind === 'bonus' && x.effect === 'arc_pre' })[0]; if (!r) return; u.arc = Math.min(5, (u.arc | 0) + (num(r.value) || 3)); e.arcG = [u.i, u.arc]; e.txt += '，獲得奧術充能（' + u.arc + ' 層）' }
    function arcPost(u, sk, e) { var effs = D.EFF[sk.id] || [], g = effs.filter(function (x) { return x.effect_kind === 'bonus' && x.effect === 'arc_gain' })[0], us = effs.filter(function (x) { return x.effect_kind === 'bonus' && x.effect === 'arc_use' })[0];
      if (us && u.arc > 0) { var had = u.arc; if (u.mst && u.mst.arc_rewind && RND() < u.mst.arc_rewind.ch) { u.arc = Math.min(2, had); delete u.cd[sk.id]; e.arcR = [u.i, u.arc]; e._spm = (e._spm || []).concat('「' + u.mst.arc_rewind.n + '」保留 ' + u.arc + ' 層充能、冷卻歸零') } else u.arc = 0; e.arcU = [u.i, had]; e.txt += '，消耗 ' + had + ' 層奧術充能' }
      if (g && !u.dead) { var a0 = u.arc | 0; u.arc = Math.min(5, a0 + (num(g.value) || 1)); if (u.arc > a0) { e.arcG = [u.i, u.arc]; e.txt += '，奧術充能 ' + u.arc + ' 層' } }
      if (u.special && u.special.some(function (x) { return x.k === 'arc_burst' }) && sk.ty === 'damage') u._abN = (u._abN | 0) + 1 }
    /* 奧術爆裂：湊滿 4 次攻擊 → 行動結束後隱身突入敵陣引爆（全體 物理 130%＋魔法 130%，各跳一個數字） */
    var ABSK = { id: 'arc_burst', n: '奧術爆裂', t: 'enemy_all', p: '', ty: 'damage', kind: 'summon', parts: [{ d: 'p', e: '', r: 1.3 }, { d: 'm', e: '', r: 1.3 }], hits: 1, sp: 0, cdN: 0 };
    if (!D.SK.arc_burst) { D.SK.arc_burst = ABSK; D.EFF.arc_burst = [{ effect_kind: 'bonus', effect: 'split_parts', value: '' }] }
    function arcBurstCheck(u) { if (!u || u.side !== 'p' || u.dead || u.undead || (u._abN | 0) < 4) return; var ab = u.special.filter(function (x) { return x.k === 'arc_burst' })[0]; if (!ab) return; var tg = foes(u).filter(function (x) { return !x.dead && !banished(x) }); if (!tg.length) return; u._abN -= 4;
      var rr = ab.v || 1.3; D.SK.arc_burst.parts = [{ d: 'p', e: '', r: rr }, { d: 'm', e: '', r: rr }];
      var e = line({ side: 'p', a: u.i, abst: 1, sk: 'arc_burst', ty: 'damage', txt: u.name + ' 的「奧術爆裂」' }); var na = nowAct; nowAct = null;
      doSkill(u, D.SK.arc_burst, tg, e); delete e._rq; delete e._th; delete e._rn; delete e._bc; delete e._pz; flushSt(e); flushRel(e); e.hp = hpSnap(); nowAct = na; flushBoom() }
    /* ===== 命運頌唱者：三度音程與和弦 =====
       技能（bonus interval：M 大三度、m 小三度、rand 隨機）在自己身上放一個音程（不限回合、不能驅散）；
       已經有一個音程時，行動結束後兩個音程組成和弦觸發（兩個都還在身上時結算，讓調性共鳴兩邊都算），然後一起清掉。
       大→小 大三和弦：全隊回復（物攻×0.3＋魔攻×0.3，吃治療加成、可暴擊）＋夏之調 3 回合；小→大 小三和弦：敵方全體秋之調 3 回合；
       小→小 減三和弦：敵方全體冬之調 3 回合；大→大 增三和弦：敵方全體 物理 0.8＋魔法 0.8 */
    function pmAtk(u) { return u && u.pmMag ? 2 * stat(u, 'matk') : stat(u, 'patk') + stat(u, 'matk') }
    var CHORDK = { Mm: 'maj', mM: 'min', mm: 'dim', MM: 'aug' }, CHORDN = { maj: '大三和弦', min: '小三和弦', dim: '減三和弦', aug: '增三和弦' };
    if (!D.SK.chord_aug) { D.SK.chord_aug = { id: 'chord_aug', n: '增三和弦', t: 'enemy_all', p: '', ty: 'damage', kind: 'summon', parts: [{ d: 'p', e: '', r: 0.8 }, { d: 'm', e: '', r: 0.8 }], hits: 1, sp: 0, cdN: 0 }; D.EFF.chord_aug = [{ effect_kind: 'bonus', effect: 'split_parts', value: '' }]; D.SK.chord_aug_v = Object.assign({}, D.SK.chord_aug, { id: 'chord_aug_v', parts: [{ d: 'p', e: '', r: 1.1 }, { d: 'm', e: '', r: 1.1 }] }); D.EFF.chord_aug_v = D.EFF.chord_aug; D.SK.chord_aug_m = Object.assign({}, D.SK.chord_aug, { id: 'chord_aug_m', parts: [{ d: 'm', e: '', r: 1.6 }] }); D.SK.chord_aug_mv = Object.assign({}, D.SK.chord_aug, { id: 'chord_aug_mv', parts: [{ d: 'm', e: '', r: 2.2 }] }); D.EFF.chord_aug_m = D.EFF.chord_aug_mv = [] } /* 處女協奏曲：增三和弦 1.1＋1.1；只有魔攻的（萊依娜）改成魔法 1.6／2.2 */ /* 處女協奏曲：增三和弦 1.1＋1.1 */
    function ivPost(u, sk, e) { if (!u || u.side !== 'p' || u.dead) return; var r = (D.EFF[sk.id] || []).filter(function (x) { return x.effect_kind === 'bonus' && x.effect === 'interval' })[0]; if (!r) return;
      var iv = r.value === 'M' ? 'M' : r.value === 'm' ? 'm' : (RND() < 0.5 ? 'M' : 'm'); u._ivQ = iv; if (e) { e.ivAdd = [u.i, iv]; e.txt += '，產生「' + (iv === 'M' ? '大三度' : '小三度') + '」' } }
    /* 白金牧歌：每個目標機率附加清單裡隨機一種狀態（bonus rand_status：value＝狀態1|狀態2，base＝機率，element 欄＝回合） */
    function randStPost(u, sk, tg, e) { var r = (D.EFF[sk.id] || []).filter(function (x) { return x.effect_kind === 'bonus' && x.effect === 'rand_status' })[0]; if (!r || !tg) return; var L = String(r.value || '').split('|').filter(Boolean), ch = num(r.base) || 0.4, tn = parseInt(r.element, 10) || 2; if (!L.length) return;
      var got = {}; tg.forEach(function (t) { if (t.dead || t.side === u.side || t.hp <= 0) return; var nm = pickOne(L); if (applyStatus(u, t, nm, tn, ch, null, sk.n)) (got[nm] = got[nm] || []).push(t.name) }); if (e) Object.keys(got).forEach(function (nm) { e.txt += '，' + got[nm].join('、') + ' 陷入「' + nm + '」' }) }
    /* 海潮弓弦（命運頌唱者 Lv25，裝弓才有）：主動技能（一般技能、奧義）打中的每個敵人疊 1 層「巨蟹幻泡」（每層全抗 −10%、5 回合，疊新的一層全部刷新）；
       一次出手每個目標最多一層；普攻、反應技、和弦追擊不算。疊滿 4 層 → 泡泡全破，陷入「幻夢睡眠」3 回合（被打就醒，醒來可以再疊）；首領機率減半、只睡 1 回合，沒睡著泡泡一樣清空 */
    function cancerPost(u, sk, hit, e) { if (!u || u.side !== 'p' || u.dead || !hit || !hit.length || !sk || (sk.kind !== 'combat' && sk.kind !== 'ultimate') || sk.id === 'atk') return; var cb = (u.special || []).filter(function (x) { return x.k === 'cancer_bub' })[0]; if (!cb) return;
      var stn = cb.st || '巨蟹幻泡', cap = (cb.v | 0) || 4, tn = parseInt(cb.turns, 10) || 5, def = D.STS[stn]; if (!def) return; var bv = (def.rows.filter(function (r) { return r.k === 'bubble' })[0] || { v: -0.1 }).v, seen = [], add = [], slp = [], rs = [], bb = [], pp = [];
      hit.forEach(function (t) { if (seen.indexOf(t) >= 0 || t.dead || t.hp <= 0 || t.side === u.side) return; seen.push(t); var s = t.st.filter(function (q) { return q.n === stn && !q.paused })[0];
        if (s) { s.bub = (s.bub || 1) + 1; s.turns = tn } else { if (!applyStatus(u, t, stn, tn, 1, null)) return; s = t.st.filter(function (q) { return q.n === stn })[0]; if (!s) return; s.bub = 1; s.bubV = bv }
        if (s.bub >= cap) { removeStatus(t, s); pp.push(t.i); if (applyStatus(u, t, '幻夢睡眠', t.boss ? 1 : 3, 1, null, sk.n)) { slp.push(t.name); t.st.forEach(function (q) { if (q.n === '幻夢睡眠') q.nwA = ACTN }) } else rs.push(t.name) } else { add.push(t.name + ' ' + s.bub + ' 層'); bb.push(t.i) } });
      if (add.length) (e._x = e._x || []).push('「' + stn + '」' + add.join('、'));
      if (pp.length) { e.cpop = [u.i, pp]; if (slp.length) (e._x = e._x || []).push('幻泡破裂，' + slp.join('、') + ' 陷入「幻夢睡眠」'); if (rs.length) (e._x = e._x || []).push('幻泡破裂，' + rs.join('、') + ' 沒有睡著') } }
    /* 祕奧使徒：秘識（每層暴傷 +50%，最多 10 層，不限回合，傷害暴擊時全部用掉） */
    function mysAdd(u, n, e) { if (!u || u.dead) return; var s = u.st.filter(function (q) { return q.n === '秘識' })[0];
      if (s) s.stk = Math.min(10, (s.stk || 1) + n); else if (applyStatus(u, u, '秘識', 999, 1, null)) { s = u.st.filter(function (q) { return q.n === '秘識' })[0]; if (s) s.stk = Math.min(10, n) }
      if (s && e) (e._x = e._x || []).push('秘識 ' + s.stk + ' 層') }
    function mysPost(u, sk, e) { (D.EFF[sk.id] || []).forEach(function (r) { if (r.effect_kind === 'bonus' && r.effect === 'mys_gain') mysAdd(u, num(r.value) || 1, e) }) }
    /* 裂痕刻響：隊友（不是自己）打中有秘法裂痕的敵人，15% 讓祕奧使徒得到 1 層秘識；每次行動每位祕奧使徒最多一次，行動結束時一起顯示 */
    var RECHO = [];
    function riftEcho(a, d) { if (!d.st.some(function (q) { return !q.paused && q.rows.some(function (r) { return r.k === 'rift_taken' }) })) return;
      P.forEach(function (o) { if (o === a || o.dead || o._reA === ACTN) return; var sp = o.special && o.special.filter(function (x) { return x.k === 'rift_echo' })[0]; if (!sp) return; if (RND() >= (sp.v || 0.15)) return; o._reA = ACTN; RECHO.push(o) }) }
    function riftFlush() { if (!RECHO.length) return; var L = RECHO; RECHO = []; L.forEach(function (o) { if (o.dead) return; var e = line({ side: 'p', a: o.i, txt: o.name + ' 的「裂痕刻響」', rech: 1 }); mysAdd(o, 1, e); if (e._x) { e.txt += '：' + e._x.join('，'); delete e._x } e.hp = hpSnap() }) }
    /* 秘能星移：被補的那個人（生命比例最低、含自己）SP +1，冷卻最長的技能冷卻 −1（補到自己時不算這招本身） */
    function siphonPost(u, sk, e) { if (!(D.EFF[sk.id] || []).some(function (r) { return r.effect_kind === 'bonus' && r.effect === 'siphon' })) return; var t = u._hlT; u._hlT = null; if (!t || t.dead) return; e.siph = [u.i, t.i];
      if (SPM) { var s0 = t.sp | 0; t.sp = Math.min(SPMAX, s0 + 1); if (t.sp > s0) { numAdd(t, 1, 'sp'); e.txt += '，' + t.name + ' SP +1' } }
      if (t.cd) { var best = 0, L = []; Object.keys(t.cd).forEach(function (k) { if ((t === u && k === sk.id) || !(t.cd[k] > 0)) return; if (t.cd[k] > best) { best = t.cd[k]; L = [k] } else if (t.cd[k] === best) L.push(k) }); if (L.length) { var pk = L[Math.floor(RND() * L.length)]; t.cd[pk]--; if (t.cd[pk] <= 0) delete t.cd[pk]; e.txt += '，「' + (D.SK[pk] ? D.SK[pk].n : pk) + '」冷卻 −1' } } }
    /* 秘識解放：施放前記下秘識層數，這招倍率每層 +v（之後必定暴擊、照原規則用掉秘識拿暴傷） */
    function mysBurstPre(u, sk, e) { var r = (D.EFF[sk.id] || []).filter(function (q) { return q.effect_kind === 'bonus' && q.effect === 'mys_burst' })[0]; if (!r) { u._mysB = null; return } var s = u.st.filter(function (q) { return q.n === '秘識' && !q.paused })[0], n = s ? s.stk || 1 : 0, base = (sk.parts || []).reduce(function (t, p) { return t + (p.r || 0) }, 0) || 1; u._mysB = { id: sk.id, n: n, m: (base + n * (num(r.value) || 0.3)) / base }; e.mysB = [u.i, n]; if (n) (e._x = e._x || []).push('解放秘識 ' + n + ' 層') }
    /* 妖術君王 Lv5 怨咒崩流：自己施加負面狀態後，那隻敵人身上（含這次）有 4 個以上負面就觸發（每 3 回合一次）：
       把主目標的負面狀態（控場類除外）複製到其他所有敵人，再對敵方全體造成黑暗魔法 1.0；主目標每有 1 個負面，這次暴擊率 +10%、暴傷 +50% */
    var OMADD = 0, CBQ = [], CBSKIP = { stun: 1, sleep: 1, confuse: 1, seal: 1, petrify: 1, charm: 1, banish: 1, fear: 1, airborne: 1, guard_break: 1 }; /* 破防也不複製 */
    function debuffsOf(t) { return t.st.filter(function (q) { return !q.paused && D.STS[q.n] && D.STS[q.n].pol === 'debuff' }) }
    /* ===== 冥界使骸（妖術君王 Lv7）=====
       召喚後掛在召喚者身上的狀態「冥界使骸」記鬼火數（s.nwr）：召喚 4 顆、每回合結束 −1、有敵人死亡 +1（最多 6），歸零消散；召喚者倒下就消散。
       召喚者每次輪到行動結束後（被控場、待機也算）投出一顆怨魂：隨機敵人，使骸魔攻（= 召喚者當下魔攻）×1 黑暗魔法傷害，固定暴擊率 40%、暴傷 500%，疊 1 層死兆。
       使骸疊的死兆不觸發怨咒崩流。 */
    var NWMAX = 6, NWSK = { id: 'nether_shot', n: '冥界使骸', t: 'enemy_single', p: '', ty: 'damage', kind: 'summon', parts: [{ d: 'm', e: 'dark', r: 1 }], hits: 1, sp: 0, cdN: 0 }; if (!D.EFF.nether_shot) D.EFF.nether_shot = [];
    function nwrOf(u) { return u && !u.dead ? u.st.filter(function (q) { return q.nwr != null && !q.paused })[0] || null : null }
    function nwrProxy(u) { var x = u._nwP; if (!x) { x = u._nwP = { side: 'p', name: '冥界使骸', boss: false, st: [], runes: [], special: [], aura: [], mst: null, used: {}, flags: {}, hp: 1, dragon: 0, owner: u, noAura: 1, fixCr: 0.4, fixCd: 4 };
        Object.defineProperty(x, 'sp', { get: function () { return u.sp }, set: function (v) { u.sp = v } }); Object.defineProperty(x, 'i', { get: function () { return u.i } }); Object.defineProperty(x, 'dead', { get: function () { return u.dead }, set: function () {} }) }
      var ns = nwrOf(u), wk = ns && ns.nwW; x.name = (ns && ns.nwN) || '冥界使骸'; x.fixCr = wk ? null : 0.4; x.fixCd = wk ? null : 4; /* 凱厄斯的亡靈使骸（弱化版）：魔攻 ×wk、暴擊用召喚者自己的；60 級「亡魂覺醒」後跟玩家版一樣 */
      x.b = { mhp: u.b.mhp, patk: 0, matk: stat(u, 'matk') * (wk || 1), pdmg: 0, mdmg: stat(u, 'mdmg'), eva: 0, crit: wk ? stat(u, 'crit') : 0.4, cdmg: wk ? stat(u, 'cdmg') : 4, pred: 0, mred: 0, res: {}, heal: 0, speed: 0, hit: stat(u, 'hit') }; return x }
    function nwrPost(u, sk, e) { var r = (D.EFF[sk.id] || []).filter(function (q) { return q.effect_kind === 'bonus' && q.effect === 'nether_summon' })[0]; if (!r || u.dead) return; var n0 = num(r.value) || 4, s = nwrOf(u), wr = (D.EFF[sk.id] || []).filter(function (q) { return q.effect_kind === 'bonus' && q.effect === 'nether_weak' })[0], wv = wr && !(u.mst && u.mst.nether_full) ? num(wr.value) || 0.6 : 0, nn = sk.n || '冥界使骸';
      if (s) { s.nwr = Math.max(s.nwr, n0); s.nwW = wv; e.txt += '，' + nn + '的鬼火補充到 ' + s.nwr + ' 顆' } else { u.st.push({ n: '冥界使骸', src: u, turns: 999, rows: [{ k: 'no_dispel', v: 1 }], pol: 'buff', nwr: n0, nwW: wv, nwN: nn }); e.txt += '，召喚出' + nn + '（鬼火 ' + n0 + ' 顆）' } e.nwrS = [u.i, nwrOf(u).nwr] }
    function nwrTurn(u) { var s = nwrOf(u); if (!s || u.side !== 'p') return; var L = M.filter(function (o) { return !o.dead && o.hp > 0 && !banished(o) && !swallowed(o) && !airborne(o) }); if (!L.length) return;
      var t = pickOne(L), px = nwrProxy(u), e = line({ side: 'p', a: u.i, sk: 'nether_shot', ty: 'damage', nwr: 1, tg: [t.i], txt: px.name + '投出怨魂' }), na = nowAct; nowAct = null;
      doSkill(px, NWSK, [t], e); delete e._rq; delete e._th; delete e._rn; delete e._bc; delete e._pz; /* 反擊、反彈、符文都不算使骸的 */
      if (!t.dead && t.hp > 0) applyStatus(px, t, '死兆', 999, 1, e, '冥界使骸', true);
      nowAct = na; flushSt(e); flushRel(e); e.hp = hpSnap(); flushBoom() }
    function nwrRound() { P.forEach(function (u) { var s = nwrOf(u); if (!s) return; s.nwr--; if (s.nwr <= 0) { removeStatus(u, s); var z = line({ side: 'p', a: u.i, idle: 1, nwrEnd: u.i, txt: u.name + ' 的冥界使骸鬼火燃盡，消散了' }); z.hp = hpSnap() } }) }
    function nwrKill() { P.forEach(function (u) { var s = nwrOf(u); if (s && s.nwr < NWMAX) s.nwr++ }) }
    function curseCheck(u, t) { if (u._cbBusy || !u.special) return; var sp = u.special.filter(function (x) { return x.k === 'curse_burst' })[0]; if (!sp) return; if (u._cbR != null && rounds - u._cbR < (u.mst && u.mst.curse_eternal ? 2 : (parseInt(sp.turns, 10) || 3))) return; /* 精通 永恆劫咒：每 2 回合可觸發 */ if (debuffsOf(t).length < (sp.v || 4)) return; if (CBQ.some(function (q) { return q[0] === u })) return; u._cbR = rounds; CBQ.push([u, t]) }
    function curseFlush() { if (!CBQ.length) return; var L = CBQ; CBQ = []; L.forEach(function (q) { var u = q[0], t = q[1]; if (u.dead) return; u._cbBusy = 1;
        var src = debuffsOf(t).filter(function (s) { return !s.rows.some(function (r) { return CBSKIP[r.k] }) }), n = debuffsOf(t).length, others = M.filter(function (o) { return o !== t && !o.dead && o.hp > 0 && !banished(o) && !swallowed(o) }), cp = 0;
        var e = line({ side: 'p', a: u.i, sk: 'curse_burst', ty: 'damage', cbst: t.i, tg: M.filter(function (o) { return !o.dead && o.hp > 0 && !banished(o) && !swallowed(o) }).map(function (o) { return o.i }), txt: u.name + ' 的「怨咒崩流」從 ' + t.name + ' 身上爆發' });
        others.forEach(function (o) { src.forEach(function (s) { OMADD = s.omen ? (s.stk || 1) : 0; /* 死兆：層數一起複製 */ if (applyStatus(u, o, s.n, Math.max(1, s.turns | 0), 1, null, '怨咒崩流', true)) cp++; OMADD = 0 }) });
        if (cp) e.txt += '，' + cp + ' 個負面狀態擴散到其他敵人';
        if (u.mst && u.mst.curse_eternal && !u.dead) { var s0 = u.sp; u.sp = Math.min(SPMAX, u.sp + 1); if (u.sp > s0) e.txt += '，「永恆劫咒」SP +1' } /* 精通 永恆劫咒：觸發時 SP +1 */
        var sk = { id: 'curse_burst', n: '怨咒崩流', t: 'enemy_all', p: '', ty: 'damage', kind: 'summon', parts: [{ d: 'm', e: 'dark', r: 1 }], hits: 1, sp: 0, cdN: 0, cr: 0.1 * n, cd: 0.5 * n }; if (!D.EFF.curse_burst) D.EFF.curse_burst = [];
        var tg = M.filter(function (o) { return !o.dead && o.hp > 0 && !banished(o) && !swallowed(o) }); if (tg.length) doSkill(u, sk, tg, e); if (e._x) { e.txt += '，' + e._x.join('，'); delete e._x } e.hp = hpSnap(); u._cbBusy = 0 }) }
    function chordCheck(u) { var iv = u && u._ivQ; if (!iv) return; u._ivQ = null; if (u.dead) return; var nm = iv === 'M' ? '大三度' : '小三度', cur = u.st.filter(function (s) { return s.n === '大三度' || s.n === '小三度' })[0];
      if (!cur) { applyStatus(u, u, nm, 99, 1, null); return }
      var k = CHORDK[(cur.n === '大三度' ? 'M' : 'm') + iv]; if (cur.n !== nm) u.st.push({ n: nm, src: u, turns: 99, rows: [{ k: 'no_dispel', v: 1 }], pol: 'buff' }); /* 第二個音程先放上去：結算時兩邊的調性共鳴都算（同一種只算一次） */
      chordRes(u, k, '');
      var cx = u.mst && u.mst.chord_extra; if (cx && !u.dead && RND() < cx.ch) { var ks = ['maj', 'min', 'dim', 'aug']; chordRes(u, ks[Math.floor(RND() * 4)], cx.n || '星軌織命') } /* 星軌織命（萊依娜 120 精通）：再追加一個隨機和弦 */ }
    function chordRes(u, k, xt) {
      var vg = (u.special && u.special.some(function (x) { return x.k === 'virgo_conc' })) || !!(u.mst && u.mst.virgo_conc), chT = vg ? 4 : 3; /* 處女協奏曲（精通）：夏、秋、冬之調 4 回合 */
      var tgM = foes(u).filter(function (x) { return !banished(x) && !swallowed(x) });
      var e = line({ side: 'p', a: u.i, chd: k, sk: k === 'aug' ? 'chord_aug' : '', ty: k === 'aug' ? 'damage' : k === 'maj' ? 'heal' : 'debuff', tg: k === 'maj' ? [] : tgM.map(function (x) { return x.i }), txt: xt ? '「' + xt + '」' + u.name + ' 追加奏出【' + CHORDN[k] + '】' : u.name + ' 的音程組成【' + CHORDN[k] + '】', chx: xt ? 1 : 0 }); var na = nowAct; nowAct = null;
      if (k === 'aug') { if (tgM.length) doSkill(u, u.pmMag ? (vg ? D.SK.chord_aug_mv : D.SK.chord_aug_m) : vg ? D.SK.chord_aug_v : D.SK.chord_aug, tgM, e) }
      else if (k === 'maj') { var hl = []; friends(u).forEach(function (f) { if (f.side !== 'p') return; var c = RND() < stat(u, 'crit'), v = pmAtk(u) * 0.3 * (1 + u.b.heal) * (c ? 1 + stat(u, 'cdmg') : 1); NC = { c: c }; var g = skHeal(u, f, v, e); NC = null; addStat(e, u, 'heal', g, '大三和弦'); if (g) hl.push(f.name + (c ? ' 暴擊！' : ' ') + g); applyStatus(u, f, '夏之調', chT, 1, e) }); if (hl.length) (e._x = e._x || []).push('恢復 ' + hl.join('、')); e.hl = friends(u).filter(function (f) { return f.side === 'p' }).map(function (f) { return f.i }) }
      else tgM.forEach(function (m) { applyStatus(u, m, k === 'min' ? '秋之調' : '冬之調', chT, 1, e) });
      u.st = u.st.filter(function (s) { return s.n !== '大三度' && s.n !== '小三度' });
      delete e._rq; delete e._th; delete e._rn; delete e._bc; delete e._pz; flushSt(e); flushRel(e); if (e._x) { e.txt += '，' + e._x.join('，'); delete e._x } e.hp = hpSnap(); nowAct = na; flushBoom() }
    /* ===== 劍聖 ===== */
    /* 劍痕：每個劍聖各算各的，4 回合（再刻刷新）、不能驅散；湊滿 3 道 → 這次行動結算完後爆發（物攻 150% 無屬性物理、可暴擊、不吃廬山），歸零 */
    var ACTN = 0, SCARQ = [], WCQ = [];
    if (!D.SK.scar_burst) { D.SK.scar_burst = { id: 'scar_burst', n: '劍痕爆發', t: 'enemy_all', p: '', ty: 'damage', kind: 'summon', parts: [{ d: 'p', e: '', r: 1.5 }], hits: 1, sp: 0, cdN: 0 }; D.EFF.scar_burst = [] }
    function scarOf(t, u) { return t && t.scars ? t.scars.filter(function (q) { return q.src === u })[0] : null }
    function scarN(t, u) { var q = scarOf(t, u); return q ? q.n : 0 }
    function scarTot(t) { return t.dead ? 0 : (t.scars || []).reduce(function (a, q) { return a + q.n }, 0) }
    function scarAdd(u, t) { if (!u || u.side !== 'p' || !t || t.dead || t.hp <= 0 || t.side === u.side) return; t.scars = t.scars || []; var q = scarOf(t, u); if (!q) { q = { src: u, n: 0, turns: 4 }; t.scars.push(q) } q.turns = 4; if (q.n >= 3) return; q.n++; if (q.n >= 3) SCARQ.push({ u: u, t: t }) }
    function scarForce(u, t) { t.scars = t.scars || []; var q = scarOf(t, u); if (!q) { q = { src: u, n: 0, turns: 4 }; t.scars.push(q) } var was = q.n >= 3; q.n = 3; q.turns = 4; if (!was) SCARQ.push({ u: u, t: t }) }
    function scarFlush() { var by = []; SCARQ.forEach(function (x) { var g = by.filter(function (z) { return z.u === x.u })[0]; if (!g) { g = { u: x.u, t: [] }; by.push(g) } if (g.t.indexOf(x.t) < 0) g.t.push(x.t) }); SCARQ = [];
      by.forEach(function (g) { var u = g.u, L = g.t.filter(function (t) { var q = scarOf(t, u); if (q) q.n = 0; return !t.dead && t.hp > 0 && !banished(t) }); if (u.dead || !L.length) return;
        var r = line({ side: 'p', a: u.i, scarB: 1, sk: 'scar_burst', ty: 'damage', tg: L.filter(function (t) { return t.side === 'm' }).map(function (t) { return t.i }), txt: '' }), out = [];
        L.forEach(function (t) { var x = dmgOnce(u, t, [{ d: 'p', e: '', r: 1.5 }], D.SK.scar_burst, { sure: true, noReact: true }); if (x.void) { out.push(t.name + ' 無效'); return } NC = { el: '', dt: 'p', c: x.crit }; var rl = x.amt ? hurt(t, x.amt, u) : 0; out.push(t.name + (x.crit ? ' 暴擊！' : ' ') + rl); addStat(r, u, 'dmg', rl, '劍痕爆發'); addStat(r, t, 'taken', rl, u.name + ' 劍痕爆發'); checkDeath(t, r) });
        r.txt = u.name + ' 刻下的「劍痕」爆發：' + out.join('、') + ' 傷害';
        var ms = u.mst && u.mst.scar_soul; if (ms && ms.st && !u.dead && applyStatus(u, u, ms.st, ms.turns || 2, 1, null)) { r.txt += '；「' + ms.n + '」' + u.name + ' 獲得「' + ms.st + '」'; r.soul = 1 } /* 職業精通：劍痕爆發 → 劍魂 */
        flushSt(r); flushRel(r); r.hp = hpSnap() }); flushBoom() }
    /* 明鏡止水的水分身擋下攻擊：敵人整招結束後散開，SP +1 */
    function wclFlush() { var L = WCQ; WCQ = []; L.forEach(function (t, n) { if (L.indexOf(t) !== n || t.dead) return; var r = line({ side: t.side, a: t.i, wcl: 1, ty: 'buff', txt: t.name + ' 的水分身擋下攻擊後散開' }); if (SPM && t.side === 'p') { var s0 = t.sp | 0; t.sp = Math.min(SPMAX, s0 + 1); if (t.sp > s0) { numAdd(t, 1, 'sp'); r.txt += '，SP +1' } } r.hp = hpSnap() }) }
    /* 劍殘心：殘影掠過整排敵人，每人一刀（物攻 × value 無屬性物理、可暴擊、吃廬山）並各刻一道劍痕 */
    function zanshinLine(d, re, zs) { var L = foes(d).filter(function (t) { return !t.dead && !banished(t) && !airborne(t) }); if (!L.length) return;
      var r = line({ side: d.side, a: d.i, rk: 'zans', zans: 1, rname: re.name, ty: 'damage', tg: L.filter(function (t) { return t.side === 'm' }).map(function (t) { return t.i }), txt: '' }), out = [], v = num(zs.value) || 0.2;
      L.forEach(function (t) { var mult = 1; if (d.special) d.special.forEach(function (s9) { if (s9.k === 'lushan') mult += scarN(t, d) * s9.v }); var x = dmgOnce(d, t, [{ d: 'p', e: '', r: v }], { cr: 0, cd: 0 }, { noReact: true, mult: mult });
        if (x.miss) { numAdd(t, 0, 'miss'); out.push(t.name + ' 閃開'); return } if (x.void) { out.push(t.name + ' 無效'); return }
        NC = { el: '', dt: 'p', c: x.crit }; var rl = x.amt ? hurt(t, x.amt, d) : 0; out.push(t.name + (x.crit ? ' 暴擊！' : ' ') + rl); addStat(r, d, 'dmg', rl, re.name); addStat(r, t, 'taken', rl, d.name + ' ' + re.name); checkDeath(t, r); scarAdd(d, t) });
      r.txt = d.name + ' 發動「' + re.name + '」：' + out.join('、') + ' 傷害'; flushRel(r); r.hp = hpSnap(); scarFlush() }
    /* ===== 創生導師 ===== */
    var ORBS = [], goldQ = [];
    /* 天球秘儀：被敵人打中（傷害 > 0）就記一下；每次行動結束時，這次有被打到就碎一層，碎完全隊的天球一起消失 */
    function orbOf(u) { var q = u && u.st ? u.st.filter(function (x) { return x.orb && !x.paused })[0] : null; return q ? q.orb : null }
    function orbMark(d) { var o = d.side === 'z' ? d.orbO : orbOf(d); if (o && o.n > 0) o.hit = 1 }
    function orbTick() { ORBS.forEach(function (o) { if (!o.hit || o.n <= 0) return; o.hit = 0; o.n--; var le = ev[ev.length - 1];
      if (o.n <= 0) P.forEach(function (x) { x.st = x.st.filter(function (q) { return q.orb !== o }) });
      if (le) { le.txt += '；天球秘儀碎了一層' + (o.n > 0 ? '（剩 ' + o.n + ' 層）' : '，天球消散'); le.orbB = o.n; le.hp = hpSnap() } }); ORBS = ORBS.filter(function (o) { return o.n > 0 }) }
    function orbAny() { for (var i = 0; i < P.length; i++) { if (P[i].dead) continue; var o = orbOf(P[i]); if (o && o.n > 0) return o } return null }
    /* 真理稜鏡（不在隊伍陣列裡）：被敵人打時用的假目標 —— 七屬性抗性 20%、沒有減傷與閃避、不吃狀態 */
    var PZRES = { fire: 0.2, frost: 0.2, lightning: 0.2, wind: 0.2, nature: 0.2, light: 0.2, dark: 0.2 };
    function pzUnit(o) { var ob = orbAny(); return { side: 'z', i: o.i, name: '真理稜鏡', boss: false, st: ob ? [{ n: '天球秘儀', pol: 'buff', rows: [{ k: 'orb_red', v: 0.5 }], orb: ob }] : [], special: [], runes: [], aura: [], b: { mhp: o.prism.mhp, eva: 0, pred: 0, mred: 0, crit: 0, cdmg: 0, res: PZRES }, hp: o.prism.hp, orbO: ob } } /* 天球秘儀也包住稜鏡 */
    function prismTake(a, sk, o, e, H, split) {
      var pz = pzUnit(o), tot = [];
      for (var h = 0; h < (H || 1) && o.prism; h++) { var hP = split ? [sk.parts[h] || sk.parts[0]] : sk.parts, mp0 = hP.reduce(function (p, q) { return q.r > p.r ? q : p }, hP[0] || { d: 'p', e: '' });
        var x = dmgOnce(a, pz, hP, sk, { noReact: true });
        if (x.miss) { numAdd(pz, 0, 'miss', { h: h }); tot.push('閃開'); continue }
        var amt = x.amt || 0; NC = { el: mp0.e === 'rand4' ? '' : (mp0.e || ''), dt: mp0.d, c: x.crit, h: h }; numHit(pz, amt, amt); o.prism.hp -= amt; tot.push((x.crit ? '暴擊 ' : '') + amt);
        if (o.prism.hp <= 0) prismBreak(o, e) }
      (e._x = e._x || []).push('真理稜鏡 受到 ' + tot.join('、') + ' 傷害'); (e.pzH = e.pzH || []).push(o.i) }
    function prismBreak(o, e) { o.prism = null; if (e) { (e.pzD = e.pzD || []).push(o.i); (e._x = e._x || []).push('真理稜鏡碎裂了') } redRefine(e, 'z', o.i) }
    /* 黃金分身：本尊被敵人打時先承受（還原本尊的減傷，分身自己沒有減傷）；掉多少血，本尊與隊友各恢復同樣的數值；打爆後剩下的傷害回到本尊 */
    function cloneTake(d, amt) {
      var c = d.clone, red = NC && NC.dt ? stat(d, NC.dt === 'm' ? 'mred' : 'pred') : 0, k = 1 - Math.min(Math.max(red, 0), 0.9), raw = amt / k, take = Math.min(c.hp, raw), tk = Math.max(1, Math.round(take)), le = ev[ev.length - 1], NC0 = NC;
      c.hp -= take; numAdd({ side: 'c', i: d.i }, tk, 'd', { h: NC0 && NC0.h, el: NC0 && NC0.el, dt: NC0 && NC0.dt, c: NC0 && NC0.c });
      var hs = []; NC = { h: NC0 && NC0.h }; P.forEach(function (f) { if (f.dead || banished(f)) return; var g = heal(d, f, tk, null, true); if (g) hs.push(f.name + ' ' + g) }); NC = NC0;
      if (le) { (le._x = le._x || []).push('黃金分身替 ' + d.name + ' 承受 ' + tk + (hs.length ? '，恢復 ' + hs.join('、') : '')); (le.gcH = le.gcH || []).push([d.i, tk]) }
      if (c.hp <= 0.5) { d.clone = null; if (le) { (le.gcD = le.gcD || []).push(d.i); (le._x = le._x || []).push('黃金分身碎裂了') } redRefine(le, 'c', d.i); if (d.mst && d.mst.gold_requiem) goldQ.push(d) }
      return Math.max(0, Math.round((raw - take) * k)) }
    /* 黃金鎮魂曲：分身被打爆 → 招式結算完後，對敵方全體造成自己魔攻 300% 的無屬性傷害（不會暴擊） */
    function flushGold() { while (goldQ.length) { var o = goldQ.shift(); if (o.dead) continue; var tgs = foes(o).filter(function (q) { return !q.dead && !banished(q) }); if (!tgs.length) continue;
      var r = line({ side: 'p', a: o.i, grq: 1, txt: '' }), out = [], mv = o.mst.gold_requiem.v2 || 3;
      tgs.forEach(function (q) { var x = dmgOnce(o, q, [{ d: 'm', e: '', r: mv }], { sure: true, cr: -9 }, { noReact: true, extraCrit: -9 }); NC = { el: '', dt: 'm' }; var d = hurt(q, x.amt || 0, o); addStat(r, o, 'dmg', d, '黃金鎮魂曲'); addStat(r, q, 'taken', d, o.name + ' 黃金鎮魂曲'); out.push(q.name + ' ' + d); checkDeath(q, r) });
      r.tg = tgs.map(function (q) { return q.i }); r.txt = o.name + ' 的「黃金鎮魂曲」：' + out.join('、') + ' 傷害'; flushRel(r); r.hp = hpSnap() } }
    /* 赤紅提煉：任何單位倒下（含稜鏡、分身）→ 有這個被動的人各自 40% 機率 SP +1 */
    function redRefine(e, side, i) { if (!SPM) return; P.forEach(function (o) { if (o.dead) return; var rr = o.special && o.special.filter(function (x) { return x.k === 'red_refine' })[0]; if (!rr || RND() >= (rr.v || 0.4)) return; var s0 = o.sp | 0; o.sp = Math.min(SPMAX, s0 + 1); if (o.sp > s0) { numAdd(o, 1, 'sp'); if (e) { (e.rcr = e.rcr || []).push([side, i, o.i]); (e._spk = e._spk || []).push('「赤紅提煉」' + o.name + ' SP +1') } } }) }
    /* 招式結算後：真理稜鏡召喚／補滿、天球秘儀的共用層數 */
    function genesisPost(u, sk, e) { var effs = D.EFF[sk.id] || [];
      effs.forEach(function (r) {
        if (r.effect_kind === 'summon_prism' && !u.dead) { var mh = Math.max(1, Math.round(u.b.mhp * (num(r.value) || 0.7))); if (u.prism) { u.prism.mhp = mh; u.prism.hp = mh; e.txt += '，真理稜鏡補滿（' + mh + ' 生命）' } else { u.prism = { hp: mh, mhp: mh }; e.txt += '，召喚真理稜鏡（' + mh + ' 生命）' } e.pzS = [u.i] }
        if (r.effect_kind === 'bonus' && r.effect === 'orb_charges') { var ob = { n: num(r.value) || 4, hit: 0 }; P.forEach(function (x) { x.st.forEach(function (q) { if (q.n === '天球秘儀' && q.src === u) q.orb = ob }) }); ORBS.push(ob); e.orbS = 1 }
      }) }
    /* 真理稜鏡：本尊每次行動完，對隨機敵人發射紅寶石射線（魔攻、暴擊照本尊；擊殺 SP 算本尊；不觸發敵人的反應） */
    var RAY = { id: 'prism_ray', n: '紅寶石射線', t: 'enemy_single', p: 'random', ty: 'damage', kind: 'summon', parts: [{ d: 'm', e: 'fire', r: 1 }], hits: 1, sp: 0, cdN: 0 };
    if (!D.SK.prism_ray) { D.SK.prism_ray = RAY; D.EFF.prism_ray = [{ effect_kind: 'status', status_name: '熔蝕', target: 'enemy_single', turns: '5', apply_chance: '1', condition: '' }] }
    function pzProxy(u) { var x = u._pzP; if (!x) { x = u._pzP = { side: 'p', name: '真理稜鏡', boss: false, st: [], runes: [], special: [], aura: [], mst: null, used: {}, flags: {}, hp: 1, dragon: 0, owner: u, cycle: [] };
        Object.defineProperty(x, 'sp', { get: function () { return u.sp }, set: function (v) { u.sp = v } }); Object.defineProperty(x, 'i', { get: function () { return u.i } }); Object.defineProperty(x, 'dead', { get: function () { return u.dead }, set: function () {} }) }
      x.b = { mhp: u.b.mhp, patk: 0, matk: stat(u, 'matk'), pdmg: 0, mdmg: stat(u, 'mdmg'), eva: 0, crit: stat(u, 'crit'), cdmg: stat(u, 'cdmg'), pred: 0, mred: 0, res: {}, heal: 0, speed: stat(u, 'speed'), hit: 0 }; return x }
    function prismRay(u) {
      if (!u.prism || u.side !== 'p' || u.dead || u.undead || !foes(u).length) return;
      var px = pzProxy(u), tg = pickTargets(px, D.SK.prism_ray, false, false); if (!tg.length) return;
      var e = line({ side: 'p', a: u.i, pzr: 1, sk: 'prism_ray', ty: 'damage', txt: '真理稜鏡 發射「紅寶石射線」' }); nowAct = null;
      doSkill(px, D.SK.prism_ray, tg, e); delete e._rq; delete e._th; delete e._rn; delete e._bc; delete e._pz; delete e.hel;
      flushSt(e); flushRel(e); e.hp = hpSnap(); flushBoom() }
    /* 深淵魔殿：魔王的執念復活、饕噬獵犬吞食，都等打倒牠的那一招結算完才演 */
    var VRQ = [], EATQ = [], WLQ = [];
    function flushAbyss() {
      while (FZQ.length) { var z0 = FZQ.shift(); if (z0[0].dead) continue; var zl = line({ side: 'm', a: z0[0].i, sk: z0[1].id, ty: 'buff', frz: z0[0].i, txt: z0[0].name + ' 的「' + z0[0].frenzy + '」：每回合行動兩次、免疫所有控制' }); zl.hp = hpSnap() }
      while (KHQ.length) { var k0 = KHQ.shift(), ku = k0[0]; if (ku.dead || ku.hp <= 0 || !k0[1].dead) continue; var kl = line({ side: 'm', a: ku.i, sk: k0[2].id, ty: 'buff', kinH: k0[1].i, txt: '' }); NC = { ls: 1 }; var kg = heal(ku, ku, ku.b.mhp * (k0[2].v || 0.2), null, true); NC = null; kl.txt = ku.name + ' 的「' + (D.SK[k0[2].id] ? D.SK[k0[2].id].n : '血祭眷屬') + '」：吸收了 ' + k0[1].name + ' 的血' + (kg ? '，恢復 ' + kg + ' 生命' : '（生命已滿）'); kl.hp = hpSnap() }
      while (ENQ.length) { var n0 = ENQ.shift(); if (n0[0].dead) continue; var nl = line({ side: 'm', a: n0[0].i, sk: n0[2], ty: 'buff', envT: n0[1].i, txt: n0[0].name + ' 的「' + n0[3] + '」：看到 ' + n0[1].name + ' 得到增益，物理攻擊力提高（' + n0[4] + ' 層）' }); nl.hp = hpSnap() }
      while (WLQ.length) { var w0 = WLQ.shift(), wt0 = w0[1]; if (!w0[0].dead || wt0.dead || !M.some(function (x) { return !x.dead })) continue; var wl = line({ side: 'm', a: w0[0].i, sk: w0[2].id, ty: 'buff', wail: wt0.i, txt: w0[0].name + ' 的「' + (D.SK[w0[2].id] ? D.SK[w0[2].id].n : '臨終的怨嘆') + '」纏上了 ' + wt0.name }); applyStatus(w0[0], wt0, w0[2].st || '悔恨', w0[2].turns || 2, 1, wl); flushSt(wl); wl.hp = hpSnap() }
      while (VRQ.length) { var v0 = VRQ.shift(), vu = v0[0]; if (vu.dead) continue; var vl = line({ side: 'm', a: vu.i, sk: v0[1].id, ty: 'buff', txt: vu.name + ' 的「' + (D.SK[v0[1].id] ? D.SK[v0[1].id].n : '魔王的執念') + '」：從日蝕裡蹦了回來（剩 1 生命）' }); vl.hp = hpSnap() }
      while (EATQ.length) { var fd = EATQ.shift(); if (!fd.dead) continue;
        var et = M.filter(function (x) { return x !== fd && !x.dead && x.hp > 0 && (x.special || []).some(function (q) { return q.k === 'devour' }) && !banished(x) && !ctrl(x, 'stun') && !ctrl(x, 'sleep') && !ctrl(x, 'petrify') && !x.st.some(function (q) { return q.n === '破防' }) }); if (!et.length) continue;
        var ea = et.reduce(function (a, b) { return b.hp / b.b.mhp < a.hp / a.b.mhp ? b : a }), es = ea.special.filter(function (q) { return q.k === 'devour' })[0], en = es.st || '暴食';
        var el0 = line({ side: 'm', a: ea.i, sk: es.id, ty: 'buff', eat: fd.i, txt: '' }); NC = { ls: 1 }; var eg = heal(ea, ea, ea.b.mhp * (es.v || 0.2), null, true); NC = null; applyStatus(ea, ea, en, 999, 1, null); var eq = ea.st.filter(function (q) { return q.n === en })[0];
        el0.txt = ea.name + ' 的「' + (D.SK[es.id] ? D.SK[es.id].n : '吞食') + '」：把倒下的 ' + fd.name + ' 吃掉了' + (eg ? '，恢復 ' + eg + ' 生命' : '') + '，「' + en + '」' + (eq ? eq.stk || 1 : 1) + ' 層'; el0.hp = hpSnap() }
    }
    /* 疫病：回合結束時，每個染病的人各有一半機率傳給一名還沒中的隊友（只中 2 回合） */
    function plagueSpread() {
      P.filter(function (a) { return !a.dead && !banished(a) && !swallowed(a) && has(a, 'plague') }).forEach(function (a) { if (RND() >= 0.5) return;
        var c = P.filter(function (x) { return !x.dead && !banished(x) && !swallowed(x) && !has(x, 'plague') }); if (!c.length) return; var t = pickOne(c), s = a.st.filter(function (q) { return !q.paused && q.rows.some(function (r) { return r.k === 'plague' }) })[0];
        var r = line({ side: 'p', a: a.i, idle: 1, fspr: [a.i, t.i], txt: a.name + ' 身上的「' + s.n + '」飄向 ' + t.name }); applyStatus(s.src, t, s.n, 2, 1, r); flushSt(r); r.hp = hpSnap() }) }
    /* 督戰：開戰時吼一聲 */
    function warCry() { M.forEach(function (u) { if (u.dead) return; var a = (u.aura || []).filter(function (x) { return x.cond === 'others' })[0]; if (!a || !M.some(function (x) { return x !== u && !x.dead })) return; var r = line({ side: 'm', a: u.i, sk: a.id, ty: 'buff', txt: u.name + ' 的「' + (D.SK[a.id] ? D.SK[a.id].n : '督戰') + '」：其他怪物物理攻擊力 +' + Math.round(a.v * 100) + '%' }); r.hp = hpSnap() }) }
    function flushSoul() {
      flushAbyss();
      while (reQ.length) { var rq = reQ.shift(), ru = rq[0]; if (ru.dead) continue;
        var r1 = line({ side: 'm', a: ru.i, idle: 1, soulR: [ru.i, rq[2]], soulEat: [[ru.i, rq[2]]], hit: 120, hz: [ru.i], txt: ru.name + ' 從灰燼中伸手攫取 ' + rq[1] + ' 的魂火……' }); r1.hp = hpSnap();
        var r2 = line({ side: 'm', a: ru.i, idle: 1, rev: [[ru.side, ru.i]], txt: ru.name + ' 從灰燼中重燃！恢復 ' + rq[3] + ' 生命（剩 ' + rq[2] + ' 顆魂火）' }); r2.hp = hpSnap() }
      while (soulQ.length) { var q = soulQ.shift(), o = q[0], v = q[1]; if (o.dead) continue; var sp = o.special.filter(function (x) { return x.k === 'soul_feast' })[0], mx = parseInt(sp.cond, 10) || 4; o.souls = o.souls || []; if (o.souls.length >= mx) continue; o.souls.push(v.name);
        var r = line({ side: 'm', a: o.i, idle: 1, soul: [o.i, v.i, o.souls.length], txt: o.name + ' 攫取了 ' + v.name + ' 的靈魂，魂火在他身旁燃起（' + o.souls.length + ' 顆）' }); r.hp = hpSnap() }
    }
    function flushBoom() {
      flushSoul(); flushGold();
      while (booms.length) { var u = booms.shift(), sp = u.special.filter(function (x) { return x.k === 'death_boom' })[0], nm = D.SK[sp.id] ? D.SK[sp.id].n : '烈焰殉爆', out = [], bM = (sp.dt || 'm') === 'm';
        var tgs = foes(u).filter(function (q) { return !q.dead && !banished(q) }); if (!tgs.length) continue;
        var r = line({ side: u.side, a: u.i, boom: 1, txt: '' });
        tgs.forEach(function (q) { var amt = Math.max(1, Math.round(stat(u, bM ? 'matk' : 'patk') * sp.v * (1 + stat(u, bM ? 'mdmg' : 'pdmg')) * (1 - Math.min(stat(q, bM ? 'mred' : 'pred'), 0.9)) * (1 - Math.min(resOf(q, sp.el || ''), 0.9))));
          NC = { el: sp.el || '', dt: bM ? 'm' : 'p' }; var d = hurt(q, amt, u); addStat(r, u, 'dmg', d, nm); addStat(r, q, 'taken', d, u.name + ' ' + nm); out.push(q.name + ' ' + d); checkDeath(q, r) });
        r.txt = u.name + ' 的「' + nm + '」炸開：' + out.join('、') + ' ' + (ELN[sp.el] || '') + '傷害'; flushRel(r); r.hp = hpSnap() }
    }
    function trueAll(u, amt, e, why) { var t = 0; foes(u).forEach(function (q) { if (banished(q)) return; var d = hurt(q, amt, u); t += d; addStat(e, u, 'dmg', d, why); addStat(e, q, 'taken', d, u.name + ' ' + why); checkDeath(q, e) }); return t }
    function afterSkill(u, sk, tg, e, isExtra) {
      afterRunes(u, sk, tg, e, isExtra);
      /* 這一招（含招式後的符文）完全結束 → 先記下血量，再輪到被打的人依速度發動反應技 */
      if (!e.hp) e.hp = hpSnap();
      flushRunes(e);
      flushReact(e);
      flushBoom();
      if (!isExtra) swarmFollow(u, sk, tg);
      if (!isExtra && !u.dead) afterExtra(u, sk, tg, e);
    }
    /* 焦土（炎魔）：輪到他行動時，腳下的大火燒過敵方全體（魔攻 ×v 的火焰魔法傷害），每人疊一層焦土（火抗 −5%，最多 cond 層，戰鬥中不會自然消失） */
    function scorchTick(u) {
      var sp = u.special.filter(function (x) { return x.k === 'scorch' })[0], mx = parseInt(sp.cond, 10) || 6, out = [];
      var e = line({ side: u.side, a: u.i, scorch: 1, txt: '' }), tg = foes(u).filter(function (t) { return !banished(t) });
      tg.forEach(function (t) {
        var amt = Math.max(1, Math.round(stat(u, 'matk') * sp.v * (1 - Math.min(stat(t, 'mred'), 0.9)) * (1 - Math.min(resOf(t, 'fire'), 0.9))));
        NC = { el: 'fire', dt: 'm' }; var d = hurt(t, amt, u); addStat(e, u, 'dmg', d, '焦土'); addStat(e, t, 'taken', d, u.name + ' 焦土'); out.push(t.name + ' ' + d);
        if (!t.dead) { var had = t.st.some(function (q) { return q.n === (sp.st || '焦土') }); t.scorch = had ? Math.min(mx, (t.scorch || 0) + 1) : 1; if (!had) applyStatus(u, t, sp.st || '焦土', 99, 1, e) }
        checkDeath(t, e);
      });
      var sn = tg.reduce(function (m, t) { return t.dead ? m : Math.max(m, t.scorch || 0) }, 0); e.txt = u.name + ' 腳下的「焦土」燒向全隊：' + (out.join('、') || '沒有目標') + (sn ? '（焦土 ' + sn + ' 層，火抗 −' + (sn * 5) + '%）' : ''); flushSt(e); e.hp = hpSnap();
    }
    /* 自燃（狀態 self_burn）：身上有這個狀態時，每次輪到自己行動，先燒敵方全體一次（自身魔攻 ×v 的火焰魔法傷害） */
    /* 電流環（幻獸）：主人身上帶電，每次輪到主人行動先向四周放電：敵方全體受到幻獸攻擊力 × v 的雷電傷害，各自擲機率麻痺 */
    function beastPulse(u) {
      if (!u.bst || u.side !== 'p') return;
      var ps = u.st.filter(function (s) { return !s.paused && s.rows.some(function (r) { return r.k === 'pulse' }) })[0]; if (!ps) return;
      var tg = foes(u).filter(function (t) { return !banished(t) }); if (!tg.length) return;
      var pv = 0, pp = 0; ps.rows.forEach(function (r) { if (r.k === 'pulse') pv = r.v; if (r.k === 'pulse_para') pp = r.v });
      var px = bproxy(u, false), hiM = stat(u, 'matk') > stat(u, 'patk'), parts = [{ d: hiM ? 'm' : 'p', e: 'lightning', r: pv }], r0 = line({ side: u.side, a: u.i, txt: '' }), out = [];
      tg.forEach(function (t) { var x = dmgOnce(px, t, parts, { cr: 0, cd: 0 }, { sure: true, noReact: true }); if (x.void) { out.push(t.name + ' 不受影響'); return }
        NC = { el: 'lightning', dt: parts[0].d, c: x.crit }; var d = x.amt ? hurt(t, x.amt, px) : 0; addStat(r0, u, 'dmg', d, ps.n); addStat(r0, t, 'taken', d, u.name + ' ' + ps.n); out.push(t.name + (x.crit ? ' 暴擊 ' : ' ') + d);
        if (!t.dead && pp) applyStatus(px, t, '麻痺', 1, pp, r0); checkDeath(t, r0) });
      r0.txt = u.name + ' 身上的「' + ps.n + '」放電：' + out.join('、') + ' 雷電傷害'; fxOn(r0, 'zap', u, tg); flushSt(r0); flushRel(r0); r0.hp = hpSnap(); flushBoom();
    }
    function selfBurn(u) {
      var sb = null; u.st.forEach(function (s) { if (!s.paused) s.rows.forEach(function (r) { if (r.k === 'self_burn') sb = { s: s, v: r.v } }) }); if (!sb) return;
      var tg = foes(u).filter(function (t) { return !banished(t) }); if (!tg.length) return; var e = line({ side: u.side, a: u.i, sburn: 1, txt: '' }), out = [];
      tg.forEach(function (t) { var amt = Math.max(1, Math.round(stat(u, 'matk') * sb.v * (1 + stat(u, 'mdmg')) * (1 - Math.min(stat(t, 'mred'), 0.9)) * (1 - Math.min(resOf(t, 'fire'), 0.9))));
        NC = { el: 'fire', dt: 'm' }; var d = hurt(t, amt, u); addStat(e, u, 'dmg', d, sb.s.n); addStat(e, t, 'taken', d, u.name + ' ' + sb.s.n); out.push(t.name + ' ' + d); checkDeath(t, e) });
      e.txt = u.name + ' 的「' + sb.s.n + '」燒向全隊：' + out.join('、') + ' 火焰傷害'; flushRel(e); e.hp = hpSnap();
    }
    /* 惡魔巢群（沉淪魔）：隊友用普攻或單體技能打人，每隻有這個被動的同伴都跟著對同一個目標補一下普攻 ×v；
       追擊不算攻擊：不觸發反擊、荊棘這類反應，也不會再帶出別人的追擊；被控制住或倒下就不跟 */
    function swarmFollow(u, sk, tg) {
      if (!sk || sk.ty !== 'damage' || sk.t !== 'enemy_single') return;
      var t = (tg || [])[0]; if (!t || t.dead || banished(t)) return;
      friends(u).forEach(function (a) {
        if (a === u || a.dead || a.undead || t.dead) return;
        var sp = (a.special || []).filter(function (x) { return x.k === 'swarm' })[0]; if (!sp) return;
        if (ctrl(a, 'stun') || ctrl(a, 'sleep') || ctrl(a, 'petrify') || ctrl(a, 'deathcurse')) return;
        var fk = {}; Object.keys(D.SK.atk).forEach(function (k) { fk[k] = D.SK.atk[k] }); fk.parts = [{ d: 'p', e: '', r: sp.v || 0.5 }];
        var e2 = line({ side: a.side, a: a.i, sk: 'atk', ty: 'damage', swarm: 1, txt: a.name + ' 的「' + (D.SK[sp.id] ? D.SK[sp.id].n : '惡魔巢群') + '」跟著撲向 ' + t.name });
        doSkill(a, fk, [t], e2); delete e2._rq; delete e2._th; delete e2._bc; delete e2._pz; flushSt(e2); flushRel(e2); e2.hp = hpSnap(); flushBoom();
      });
    }
    function afterRunes(u, sk, tg, e, isExtra) {
      if (u.dead || !u.runes.length) return;
      var dealt = (e._dealt || 0) > 0;
      if (dealt && u.runes.indexOf('rune26') >= 0) { var loss = Math.max(1, Math.round(u.b.mhp * RV(D, 'rune26', 0, 0.05, u))), lt = Math.round(loss * RV(D, 'rune26', 1, 2, u));
        rq(e, 'rune26', function (r) { if (u.dead) return false; var hitT = foes(u).filter(function (q) { return !banished(q) }); u.hp -= loss; numAdd(u, loss, 't'); r.txt = u.name + ' 的「墓之土」：失去 ' + loss + ' 生命，全體敵人受到 ' + lt + ' 真實傷害'; addStat(r, u, 'taken', loss, '墓之土'); trueAll(u, lt, r, '墓之土'); fxOn(r, 'grave', u, hitT); checkDeath(u, r) }) }
      if (!isExtra && dealt && u.runes.indexOf('rune21') >= 0 && sk.id !== 'atk' && sk.ty === 'damage') {
        u.r21 = (u.r21 || 0) + 1; var need = RV(D, 'rune21', 1, 3, u);
        /* 光球累積：tome = [陣營, 編號, 目前層數, 滿層數]；畫面照這個畫角色左上方的光球 */
        e.tome = [u.side, u.i, Math.min(u.r21, need), need];
        if (u.r21 >= need) { u.r21 = 0; var wv = Math.round(Math.max(stat(u, 'patk'), stat(u, 'matk')) * RV(D, 'rune21', 0, 2, u));
          rq(e, 'rune21', function (r) { if (u.dead) return false; var hitT = foes(u).filter(function (q) { return !banished(q) }); r.txt = u.name + ' 的「啟示之書」：魔力幽界波對全體敵人造成 ' + wv + ' 真實傷害'; trueAll(u, wv, r, '啟示之書'); fxOn(r, 'tome', u, hitT); r.tome = [u.side, u.i, 0, need] }) }
      }
      e.hp = hpSnap();
    }
    /* 鷹之勇氣、命運之輪：在反應技演完之後才追加 */
    function afterExtra(u, sk, tg, e) {
      if (u.dead || !u.runes.length || !foes(u).length) return;
      var dealt = (e._dealt || 0) > 0;
      if (dealt && u.runes.indexOf('rune19') >= 0 && RND() < RV(D, 'rune19', 0, 0.3, u)) {
        var t2 = tg.filter(function (x) { return !x.dead }); if (!t2.length) t2 = pickTargets(u, sk, false, false);
        if (t2.length) { var e2 = line({ side: u.side, a: u.i, sk: sk.id, ty: sk.ty, txt: u.name + ' 的「鷹之勇氣」再次使用「' + sk.n + '」' }); doSkill(u, sk, t2, e2); flushSt(e2); afterSkill(u, sk, t2, e2, true); flushRel(e2) }
      }
      if (sk.id !== 'atk' && u.runes.indexOf('rune20') >= 0 && u.learned && u.learned.length && RND() < RV(D, 'rune20', 0, 0.5, u) && !u.dead && foes(u).length) {
        var k3 = pickOne(u.learned), t3 = pickTargets(u, k3, false, false);
        var e3 = line({ side: u.side, a: u.i, sk: k3.id, ty: k3.ty, txt: u.name + ' 的「命運之輪」發動「' + k3.n + '」' });
        if (t3.length) { doSkill(u, k3, t3, e3); flushSt(e3); afterSkill(u, k3, t3, e3, true); flushRel(e3) } else { e3.txt += '，但沒有合法目標'; e3.idle = 1; e3.hp = hpSnap() }
      }
    }
    function autoClean(u) {
      if (!u.special.some(function (x) { return x.k === 'auto_cleanse' })) return false;
      var d = debuffs(u); if (d.length) { var s = pickOne(d); removeStatus(u, s); line({ side: u.side, a: u.i, txt: u.name + ' 的「聖潔」驅散了「' + s.n + '」', tick: 1, hp: hpSnap() }) }
      return true;
    }
    function flushSt(e) { if (!e._st) return; Object.keys(e._st).forEach(function (n) { var L = e._st[n]; e.txt += '，' + (L.length > 3 ? L.length + ' 人' : L.join('、')) + ((D.STS[n] || {}).pol === 'buff' ? ' 獲得「' : ' 陷入「') + n + '」' }); delete e._st }
    function cdOf(u, id) { return (u.cd && u.cd[id]) || 0 }
    function canUse(u, sk) { if (sk && sk.kind === 'ultimate') return (u.ug | 0) >= 100; return sk && (sk.id === 'atk' || (cdOf(u, sk.id) <= 0 && (u.sp | 0) >= (sk.sp | 0) && (sk.t !== 'ally_dead' || (u.side === 'p' ? P : M).some(function (x) { return x.dead && !x.summoned })))) }
    /* 手動選目標：單體技能可以點的對象（嘲諷中只能打嘲諷者）；群體回傳整組 */
    function cands(u, id) { var sk = D.SK[id] || D.SK.atk, t = sk.t;
      if (t === 'enemy_single') { var c = targetable(foes(u), sk), tn = c.filter(function (x) { return has(x, 'taunt') }); return tn.length ? tn : c }
      if (t === 'ally_single') return friends(u);
      if (t === 'ally_any') return (u.side === 'p' ? P : M).filter(function (x) { return !x.summoned });
      if (t === 'ally_dead') return (u.side === 'p' ? P : M).filter(function (x) { return x.dead && !x.summoned });
      return pickTargets(u, sk, false, false) }
    function endAct(u, sk) {
      orbTick();
      P.forEach(function (o) { if (o !== u && (o._abN | 0) >= 4) arcBurstCheck(o) }); /* 回擊湊滿 4 次：在別人的行動結束後爆 */
      var X = u._xtra; u._xtra = false; /* 翠嵐順風的額外行動：冷卻、狀態回合都不扣 */
      if (SPM && u.cd && !X) Object.keys(u.cd).forEach(function (k) { if (u.cd[k] > 0) u.cd[k]-- });
      u.st.forEach(function (s) {
        if (s.paused || s.banish || s.swal) return;
        if (s.turns === 'attack') { if (sk && sk.ty === 'damage') s.turns = 0; return }
        if (X) return;
        if (s.fresh) { s.fresh = false; return }
        s.turns--;
      });
      if (sk && sk.ty === 'damage') u.st.forEach(function (s) { if (s.yyNew) { s.yyNew = false; return } if (s.rows.some(function (r) { return r.k === 'sure_crit_next' || (r.k === 'next_dmg' && s.n === '裁決') })) s.turns = 0 }); /* 裁決：打完下一招就用掉 */
      var shX = u.dead ? [] : u.st.filter(function (s) { var z = !s.paused && s.rows.some(function (r) { return r.k === 'shade' }); if (z) s.stk = s.turns > 1 ? 1 : 2; return z && s.turns <= 0 });
      u.st = u.st.filter(function (s) { return s.banish || s.swal || s.paused || s.turns === 'attack' || s.turns > 0 }); mhpSync(u);
      if (u.gmax && !u.dead && u.guard <= 0 && !u.st.some(function (s) { return s.n === '破防' })) { u.guard = u.gmax; var ge = ev[ev.length - 1]; if (ge) { (ge._x = ge._x || []).push(u.name + ' 的防盾恢復了（' + u.gmax + ' 層）'); (ge.grec = ge.grec || []).push(u.i); ge.hp = hpSnap() } } /* 破防結束：防盾回滿 */
      if (u.scars && !X) { u.scars.forEach(function (q) { q.turns-- }); u.scars = u.scars.filter(function (q) { return q.turns > 0 && q.n > 0 }) } /* 劍痕：持有者每行動一次扣一回合 */
      nowAct = null; if (shX.length) shadeBurst(u, shX);
      if (u.side === 'm' && !u.dead) digest(u);
    }
    /* 吞噬者每次行動結束：消化肚子裡的人（最大生命 × 被吞噬的 value，不吃減傷） */
    function digest(u) {
      P.forEach(function (x) {
        var q = x.st.filter(function (s) { return s.swal && s.src === u })[0]; if (!q || x.dead) return;
        var r0 = q.rows.filter(function (r) { return r.k === 'swallow' })[0], amt = Math.max(1, Math.round(x.b.mhp * (r0 ? r0.v : 0.05)));
        x.hp -= amt; var e = line({ side: x.side, a: x.i, txt: x.name + ' 被 ' + u.name + ' 消化了 ' + amt + ' 生命', tick: 1 }); numAdd(x, amt, 't'); addStat(e, x, 'taken', amt, u.name + ' 消化');
        if (checkDeath(x, e)) e.txt += '，被消化殆盡';
        e.hp = hpSnap();
      });
    }
    function protectorFor(t, a) {
      var TM = t.side === 'p' ? P : M; /* 雙方都適用（怪物的守護誓言也能替同伴擋） */
      var pr = TM.filter(function (x) { return x !== t && !x.dead && !x.undead && x.st.some(function (s) { return !s.paused && s.rows.some(function (r) { return r.k === 'protect' }) }) });
      return pr.length ? pickOne(pr) : null;
    }

    function doSkill(u, sk, tg, e) {
      if (sk.id === 'atk' && u.atkM) { var mk2 = {}; Object.keys(sk).forEach(function (k) { mk2[k] = sk[k] }); mk2.parts = sk.parts.map(function (q) { return { d: 'm', e: u.atkE || q.e, r: q.r } }); sk = mk2 }
      var effs = D.EFF[sk.id] || [], parts = [];
      var charmed = ctrl(u, 'charm') && !ctrl(u, 'mad');
      var bonus = {}; effs.forEach(function (r) { if (r.effect_kind === 'bonus') bonus[r.effect] = r });
      var sclS = function (m) { sk = Object.assign({}, sk, { parts: sk.parts.map(function (q) { return Object.assign({}, q, { r: q.r * m }) }) }) };
      if (bonus.eclipse_roll) { var eqs = String(bonus.eclipse_roll.value).split('|').map(function (q) { return q.split(':').map(Number) }), erl = RND(), eix = 0; while (eix < eqs.length - 1 && erl >= eqs[eix][0]) { erl -= eqs[eix][0]; eix++ } e.vt = eix; sclS(eqs[eix][1]); e.txt += ['，只冒出幾點火花', '，召喚成功', '，真正的日蝕降臨了！'][eix] || '' } /* 日蝕降臨：火花／成功／真正的日蝕 */
      if (bonus.rand_mult) { var rmA = num(bonus.rand_mult.value), rmB = num(bonus.rand_mult.condition); e.vr = Math.round((rmA + RND() * (rmB - rmA)) * 100) / 100; sclS(e.vr) } /* 星屑彈：倍率隨機 */
      if ((sk.p === 'pet_new' || sk.p === 'pet_mine') && tg[0]) { e.petm = tg[0].i; if (bonus.pet_whip) { var pw = Math.min(Math.round(tg[0].b.mhp * num(bonus.pet_whip.value)), Math.max(0, Math.ceil(tg[0].hp) - 1)); if (pw > 0) { tg[0].hp -= pw; numAdd(tg[0], pw, 't'); e.txt += '，' + tg[0].name + ' 失去 ' + pw + ' 生命' } } }
      var gspN = 0; if (bonus.guard_spend && u.pgm) { gspN = u.pg | 0; u.pg = 0; e.gsp = [u.i, gspN]; if (gspN) (e._x = e._x || []).push(u.name + ' 消耗 ' + gspN + ' 層防盾值') } /* 聖戰衝鋒：消耗所有防盾值，每層倍率 +0.2、暴擊率 +15%、暴擊傷害 +50% */
      if (bonus.sac_kin && u._sacT) { var vk = u._sacT; delete u._sacT; if (!vk.dead) { vk._sac = 1; vk._lh = null; vk.hp = 0; vk.undead = null; vk.dead = false; e.sac = vk.i; e.txt = u.name + ' 的「' + sk.n + '」：一斧劈死了 ' + vk.name; vk.special = (vk.special || []).filter(function (x) { return ['obsess', 'undying', 'transform', 'soul_feast', 'revive_self', 'death_boom', 'death_wail'].indexOf(x.k) < 0 }); checkDeath(vk, e);
        NC = { ls: 1 }; var vh = heal(u, u, u.b.mhp * (num(bonus.sac_kin.value) || 0.2), null, true); NC = null; if (vh) e.txt += '，恢復 ' + vh + ' 生命'; if (bonus.sac_kin.status_name) { applyStatus(u, u, bonus.sac_kin.status_name, 999, 1, null, null, true); var vq = u.st.filter(function (q) { return q.n === bonus.sac_kin.status_name })[0]; if (vq) e.txt += '，「' + vq.n + '」' + (vq.stk || 1) + ' 層' } } }
      /* 代價（奉獻詩歌） */
      var sac = 0; effs.forEach(function (r) { if (r.effect_kind === 'cost' && r.effect === 'hp_cur') { sac = Math.max(0, Math.min(Math.floor(u.hp * num(r.value)), Math.ceil(u.hp) - 1)); u.hp -= sac; e.txt += '，犧牲 ' + sac + ' 生命'; if (sac > 0) onHurt(u) } /* 不會扣死；算受到傷害（觸發精通） */ });
      if (sk.ty === 'damage') {
        var single = sk.t === 'enemy_single' && !hooks.area, H = sk.hits || 1, perT = {}, order = [], totalDmg = 0, anyCrit = false, hitList = [];
        var each = sk.p === 'random_each' && H > 1;
        if (u.side === 'm' && single && !each && !charmed && !ctrl(u, 'confuse')) { var pzO = P.filter(function (x) { return !x.dead && x.prism }), nP = targetable(foes(u), sk).length; if (pzO.length && !P.some(function (x) { return !x.dead && has(x, 'taunt') }) && RND() < pzO.length / (nP + pzO.length)) { var po = pickOne(pzO); prismTake(u, sk, po, e, H, !!bonus.split_parts); e.tg = []; e.tgP = [po.i]; e.pzT = po.i; if (e._x) { e.txt += '（' + e._x.join('，') + '）'; delete e._x } return } } /* 真理稜鏡：單體攻擊把稜鏡當成多一位隊友平均分配 */
        /* 這一招打倒過的目標（之後被先祖之鄉、神恩、骨堆、魂火救回來也一樣）：剩下的段數不再打他；
           單體技能就改打別的敵人，沒有別人就停 */
        var downed = [], rt = false, pool = function () { var c = targetable(charmed ? friends(u).filter(function (x) { return x !== u }) : foes(u), sk); if (hooks.pool) { var pl = hooks.pool; c = c.filter(function (x) { return pl.indexOf(x) >= 0 }) } return c.filter(function (x) { return downed.indexOf(x) < 0 }) }, down = function (t) { if (t.hp <= 0 && downed.indexOf(t) < 0) downed.push(t) };
        /* 先上的狀態（精靈真儀：先附加四屬詛咒再打） */
        effs.forEach(function (r) { if (r.effect_kind === 'status' && r.condition === 'before') tg.forEach(function (t) { if (!t.dead && t.side !== u.side) applyStatus(u, t, r.status_name, r.turns, r.apply_chance, e) }) });
        /* 精靈共鳴：施放前身上有的光球 → 這招該屬性 +40%；整招結束後，出現過的屬性：有光球就消耗，沒有就產生（要有元素共鳴被動） */
        var orbSk = u.side === 'p' && sk.id !== 'atk' && (sk.kind === 'combat' || sk.kind === 'ultimate'), elSeen = {};
        var abS = orbSk && sk.parts.some(function (q) { return q.d === 'm' }) ? u.st.filter(function (q) { return !q.paused && q.rows.some(function (r) { return r.k === 'abyss_next' }) })[0] : null; if (abS) u._aby = (abS.rows.filter(function (r) { return r.k === 'abyss_next' })[0] || {}).v || 0.3; /* 深淵之力：這招的魔法傷害 +30%，放完就用掉 */
        if (orbSk) { u._ebst = {}; EL4.forEach(function (el) { var os = u.st.filter(function (q) { return q.n === ORB[el] && !q.paused })[0]; if (os) u._ebst[el] = (os.rows.filter(function (q) { return q.k === 'elem_orb' })[0] || {}).v || 0.4 }) }
        var split = !!bonus.split_parts; if (split) H = sk.parts.length; var segW = bonus.seg_split ? String(bonus.seg_split.value).split('|').map(Number).filter(function (x) { return x > 0 }) : null; if (segW && segW.length) { split = true; H = segW.length * sk.parts.length } else segW = null; var segE = segW && bonus.seg_els ? String(bonus.seg_els.value).split('|').map(function (x) { return x === 'none' ? '' : x }) : null; /* 星矢神話：每段各自的屬性（none＝無屬性） */ /* 精靈真儀：每段各自一下（各自暴擊、各自跳數字） */
        e.hel = []; var preM = u.side === 'p' ? foes(u).filter(function (t) { return preyV(t, u) > 0 }) : [];
        var hasLt = sk.parts.some(function (q) { return q.e === 'light' }), hS = hasLt ? u.st.filter(function (q) { return q.n === '聖光' && !q.paused })[0] : null; if (hS) u._holy = (hS.rows.filter(function (r) { return r.k === 'light_amp' })[0] || {}).v * (hS.stk || 1) || 0;
        for (var h = 0; h < H; h++) {
          if (h > 0 && (u.dead || u.undead)) break;
          var hP = segW ? [Object.assign({}, sk.parts[h % sk.parts.length], { r: segW[Math.floor(h / sk.parts.length)] }, segE ? { e: segE[Math.floor(h / sk.parts.length)] || '' } : {})] : split ? [sk.parts[h]] : sk.parts, hEl = ''; /* 滅閃光：5 段 × 物理／光各一下，每段倍率照表 */
          if (sk.rand4) { hEl = pickOne(EL4); hP = sk.parts.map(function (q) { return { d: q.d, e: q.e === 'rand4' ? hEl : q.e, r: q.r } }) } else hEl = (hP.filter(function (q) { return EL4.indexOf(q.e) >= 0 })[0] || {}).e || '';
 /* 出手途中被反擊打倒（變成骨堆）就不再繼續打 */
          var list = each ? (function () { var c = pool(); return c.length ? [pickOne(c)] : [] })() : tg.filter(function (x) { return !x.dead && downed.indexOf(x) < 0 });
          /* 單體：原本的目標倒下了，剩下的段數不改打別人，直接停（演出照樣演完） */
          if (!list.length) break;
          e.hel.push(hEl); hP.forEach(function (q) { if (EL4.indexOf(q.e) >= 0) elSeen[q.e] = 1 }); /* 真的有打出去的段才算出現過（目標全倒就不算） */
          list.forEach(function (t0) {
            if (t0.dead) return; /* 前一個目標把傷害轉過來，先倒下了（寵兒） */
            var t = t0, pr = single ? (hooks.protector ? hooks.protector(t0, u) : protectorFor(t0, u)) : null; if (pr) { t = pr; if (pr.side === 'm' && pr.st.some(function (q) { return q.n === '晦暗壁壘' })) e.xab = [pr.i, t0.i] } /* 晦暗壁壘：騎士替同伴擋下 */
            if (!perT[t.i + t.side]) { perT[t.i + t.side] = { t: t, hs: [], nm: t.name }; order.push(t) }
            hitList.push(t);
            /* 明鏡止水：水分身擋下這一下（多段只擋第一段）；這一招的負面狀態也不會上到這個人身上 */
            if (t.side !== u.side && !t.dead) { var wcS = t.st.filter(function (q) { return !q.paused && q.rows.some(function (r) { return r.k === 'wclone' }) })[0]; if (wcS) { removeStatus(t, wcS); perT[t.i + t.side].hs.push('擋下'); numAdd(t, 0, 'block', { h: h }); (e._wcb = e._wcb || []).push(t); WCQ.push(t); return } }
            /* 詭影：影子分身擋下單體攻擊（一招算一次）；全體攻擊直接打散分身，本尊照樣受傷 */
            if (t.side !== u.side) { var shS = t.st.filter(function (q) { return !q.paused && q.shd > 0 })[0], shB = e._shB = e._shB || [];
              if (single && (shS || shB.indexOf(t) >= 0)) { if (shB.indexOf(t) < 0) { shB.push(t); shS.shd--; shS.stk = shS.shd; (e.shk = e.shk || []).push([t.i, shS.shd]); (e._x = e._x || []).push(t.name + ' 的影子分身擋下了攻擊' + (shS.shd > 0 ? '，變得稀薄' : '，碎成一團紫煙')); if (shS.shd <= 0) removeStatus(t, shS) } perT[t.i + t.side].hs.push('擋下'); numAdd(t, 0, 'block', { h: h }); return }
              if (shS) { removeStatus(t, shS); (e.shk = e.shk || []).push([t.i, 0]); (e._x = e._x || []).push(t.name + ' 的影子分身被打散了') } }
            var mult = 1, xc = 0, sc = false, xcd = 0;
            if (bonus.vs_status && t.st.some(function (q) { return !q.paused && q.n === bonus.vs_status.status_name })) { var vsV = String(bonus.vs_status.value).split('/').map(Number); mult += vsV[0] || 0; xc += vsV[1] || 0; xcd += vsV[2] || 0; e.xm = 1; if (sk.vfx === 'xswp') { e.xzT = e.xzT || []; if (e.xzT.indexOf(t.i) < 0) e.xzT.push(t.i) } } /* 巨刃斬（處刑）、腐敗重拳（疫病）：傷害／暴擊率／暴擊傷害 */
            if (t.side !== u.side && t.side === 'p' && has(t, 'nightmare')) { mult += 0.5; if (bonus.night_drain) e.xm = 1 } /* 噩夢：打醒的那一下傷害 +50% */
            if (bonus.no_buff) { e.jst = P.some(function (q) { return !q.dead && stealable(q).length }) ? 1 : 0; if (!e.jst) mult += num(bonus.no_buff.value) || 0.4 } /* 嫉妒之眼：全隊都沒有增益 */
            if (bonus.dmg_per_debuff && e && sk.vfx === 'soulreap' && e.srn == null) e.srn = Math.min(6, debuffs(t).length); /* 死魂收割：畫面上扯出幾顆魂火 */
            if (bonus.dmg_per_sin) { mult += Math.min(u.vjD | 0, 3) * num(bonus.dmg_per_sin.value); if (e && e.vsn == null) e.vsn = u.vjD | 0 } /* 斷罪黑刃：施放前每層罪業 +10% */
            if (bonus.dmg_per_debuff) mult += Math.min(debuffs(t).length * num(bonus.dmg_per_debuff.value), num(String(bonus.dmg_per_debuff.condition || '').replace('max', '')) || 9);
            if (bonus.arc_use && u.arc) mult += u.arc * num(bonus.arc_use.value); /* 天照霸 +0.15 倍／層（兩段各算 → 相對 2 倍是 +7.5%）、獄門劍 +10%／層 */
            if (bonus.melt) { var fr8 = resOf(t, 'fire'); if (fr8 < 0) mult += -fr8 * (num(bonus.melt.value) || 1) } /* 熔解反應：火抗每低於 0 一個百分點 +1% */
            if (bonus.vs_hunt && t.st.some(function (q) { return !q.paused && q.rows.some(function (r) { return r.k === 'hunt_flag' }) })) { var rs9 = sk.parts.reduce(function (s, q) { return s + (q.r || 0) }, 0) || 1; mult += num(bonus.vs_hunt.value) / rs9 } /* 聖光軍勢：有「討伐」戰旗的目標倍率 +0.5（1.3 → 1.8） */
            if (bonus.dmg_if_low_hp && t.hp / t.b.mhp < (num(bonus.dmg_if_low_hp.condition) || 0.5)) mult += num(bonus.dmg_if_low_hp.value);
            if (bonus.exec_last && h === H - 1 && t.hp / t.b.mhp < (num(bonus.exec_last.condition) || 0.3)) { mult += num(bonus.exec_last.value) || 0.5; e.hnx = 1 } /* 禍夢斬：最後一刀對生命 30% 以下的目標 +50% */
            if (bonus.crit_if_debuffed && debuffs(t).length) xc += num(bonus.crit_if_debuffed.value);
            if (bonus.sure_crit_low_hp && t.hp / t.b.mhp < (num(bonus.sure_crit_low_hp.value) || 0.3)) sc = true;
            if (u.mst && u.mst.dmg_vs_debuffed && debuffs(t).length) mult += u.mst.dmg_vs_debuffed.v; /* 審判之眼 */
            var pvT = u.side === 'p' ? preyV(t, u) : 0; mult += pvT; /* 獵物標記 +15% */
            if (gspN) { var gsv = String(bonus.guard_spend.value || '0.2/0.15/0.5').split('/').map(Number), rs8 = sk.parts.reduce(function (s, q) { return s + (q.r || 0) }, 0) || 1; mult += gspN * gsv[0] / rs8; xc += gspN * gsv[1] + (u.mst && u.mst.guard_edge ? gspN * u.mst.guard_edge.v : 0) } /* 聖盾鋒芒：照消耗前的層數算 */
            if (u.special) u.special.forEach(function (s9) { if (s9.k === 'lushan') mult += scarN(t, u) * s9.v }); /* 廬山一劍痕：目標身上自己的劍痕每道 +8%（打之前算） */
            if (bonus.wind_stack_dmg) mult += Math.min(windN(u) * num(bonus.wind_stack_dmg.value), num(bonus.wind_stack_dmg.condition) || 9) / ((sk.parts[0] || {}).r || 1); /* 風靈驟雨：每層風勢倍率 +0.1 */
            if (u.mst && u.mst.dmg_vs_low && t.hp / t.b.mhp < (u.mst.dmg_vs_low.v2 || 0.4)) { mult += u.mst.dmg_vs_low.v; if (sk.vfx === 'tbit') e.xm = 1 } /* 致命要害 */
            var x = dmgOnce(u, t, hP, sk, { mult: mult, extraCrit: xc, sureCrit: sc, resPierce: bonus.res_pierce ? num(bonus.res_pierce.value) : 0, redPierce: bonus.red_pierce ? num(bonus.red_pierce.value) : 0, resIgnore: !!bonus.res_ignore, resCut: bonus.res_pierce ? num(bonus.res_pierce.value) : bonus.res_cut ? num(bonus.res_cut.value) /* 獅子凱歌：只扣正的抗性、最低到 0 */ : 0, hitAdd: pvT ? 0.1 : 0, cdAdd: xcd + (bonus.cd_low_hp && t.hp / t.b.mhp < (num(bonus.cd_low_hp.condition) || 0.5) ? num(bonus.cd_low_hp.value) : 0) + (gspN ? gspN * (String(bonus.guard_spend.value || '0.2/0.15/0.5').split('/').map(Number)[2] + (u.mst && u.mst.guard_edge ? u.mst.guard_edge.v2 : 0)) : 0) }); /* res_pierce：計算時視為目標屬性抗性少 value（極光女神之寬恕） */
            var rec = perT[t.i + t.side];
            if (x.void) { rec.hs.push('無效'); numAdd(t, 0, 'void', { h: h }); return }
            if (x.miss) { rec.hs.push('閃開'); numAdd(t, 0, 'miss', { h: h }); return }
            if (x.blocked) { rec.hs.push('擋下'); numAdd(t, 0, 'block', { h: h }); reactPost(t, u, x.re, e); return }
            /* 聖堂守勢（hit_block）：每一段傷害碎一面盾、整下擋掉；盾碎完狀態就結束（持續傷害不走這裡，照扣） */
            var hbS = x.amt > 0 ? t.st.filter(function (q) { return !q.paused && q.hb > 0 })[0] : null;
            if (hbS) { hbS.hb--; rec.hs.push('擋下'); numAdd(t, 0, 'block', { h: h }); (e.hbk = e.hbk || []).push([t.side, t.i, h || 0]); if (hbS.hb <= 0) t.st = t.st.filter(function (q) { return q !== hbS }); return }
            rec.ok = true;
            /* 跳字：主屬性 = 倍率最高的那一段（混合傷害只跳一個總數） */
            var mp0 = hP.reduce(function (a, b) { return b.r > a.r ? b : a }, hP[0] || { d: 'p', e: '' });
            NC = { el: mp0.e || '', dt: mp0.d, c: x.crit, h: h };
            if (x.amt > 0 && t.side !== u.side) { var ob8 = obsOf(t); if (ob8) { var obv = (ob8.rows.filter(function (q) { return q.k === 'obsidian' })[0] || {}).v || 0.2; x.amt = Math.max(1, Math.round(x.amt * (1 - obv))); obsUse(t, ob8); (e._x = e._x || []).push(t.name + ' 的「' + ob8.n + '」減輕傷害（剩 ' + Math.max(0, ob8.obs) + ' 顆）') } } /* 黑曜七星：每受一次傷害消耗一顆，該次傷害 −20% */
            var real = x.amt ? hurt(t, x.amt, u) : 0;
            if (bonus.old_pain && x.amt && t._hP > 0 && t.hp > 0) { var opv = Math.max(1, Math.round(Math.min(t._hP * (num(bonus.old_pain.value) || 0.5), t.b.mhp * (num(bonus.old_pain.condition) || 0.2)))); NC = { el: 'dark', dt: 'm', h: h + 1 }; var opr = hurt(t, opv, u, true); real += opr; (e._x = e._x || []).push('舊傷裂開 ' + opr) } /* 舊痛重演：上一回合受傷的一部分再來一次 */
            totalDmg += real; if (x.crit) anyCrit = true;
            if (real > 0 && !u.dead && t.side !== u.side) bstOnHurt(t, u, real, e);
            if (u.tsF === 'poi' && real > 0 && !t.dead && t.side !== u.side) { var tsp = e._tsp = e._tsp || []; applyStatus(u, t, (u.tsS && u.tsS.st) || '土蜘蛛毒', parseInt(u.tsS && u.tsS.turns, 10) || 2, 1, tsp.indexOf(t) < 0 ? e : null); if (tsp.indexOf(t) < 0) tsp.push(t) } /* 毒遁：攻擊必定附加土蜘蛛毒 */
            if (real > 0 && !t.dead) u.special.forEach(function (s) { if (s.k === 'apply_status' && s.tr === 'hit_dealt' && RND() < s.ch) applyStatus(u, t, s.st, s.turns, 1, e) }); /* 焰軀：每次打出傷害，對那個目標各自擲機率 */
            /* 武器淬毒：該次傷害的一定比例，額外的屬性傷害 */
            /* 職業精通：光明（追加主傷害一定比例的光明傷害）、獵人印記（機率讓目標識破） */
            if (u.mst && u.mst.light_add && real > 0 && !t.dead) { var lx = Math.round(real * u.mst.light_add.v * (1 - Math.min(resOf(t, 'light'), 0.9))); if (lx > 0) { NC = { el: 'light', dt: 'm', h: h }; var lr = hurt(t, lx, u); real += lr; totalDmg += lr } }
            if (u.mst && u.mst.mark_on_hit && u.mst.mark_on_hit.st && real > 0 && !t.dead && RND() < u.mst.mark_on_hit.ch) applyStatus(u, t, u.mst.mark_on_hit.st, u.mst.mark_on_hit.turns, 1, e);
            u.special.forEach(function (s) { if (s.k === 'extra_dmg' && real > 0 && !t.dead) { var ex = Math.round(real * s.v * (1 - Math.min(resOf(t, s.el), 0.9))); if (ex > 0) { NC = { el: s.el, dt: 'm', h: h }; real += hurt(t, ex, u); totalDmg += ex } } });
            /* 元素符文：主傷害（減傷後實際傷害）的 30% 屬性傷害，類型跟著技能（物理／魔法／混合），再吃該元素抗性；
               數字現在就算好，等這一招結束後才獨立一行結算、演出，並附加該符文的狀態 */
            var elx = 0, dtp = (sk.parts.some(function (x) { return x.d === 'p' }) ? 'p' : '') + (sk.parts.some(function (x) { return x.d === 'm' }) ? 'm' : '');
            [['rune01', 'fire'], ['rune02', 'frost'], ['rune03', 'lightning'], ['rune04', 'wind']].forEach(function (q) { if (u.runes.indexOf(q[0]) >= 0 && real > 0) { var ex = Math.round(real * RV(D, q[0], 0, 0.3, u) * (1 - Math.min(resOf(t, q[1]), 0.9))); if (ex > 0) { elx += ex; totalDmg += ex; (e._rn = e._rn || []).push({ rid: q[0], elx: 1, el: q[1], dt: dtp, u: u, t: t, amt: ex }) } } });
            if (u.runes.indexOf('rune12') >= 0 && debuffs(t).length && real > 0) { var cr = Math.round((real + elx) * RV(D, 'rune12', 0, 0.5, u)); NC = { tr: 1, h: h }; real += hurt(t, cr, u); totalDmg += cr }
            rec.hs.push((x.crit ? '暴擊 ' : '') + real + (x.absorbed ? '（吸收 ' + x.absorbed + '）' : ''));
            /* 水之幽暗：每次暴擊，對隨機一名敵人造成物攻、魔攻較高者 200% 的黑暗魔法傷害（不再暴擊、不連鎖） */
            if (x.crit && u.runes.indexOf('rune25') >= 0 && (e._w25 = e._w25 || []).indexOf(t) < 0) { e._w25.push(t); /* 同一招對同一個目標暴擊多次，水之幽暗只觸發一次 */ var fs = foes(u).filter(function (q) { return !banished(q) }); if (fs.length) { var wt = pickOne(fs), wa = Math.round(Math.max(stat(u, 'patk'), stat(u, 'matk')) * RV(D, 'rune25', 0, 2, u) * (1 + stat(u, 'mdmg')) * (1 - Math.min(stat(wt, 'mred'), 0.9)) * (1 - Math.min(resOf(wt, 'dark'), 0.9))); wa = Math.max(1, wa); totalDmg += wa;
              rq(e, 'rune25', function (r) { if (wt.dead || u.dead) return false; NC = { el: 'dark', dt: 'm' }; var wr = hurt(wt, wa, u); addStat(r, u, 'dmg', wr, '水之幽暗'); addStat(r, wt, 'taken', wr, u.name + ' 水之幽暗'); r.txt = u.name + ' 的「水之幽暗」：' + wt.name + ' 受到 ' + wr + ' 黑暗傷害'; fxOn(r, 'drown', u, [wt]); checkDeath(wt, r) }) } }
            addStat(e, u, 'dmg', real, sk.n); addStat(e, t, 'taken', real, u.name + ' ' + sk.n);
            /* 擴散（skill_effect 的 bonus / splash）：其他敵方各受到主目標「減傷前」傷害的 value 倍，再吃各自的減傷；
               跟著主目標的暴擊，主目標閃開就不擴散；擴散本身不能閃避、不觸發反應與符文 */
            if (bonus.splash && x.amt > 0) {
              var spP = sk.parts[0] && sk.parts[0].d === 'm', spBase = x.amt / Math.max(0.1, (1 - Math.min(stat(t, spP ? 'mred' : 'pred'), 0.9)) * (1 - Math.min(resOf(t, ''), 0.9)));
              foes(u).filter(function (q) { return q !== t && !q.dead && !banished(q) }).forEach(function (q) {
                var sa = Math.max(1, Math.round(spBase * num(bonus.splash.value) * (1 - Math.min(stat(q, spP ? 'mred' : 'pred'), 0.9)) * (1 - Math.min(resOf(q, ''), 0.9))));
                NC = { el: mp0.e || '', dt: mp0.d, c: x.crit, h: h, spl: 1 }; var sr = hurt(q, sa, u); totalDmg += sr; addStat(e, u, 'dmg', sr, sk.n + '（擴散）'); addStat(e, q, 'taken', sr, u.name + ' ' + sk.n + '（擴散）');
                (e._x = e._x || []).push('擴散 → ' + q.name + ' ' + sr); (e.spl = e.spl || []).push([q.side, q.i]); down(q); checkDeath(q, e);
              });
            }
            /* 焚身火焰（怪物被動 burn_splash）：單體攻擊每一下命中，其他敵人各受到「減傷前」傷害 ×v 的屬性傷害，再吃各自的減傷、抗性；濺射不能閃避、不觸發反應 */
            if (x.amt > 0 && sk.t === 'enemy_single' && u.special) u.special.forEach(function (bs) { if (bs.k !== 'burn_splash') return;
              var bM = (bs.dt || 'm') === 'm', bBase = x.amt / Math.max(0.1, (1 - Math.min(stat(t, hasMag(sk) ? 'mred' : 'pred'), 0.9)) * (1 - Math.min(resOf(t, mp0.e || ''), 0.9))), bnm = D.SK[bs.id] ? D.SK[bs.id].n : '焚身火焰';
              foes(u).filter(function (q) { return q !== t && !q.dead && !banished(q) }).forEach(function (q) {
                var ba = Math.max(1, Math.round(bBase * bs.v * (1 - Math.min(stat(q, bM ? 'mred' : 'pred'), 0.9)) * (1 - Math.min(resOf(q, bs.el || ''), 0.9))));
                NC = { el: bs.el || '', dt: bM ? 'm' : 'p', h: h, spl: 1 }; var br = hurt(q, ba, u); totalDmg += br; addStat(e, u, 'dmg', br, bnm); addStat(e, q, 'taken', br, u.name + ' ' + bnm);
                (e._x = e._x || []).push(bnm + ' → ' + q.name + ' ' + br); (e.bspl = e.bspl || []).push([q.side, q.i]); down(q); checkDeath(q, e) }) });
            /* 荊棘之皇冠：排進反應佇列，敵人整招結束後才反彈（腳下荊棘光環） */
            /* 霜甲：被打就用施加者的魔攻反擊冰霜魔法傷害（吃攻擊者的魔法減傷、冰霜抗性；施加者倒下就不反擊） */
            t.st.forEach(function (s) { if (s.paused || !s.src || s.src.dead || s.src.undead || !real || u.dead) return; s.rows.forEach(function (r) { if (r.k !== 'frost_thorn' && r.k !== 'fire_thorn') return; var fT = r.k === 'fire_thorn' /* 焰甲：照施放者物攻算、火焰物理 */, fa = Math.round(stat(s.src, fT ? 'patk' : 'matk') * r.v * (1 - Math.min(stat(u, fT ? 'pred' : 'mred'), 0.9)) * (1 - Math.min(resOf(u, fT ? 'fire' : 'frost'), 0.9))); if (fa > 0) (e._th = e._th || []).push({ d: t, a: u, amt: fa, fr: s.n, fire: fT }) }) });
            if (t.runes && t.runes.indexOf('rune11') >= 0 && real > 0 && !u.dead) (e._th = e._th || []).push({ d: t, a: u, amt: Math.round(real * RV(D, 'rune11', 0, 0.5, t)) });
            /* 震撼（怪物被動 thorns）：被物理攻擊打中時，以自己物攻 value 倍的真實傷害反彈；同一招只反彈一次（整招結束後才反彈） */
            if (t.special && real > 0 && !u.dead && t.side !== u.side && sk.parts.some(function (q) { return q.d === 'p' })) t.special.forEach(function (sp) { if (sp.k === 'thorns') { var tnm = D.SK[sp.id] ? D.SK[sp.id].n : '震撼'; e._th = e._th || []; if (!e._th.some(function (z) { return z.d === t && z.a === u && z.nm === tnm })) e._th.push({ d: t, a: u, amt: Math.round(stat(t, 'patk') * sp.v), nm: tnm }) } });
            /* 異形酸血：被任何攻擊打中（每一招只濺一次），對攻擊者濺出自身物攻 ×v 的屬性物理傷害，並疊一層酸蝕；整招結束後才結算 */
            if (t.special && real > 0 && !u.dead && t.side !== u.side) t.special.forEach(function (sp) { if (sp.k !== 'acid_blood') return; var anm = D.SK[sp.id] ? D.SK[sp.id].n : '異形酸血'; e._th = e._th || []; if (e._th.some(function (z) { return z.d === t && z.a === u && z.nm === anm })) return;
              var aM = sp.dt === 'm', aa = Math.max(1, Math.round(stat(t, aM ? 'matk' : 'patk') * sp.v * (1 - Math.min(stat(u, aM ? 'mred' : 'pred'), 0.9)) * (1 - Math.min(resOf(u, sp.el || ''), 0.9)))); e._th.push({ d: t, a: u, amt: aa, nm: anm, el: sp.el, st: sp.st, turns: sp.turns, acid: 1 }) });
            /* 被打中時觸發的被動（輝煌龍的神恩寵兒：機率讓攻擊者陷入魅惑） */
            if (t.special && real > 0 && !t.dead && t.side !== u.side) t.special.forEach(function (sp) { if (sp.k === 'hurt_stack' && sp.tr === 'hit_taken') { var mx0 = parseInt(sp.cond, 10) || 5; if ((t.hstk | 0) < mx0) { t.hstk = (t.hstk | 0) + 1; t.hstkV = sp.v; (e._x = e._x || []).push(t.name + ' 的「' + (D.SK[sp.id] ? D.SK[sp.id].n : '苦修') + '」' + t.hstk + ' 層') } } }); /* 苦修：每受一次傷害物攻 +v，最多 condition 層 */
            if (t.special && real > 0 && !u.dead && t.side !== u.side) t.special.forEach(function (sp) { if (sp.k === 'apply_status' && sp.tr === 'hit_taken' && sp.tg !== 'self' && sp.cond !== 'melee' && !u.dead && (!sp.dt || (sp.dt === 'm') === hasMag(sk)) /* dmg_type = p：只有物理攻擊會觸發（腐化鐵甲） */ && RND() < sp.ch && applyStatus(t, u, sp.st, sp.turns, 1, null)) { (e._x = e._x || []).push(t.name + ' 的「' + (D.SK[sp.id] ? D.SK[sp.id].n : '被動') + '」讓 ' + u.name + ' 陷入「' + sp.st + '」'); (e.dringA = e.dringA || []).push([u.side, u.i]) } });
            if (t.special && real > 0 && !u.dead && t.side !== u.side && !hasMag(sk) && !u.owner /* 幻獸不會染病 */ && u.weapon !== '弓' && u.weapon !== '杖' && u.weapon !== '書') t.special.forEach(function (sp) { if (sp.k !== 'apply_status' || sp.cond !== 'melee') return; var fq = e._fpq = e._fpq || []; if (fq.indexOf(t) >= 0) return; fq.push(t); if (RND() < sp.ch && !u.st.some(function (q) { return q.n === sp.st }) && applyStatus(t, u, sp.st, sp.turns, 1, null)) { (e._x = e._x || []).push(t.name + ' 的「' + (D.SK[sp.id] ? D.SK[sp.id].n : '被動') + '」讓 ' + u.name + ' 染上「' + sp.st + '」'); (e.fpq = e.fpq || []).push([t.i, u.i]) } }); /* 瘟疫之軀：近戰打中才會染病，一招只判定一次 */
            if (t.special && real > 0 && !t.dead && t.side !== u.side) t.special.forEach(function (sp) { if (sp.k === 'apply_status' && sp.tr === 'hit_taken' && sp.tg === 'self' && RND() < sp.ch && applyStatus(t, t, sp.st, sp.turns, 1, null)) (e._x = e._x || []).push(t.name + ' 的「' + (D.SK[sp.id] ? D.SK[sp.id].n : '被動') + '」：獲得「' + sp.st + '」') }); /* 風靈榮甲：被打中時機率給自己上狀態 */
            if (t.runes && t.runes.indexOf('rune23') >= 0 && real > 0 && !u.dead && RND() < RV(D, 'rune23', 0, 0.2, t)) (function (t, u) { rq(e, 'rune23', function (r) { if (t.dead || u.dead || !applyStatus(t, u, '石化', RV(D, 'rune23', 1, 5, t), 1, null)) return false; r.txt = t.name + ' 的「石之正義」：' + u.name + ' 被石化 ' + RV(D, 'rune23', 1, 5, t) + ' 回合'; fxOn(r, 'stone', t, [u]) }) })(t, u);
            if (u.runes.indexOf('rune13') >= 0 && real > 0 && RND() < RV(D, 'rune13', 0, 0.3, u)) { var dbs = Object.keys(D.STS).filter(function (n) { return D.STS[n].pol === 'debuff' && n !== '黑血' && !D.STS[n].rows.some(function (r) { return r.k === 'banish' || r.k === 'charm' || r.k === 'petrify' || r.k === 'swallow' || r.k === 'display' /* 只用來顯示的（型態靈氣） */ || r.k === 'heal_flip' || r.k === 'exe_mark' || r.k === 'plague' || r.k === 'maggot' || r.k === 'nightmare' || r.k === 'mad' || r.k === 'regret' || r.k === 'shade' || r.k === 'forget' /* 深淵魔殿怪物專用的 */ }) }); var dn = pickOne(dbs); (function (t) { rq(e, 'rune13', function (r) { if (t.dead || !applyStatus(u, t, dn, RV(D, 'rune13', 1, 3, u), 1, null)) return false; r.txt = u.name + ' 的「夢靨之預兆」：' + t.name + ' 陷入「' + dn + '」' + RV(D, 'rune13', 1, 3, u) + ' 回合'; fxOn(r, 'nm', u, [t]) }) })(t) }
            /* 每一下附加的狀態 */
            /* 奪取 SP（屍爪）：命中後擲 apply_chance，成功就讓被打的我方角色少 value 點 SP（最低 0） */
            effs.forEach(function (r) { if (r.effect_kind !== 'sp_drain' || !SPM || t.side !== 'p' || t.dead || (t.sp | 0) <= 0) return; var ch = String(r.apply_chance || '').trim() === '' ? 1 : num(r.apply_chance); if (RND() >= ch) return;
              var lost = Math.min(t.sp | 0, Math.max(1, num(r.value) || 1)); t.sp = (t.sp | 0) - lost; numAdd(t, -lost, 'sp', { h: h }); (e.spd = e.spd || []).push(t.i); (e._spk = e._spk || []).push(t.name + ' 被奪走 ' + lost + ' SP') });
            effs.forEach(function (r) { if (r.effect_kind === 'status' && r.condition === 'per_hit' && !t.dead) applyStatus(u, t, r.status_name, r.turns, r.apply_chance, null) });
            effs.forEach(function (r) { if (r.effect_kind === 'status' && r.condition === 'per_hit_el' && !t.dead && real > 0 && ELST[hEl]) applyStatus(u, t, ELST[hEl], r.turns, r.apply_chance, e) }); /* 混沌風暴：每一下照這一下的屬性附加狀態 */
            /* 即死（死之敕命）：每次命中判定，對首領無效；倒下時照常可以被先祖之鄉、神恩救回 */
            if (!t.dead && t.hp > 0 && !t.boss && real > 0) effs.forEach(function (r) { if (r.effect_kind === 'instakill' && !t.dead && t.hp > 0 && (!/^hp_below:/.test(r.condition || '') || t.hp / t.b.mhp < parseFloat(r.condition.slice(9))) /* 虛空裂界：生命低於 30% 才判定 */ && RND() < (num(r.apply_chance) || 0)) { t.hp = 0; if (/^hp_below:/.test(r.condition || '')) { (e.vexe = e.vexe || []).push(t.i); (e._x = e._x || []).push(t.name + ' 已被虛空吞噬') } else (e._x = e._x || []).push(t.name + ' 被「' + sk.n + '」即死') } });
            reactPost(t, u, x.re, e);
            down(t); checkDeath(t, e);
          });
        }
        if (abS) delete u._aby; if (abS && order.some(function (t) { return perT[t.i + t.side].ok })) { removeStatus(u, abS); (e._x = e._x || []).push('用掉「' + abS.n + '」'); e.abyU = 1 }
        if (orbSk) { var hadB = u._ebst; delete u._ebst; var useO = [], newO = [];
          Object.keys(elSeen).forEach(function (el) { if (hadB[el] != null) { var os = u.st.filter(function (q) { return q.n === ORB[el] })[0]; if (os) { removeStatus(u, os); useO.push(ORB[el]) } } else if (u.special.some(function (x) { return x.k === 'elem_orb' }) && !u.dead && applyStatus(u, u, ORB[el], 6, 1, null)) newO.push(ORB[el]) });
          if (useO.length) (e._x = e._x || []).push('消耗' + useO.map(function (n) { return '「' + n + '」' }).join('')); if (newO.length) (e._x = e._x || []).push('獲得' + newO.map(function (n) { return '「' + n + '」' }).join('')); e.orbU = useO; e.orbN = newO }
        huntPost(u, order.filter(function (t) { return perT[t.i + t.side].ok && t.side !== u.side }), preM, anyCrit, e);
        cancerPost(u, sk, order.filter(function (t) { return perT[t.i + t.side].ok && t.side !== u.side }), e);
        if (hS) { delete u._holy; if (order.some(function (t) { return perT[t.i + t.side].ok })) { removeStatus(u, hS); (e._x = e._x || []).push('用掉聖光 ' + (hS.stk || 1) + ' 層') } } /* 聖光蓄能：打中就全部用掉 */
        /* 律令：極光：傷害之後替我方全體回血（魔攻 × value，吃治療加成、會爆擊） */
        effs.forEach(function (r) { if (r.effect_kind !== 'cleanse' || r.target !== 'ally_all' || u.dead) return; var cl = 0; friends(u).forEach(function (f) { var d = debuffs(f).filter(function (q) { return !q.swal && !q.banish && !q.rows.some(function (x) { return x.k === 'no_dispel' }) }); d.forEach(function (q) { f.st.splice(f.st.indexOf(q), 1) }); cl += d.length }); if (cl) (e._x = e._x || []).push('我方全體負面狀態解除') }); /* 傷害技能也能驅散我方全體（王家安魂曲） */
        effs.forEach(function (r) { if (r.effect_kind !== 'heal' || r.target !== 'ally_all' || u.dead) return; var hl2 = []; friends(u).forEach(function (f) { var c = RND() < stat(u, 'crit'), v = stat(u, 'matk') * num(r.value) * (1 + u.b.heal) * (c ? 1 + stat(u, 'cdmg') : 1); NC = { c: c }; var g = skHeal(u, f, v, e); addStat(e, u, 'heal', g, sk.n); if (g) hl2.push(f.name + (c ? ' 暴擊！' : ' ') + g) }); if (hl2.length) (e._x = e._x || []).push('恢復 ' + hl2.join('、')); e.hl = friends(u).filter(function (f) { return f.side === 'p' }).map(function (f) { return f.i }) });
        if (u.side === 'm' && sk.t === 'enemy_all' && !charmed) P.forEach(function (o) { if (!o.dead && o.prism) prismTake(u, sk, o, e, sk.hits || 1, !!bonus.split_parts) }); /* 全體攻擊也打到真理稜鏡 */
        e.tg = order.filter(function (t) { return t.side === 'm' }).map(function (t) { return t.i });
        e.tgP = order.filter(function (t) { return t.side === 'p' }).map(function (t) { return t.i });
        e.hitsN = hitList.length; e.tgh = each || rt ? hitList.filter(function (t) { return t.side === 'm' }).map(function (t) { return t.i }) : null; e.tghP = each || rt ? hitList.filter(function (t) { return t.side === 'p' }).map(function (t) { return t.i }) : null;
        e._dealt = (e._dealt || 0) + totalDmg;
        e.txt += ' → ' + order.map(function (t) { var hs = perT[t.i + t.side].hs, tn = perT[t.i + t.side].nm || t.name; return H > 1 ? tn + ' 受到 ' + hs.join('、') + ' 傷害' : (hs[0] === '閃開' ? tn + ' 閃開了' : hs[0] === '擋下' ? tn + ' 擋下了' : hs[0] === '無效' ? tn + ' 不受影響' : tn + (/^暴擊/.test(hs[0]) ? ' 暴擊！受到 ' + hs[0].slice(3) : ' 受到 ' + hs[0]) + ' 傷害') }).join('，');
        if (e._x) { e.txt += '（' + e._x.join('，') + '）'; delete e._x }
        /* 吸血 */
        var ls = sv(u, 'lifesteal') + auraVal(u, 'lifesteal') + (u.runes.indexOf('rune10') >= 0 ? RV(D, 'rune10', 0, 0.25, u) : 0); u.special.forEach(function (s) { if (s.k === 'lifesteal') ls += s.v }); if (bonus.lifesteal) ls += num(bonus.lifesteal.value); if (bonus.night_drain && e.xm) ls += num(bonus.night_drain.value) || 0.5; /* 啃食恐懼：咬中噩夢中的人 */ /* 單一技能自帶吸血（噬咬） */
        if (ls > 0 && totalDmg > 0 && !u.dead) { NC = { ls: 1 }; var g = heal(u, u.owner || u, totalDmg * ls, null, true); if (g) { e.txt += '，吸收 ' + g + ' 生命'; addStat(e, u, 'heal', g, '吸血'); e.ls = 1 /* 畫面：血氣從被打的人流回攻擊者 */ } }
        /* 悔恨：造成傷害時自己也受到一部分（每次行動最多扣最大生命的 10%，最少留 1 滴） */
        if (u.side === 'p' && totalDmg > 0 && !u.dead && has(u, 'regret')) { if (u._rgA !== ACTN) { u._rgA = ACTN; u._rgV = 0 } var rgv = Math.round(Math.min(totalDmg * sv(u, 'regret'), u.b.mhp * 0.1 - u._rgV, Math.ceil(u.hp) - 1));
          if (rgv > 0) { u._rgV += rgv; u.hp -= rgv; u._hR = (u._hR || 0) + rgv; numAdd(u, rgv, 'd', { el: 'dark', dt: 'm' }); addStat(e, u, 'taken', rgv, '悔恨'); e.rgr = u.i; (e._x = e._x || []).push(u.name + ' 因「悔恨」受到 ' + rgv + ' 傷害') } }
        /* 搶走增益：變成自己的，回合照剩下的算 */
        effs.forEach(function (r) { if (r.effect_kind !== 'steal_buff' || u.dead) return; e.jst = 0; order.forEach(function (t) { if (t.dead || t.side === u.side || !perT[t.i + t.side].ok) return; var bf = stealable(t); if (!bf.length) return; var q = pickOne(bf); removeStatus(t, q); u.st = u.st.filter(function (z) { return z.n !== q.n }); q.src = u; q.fresh = true; u.st.push(q); e.jst = 1; (e._x = e._x || []).push('搶走 ' + t.name + ' 的「' + q.n + '」') }) });
        /* 貪戀：寵兒造成的傷害，一部分變成慾孽貴婦的生命 */
        var ptS = totalDmg > 0 ? u.st.filter(function (q) { return q.pet && !q.paused && q.src && !q.src.dead })[0] : null, grd = ptS ? (ptS.src.special || []).filter(function (q) { return q.k === 'greed' })[0] : null;
        if (grd) { NC = { ls: 1 }; var gg = heal(ptS.src, ptS.src, totalDmg * (grd.v || 0.2), null, true); NC = null; if (gg) { e.txt += '，' + ptS.src.name + ' 的「' + (D.SK[grd.id] ? D.SK[grd.id].n : '貪戀') + '」恢復 ' + gg; (e.petl = e.petl || []).push([ptS.src.i, u.i]) } }
        /* 熊之力量：濺射 */
        if (u.runes.indexOf('rune22') >= 0 && totalDmg > 0) { var bAmt = Math.round(totalDmg * RV(D, 'rune22', 0, 0.3, u));
          rq(e, 'rune22', function (r) { var hitT = []; foes(u).forEach(function (t) { if (banished(t)) return; var sp = hurt(t, bAmt, u); addStat(r, u, 'dmg', sp, '熊之力量'); addStat(r, t, 'taken', sp, u.name + ' 熊之力量'); if (sp > 0) hitT.push(t); checkDeath(t, r) }); if (!hitT.length) return false; r.txt = u.name + ' 的「熊之力量」：' + hitT.length + ' 個敵人各受到 ' + bAmt + ' 真實傷害'; fxOn(r, 'bear', u, hitT) }) }
        /* 舞台魅力等「攻擊時」觸發 */
        u.special.forEach(function (s) { if (s.k === 'apply_status' && s.tr === 'attack' && order.length && RND() < s.ch) { var cand = order.filter(function (t) { return !t.dead && !(s.cond === 'not_boss' && t.boss) && t.side !== u.side }); if (cand.length) applyStatus(u, pickOne(cand), s.st, s.turns, 1, e) } });
        /* 一般狀態（每個目標擲一次） */
        effs.forEach(function (r) {
          if (r.effect_kind !== 'status' || r.condition === 'per_hit' || r.condition === 'per_hit_el' || r.condition === 'before') return;
          var sn = r.status_name; if (u.owner && /^phys:/.test(r.condition || '') && !u.hiM) sn = String(r.condition).slice(5); /* 幻獸：物攻較高時換成物理版的狀態（森羅角擊的猛毒） */
          if (r.target === 'self') { var su = u.owner || u; applyStatus(su, su, sn, r.turns, r.apply_chance, e) }/* 幻獸的招：加在主人身上 */
          else if (r.target === 'ally_all') friends(u).forEach(function (f) { applyStatus(u, f, sn, r.turns, r.apply_chance, e) }); /* 傷害技順便替自己全隊上增益（神聖輝煌） */
          else order.forEach(function (t) { if (!t.dead && perT[t.i + t.side].ok && t.side !== u.side && !(e._wcb && e._wcb.indexOf(t) >= 0) && !(r.condition === 'not_boss' && t.boss)) applyStatus(u, t, sn, r.condition === 'boss_half' && t.boss ? Math.max(1, Math.floor((parseInt(r.turns, 10) || 1) / 2)) : r.turns, /^boss_ch/.test(r.condition || '') && t.boss ? String(num(r.condition.slice(7)) * (D.STS[sn] && D.STS[sn].rows.some(function (q) { return CONTROL[q.k] }) ? 2 : 1)) /* boss_ch0.2：對王的機率另外指定（控制類照規則會再減半，所以先乘 2） */ : r.apply_chance, e) }); /* boss_half：對王回合減半（冰川尖刺） */
        });
        /* 劍聖：命中的敵人各刻一道劍痕（擴散打到的也算）；無想天華繚亂：引爆全場自己的劍痕（有就視為 3 道） */
        if (bonus.scar) { var scT = order.filter(function (t) { return !t.dead && perT[t.i + t.side].ok && t.side !== u.side }); (e.spl || []).forEach(function (q) { var t = (q[0] === 'm' ? M : P)[q[1]]; if (t && scT.indexOf(t) < 0) scT.push(t) }); scT.forEach(function (t) { scarAdd(u, t) }) }
        if (bonus.scar_detonate_all) { var dO = [], dT = []; e.scar0 = M.map(scarTot); /* 引爆前的劍痕數（畫面在引爆前照這個畫） */ foes(u).forEach(function (t) { if (t.dead || t.hp <= 0 || banished(t) || scarN(t, u) <= 0) return; scarOf(t, u).n = 0; /* 無想天華繚亂：同一招裡直接引爆（數字跟著演出的引爆時間跳，h = 段數） */
            var x = dmgOnce(u, t, [{ d: 'p', e: '', r: 1.5 }], D.SK.scar_burst, { sure: true, noReact: true }); if (x.void) return; NC = { el: '', dt: 'p', c: x.crit, h: tg.indexOf(t) >= 0 ? H : H + 1 }; var rl = x.amt ? hurt(t, x.amt, u) : 0; /* 目標先炸（h = 段數），其他敵人等演出完再炸（h = 段數 + 1） */
            addStat(e, u, 'dmg', rl, '劍痕爆發'); addStat(e, t, 'taken', rl, u.name + ' 劍痕爆發'); dO.push(t.name + (x.crit ? ' 暴擊！' : ' ') + rl); if (t.side === 'm') dT.push(t.i); down(t); checkDeath(t, e) });
          if (dO.length) { e.scd = dT; (e._x = e._x || []).push('劍痕全數引爆 → ' + dO.join('、')); var ms9 = u.mst && u.mst.scar_soul; if (ms9 && ms9.st && !u.dead) applyStatus(u, u, ms9.st, ms9.turns || 2, 1, e) } }
        /* 霜刃術：攻擊時每個被打中的目標各擲一次凍結 */
        var fzv = sv(u, 'freeze_on_hit'); if (fzv > 0) order.forEach(function (t) { if (!t.dead && perT[t.i + t.side].ok && t.side !== u.side) applyStatus(u, t, '凍結', 1, fzv, e) });
        /* 驅散敵人的增益（翠光破邪全部、晨曦星雨 1 個） */
        effs.forEach(function (r) { if (r.effect_kind !== 'dispel') return; var dn = num(r.value) || 99;
          order.forEach(function (t) { if (t.dead || !perT[t.i + t.side].ok || t.side === u.side) return; var bf = t.st.filter(function (q) { return q.pol === 'buff' && !q.rows.some(function (r) { return r.k === 'no_dispel' }) && !q.paused && !q.banish && !q.swal && !q.air }).sort(function () { return RND() - 0.5 }).slice(0, dn);
            bf.forEach(function (q) { removeStatus(t, q) }); if (bf.length) (e._dsp = e._dsp || []).push('驅散 ' + t.name + ' 的' + bf.map(function (q) { return '「' + q.n + '」' }).join('')) }) });
        if (e._dsp) { e.txt += '，' + e._dsp.join('，'); delete e._dsp }
        /* 龍蛇亂舞：每咬中一個不同的敵人，主人 SP +1 */
        effs.forEach(function (r) { if (r.effect_kind !== 'sp_per_target' || !SPM) return; var o = u.owner || u; if (o.side !== 'p') return; var n1 = order.filter(function (t) { return t.side !== u.side && perT[t.i + t.side].ok }).length * (num(r.value) || 1), s1 = o.sp | 0; o.sp = Math.min(SPMAX, s1 + n1); if (o.sp > s1) { numAdd(o, o.sp - s1, 'sp'); e.txt += '，' + o.name + ' SP +' + (o.sp - s1) } });
        /* 星夜掠奪：偷走目標的攻擊力（目標較高的攻擊力 × value，最多主人較高攻擊力 × condition）加到主人身上 */
        effs.forEach(function (r) { if (r.effect_kind !== 'steal_atk') return; var o = u.owner || u, t = order.filter(function (q) { return !q.dead && q.side !== u.side && perT[q.i + q.side].ok })[0]; if (!t || o.dead) return;
          var ohi = Math.max(stat(o, 'patk'), stat(o, 'matk')) - sv(o, 'atk_flat'), amt = Math.round(Math.min(Math.max(stat(t, 'patk'), stat(t, 'matk')) * num(r.value), ohi * (num(r.condition) || 0.2))); if (amt <= 0) return;
          if (applyStatus(o, o, r.status_name, r.turns || 3, 1, e)) o.st.forEach(function (q) { if (q.n === r.status_name) q.rows.forEach(function (x) { if (x.k === 'atk_flat') x.v = amt }) }); e.txt += '，偷走 ' + amt + ' 攻擊力' });
      } else if (sk.ty === 'heal' && sk.t === 'ally_dead') {
        /* 復生術：復活一名陣亡隊友，恢復最大生命 × part1_ratio */
        tg.forEach(function (t) { if (!t.dead) return; u._didHeal = 1; t.dead = false; t.undead = null; revive(t, sk.parts[0] ? sk.parts[0].r : (num(sk.raw && sk.raw.part1_ratio) || 0.25) /* 幻獸森靈輝光只填比例沒填傷害類型 */, sk.n, null); e.txt += '，' + t.name + ' 復活了（' + t.hp + ' 生命）'; (e.rev = e.rev || []).push([t.side, t.i]) });
        e.hp = hpSnap();
      } else if (sk.ty === 'heal') {
        if (sk.t === 'ally_any') tg.forEach(function (t) { if (!t.dead) return; t.dead = false; t.undead = null; revive(t, num(sk.raw && sk.raw.part2_ratio) || 0.25, sk.n, null); e.txt += '，' + t.name + ' 復活了（' + t.hp + ' 生命）'; (e.rev = e.rev || []).push([t.side, t.i]) }); /* 白樺之命：倒下的先復活，再照常補血 */
        var amtList = [], tot = 0, cal = 0;
        if (bonus.bounce) { /* 律令：恩澤：治療鍊在我方隨機彈跳，每下補一次、解除最新的一個負面（不能驅散的跳過） */ var bseq = [], bN = num(bonus.bounce.value) || 6, base0 = sk.parts[0] ? sk.parts[0].r : 0.3;
          for (var bq = 0; bq < bN; bq++) { var al = friends(u).filter(function (x) { return !x.dead && !banished(x) }); if (!al.length) break; var bt = pickOne(al); bseq.push(bt.i); var c0 = RND() < stat(u, 'crit'), v0 = stat(u, 'matk') * base0 * (1 + u.b.heal) * (c0 ? 1 + stat(u, 'cdmg') : 1); NC = { c: c0, h: bq }; cal += healCalc(bt, v0); var g0 = skHeal(u, bt, v0, e); tot += g0; addStat(e, u, 'heal', g0, sk.n);
            var dd = debuffs(bt).filter(function (q) { return !q.swal && !q.banish && !q.rows.some(function (r) { return r.k === 'no_dispel' }) }); var cl = dd.length ? dd[dd.length - 1] : null; if (cl) removeStatus(bt, cl); amtList.push(bt.name + (c0 ? ' 暴擊！' : ' ') + '恢復 ' + g0 + (cl ? '、解除「' + cl.n + '」' : '')) }
          e.bnc = bseq; tg = [] }
        tg.forEach(function (t) {
          var base = sk.parts[0] ? sk.parts[0].r : 0;
          if (base > 0 && bonus.heal_hits) { /* 翡翠聖頌：每人分 N 段補，每段各自判定暴擊、各跳一個數字 */
            var HN = num(bonus.heal_hits.value) || 10, hs = 0, hc = 0; for (var hk = 0; hk < HN; hk++) { var ck = RND() < stat(u, 'crit'), vk = stat(u, 'matk') * base * (1 + u.b.heal) * (ck ? 1 + stat(u, 'cdmg') : 1); cal += healCalc(t, vk); NC = { c: ck, h: hk }; var gk = skHeal(u, t, vk, e); hs += gk; if (ck) hc++ }
            NC = null; tot += hs; addStat(e, u, 'heal', hs, sk.n); amtList.push(t.name + (hs ? ' 恢復 ' + hs + '（' + HN + ' 段' + (hc ? '，暴擊 ' + hc + ' 次' : '') + '）' : has(t, 'heal_flip') ? ' 的治療被「謊言」反轉' : ' 生命已滿')); return }
          if (base > 0) {
            var c = RND() < stat(u, 'crit'), v = stat(u, 'matk') * base * (1 + u.b.heal) * (c ? 1 + stat(u, 'cdmg') : 1);
            if (bonus.heal_if_hot && hasHot(t)) v *= 1 + num(bonus.heal_if_hot.value);
            cal += healCalc(t, v); NC = { c: c }; var got = skHeal(u, t, v, e); tot += got; amtList.push(t.name + (got ? (c ? ' 暴擊！' : ' ') + '恢復 ' + got : has(t, 'heal_flip') ? ' 的治療被「謊言」反轉' : ' 生命已滿')); addStat(e, u, 'heal', got, sk.n); if (tg.length === 1 && (sk.t === 'ally_single' || sk.t === 'self' || sk.t === 'ally_any')) { NC = null; if (amtList.length) { e.txt += '，' + amtList.join('，'); amtList = [] } lifeFlow(u, t, v, e) } /* 命流 */
          }
        });
        if (amtList.length) e.txt += '，' + amtList.join('，');
        e.hl = (e.bnc ? friends(u) : tg).filter(function (t) { return t.side === 'p' }).map(function (t) { return t.i }); e.hlM = tg.filter(function (t) { return t.side === 'm' }).map(function (t) { return t.i });
        if (tot > 0 || cal > 0) echo(u, tot, e, cal);
        if (bonus.revive_all) (u.side === 'p' ? P : M).forEach(function (t) { if (!t.dead || t.summoned) return; t.dead = false; t.undead = null; revive(t, num(bonus.revive_all.value) || 0.35, sk.n, null); e.txt += '，' + t.name + ' 復活了（' + t.hp + ' 生命）'; (e.rev = e.rev || []).push([t.side, t.i]); u._didHeal = 1 }); /* 至聖神蹟：倒下的隊友全部復活 */
        effs.forEach(function (r) {
          if (r.effect_kind === 'status') tg.forEach(function (t) { applyStatus(u, t, r.status_name, r.turns, r.apply_chance, e) });
          if (r.effect_kind === 'cleanse') tg.forEach(function (t) { var d = debuffs(t).filter(function (q) { return !q.swal && !q.banish && !q.rows.some(function (x) { return x.k === 'no_dispel' }) }).slice(-(num(r.value) || 99)) /* value = 最多幾個（最新的先）；空白 = 全部 */; d.forEach(function (s) { removeStatus(t, s) }); if (d.length) e.txt += '，清除 ' + t.name + ' 的 ' + d.map(function (s) { return '「' + s.n + '」' }).join('') });
        });
      } else {
        e.hl = tg.filter(function (t) { return t.side === 'p' }).map(function (t) { return t.i });
        effs.forEach(function (r) {
          /* 驅散（加狀態類技能也能帶，例：冰之守護）：value = 每人最多驅除幾個，空白 = 全部 */
          if (r.effect_kind === 'cleanse') { var cn = String(r.value).trim() === 'r1-2' ? 1 + Math.floor(RND() * 2) : num(r.value) || 99; tg.forEach(function (t) { var d = debuffs(t).filter(function (q) { return !q.swal && !q.banish }).sort(function () { return RND() - 0.5 }).slice(0, cn); /* 隨機挑要清的（慈樹春暉、星辰甘露） */ d.forEach(function (q) { removeStatus(t, q) }); if (d.length) e.txt += '，清除 ' + t.name + ' 的 ' + d.map(function (q) { return '「' + q.n + '」' }).join('') }); return }
          if (r.effect_kind !== 'status') return;
          var tgR = /^enemy/.test(r.target || '') && !/^enemy/.test(sk.t || '') ? foes(u).filter(function (x) { return !banished(x) }) : tg; /* 增益技順便對敵人上狀態（冠軍戰吼：恐懼） */
          tgR.forEach(function (t) { if (r.condition === 'not_boss' && t.boss) return; applyStatus(u, t, r.status_name, r.turns, r.apply_chance, e) });
        });
        if (sk.ty === 'debuff') { e.tg = tg.filter(function (t) { return t.side === 'm' }).map(function (t) { return t.i }); e.tgP = tg.filter(function (t) { return t.side === 'p' }).map(function (t) { return t.i }) }
      }
      /* 太陽之照耀：增益、治療技能施放後（治療技能走上面另一個分支，所以放在分支外面） */
      if ((sk.ty === 'buff' || sk.ty === 'heal') && u.runes.indexOf('rune14') >= 0 && D.STS['輝煌']) /* 太陽之照耀：施放增益或治療技能 */ rq(e, 'rune14', function (r) { if (u.dead || !applyStatus(u, u, '輝煌', RV(D, 'rune14', 1, 5, u), 1, null)) return false; var sv14 = RV(D, 'rune14', 0, 0.3, u); u.st.forEach(function (q) { if (q.n === '輝煌') q.rows.forEach(function (x) { if (x.k === 'str_rate' || x.k === 'int_rate') x.v = sv14 }) }); r.txt = u.name + ' 的「太陽之照耀」：獲得「輝煌」' + RV(D, 'rune14', 1, 5, u) + ' 回合（力量、智力 +' + Math.round(sv14 * 100) + '%）'; fxOn(r, 'sun', u, [u]) });
      /* 召喚：effect = 怪物 id，value = 上限；condition 填 all_monsters 時上限算「全場活著的怪」，空白則只算同種怪（深林叫喚）；
         apply_chance = 成功機率（空白 = 必定）。未滿且成功就叫一隻出來，下一回合開始行動 */
      /* 偽神救贖（redeem）：effect = 怪物 id、value = 場上上限、status_name = 給牠的祝福；沒滿就叫一隻並祝福，滿了改祝福生命最少的那隻並補 condition 比例的生命 */
      if (u.side === 'm') effs.forEach(function (r) {
        if (r.effect_kind !== 'redeem' || !D.mon[r.effect]) return; var al = M.filter(function (m) { return !m.dead && m.mid === r.effect });
        if (al.length < (num(r.value) || 4)) { var nu = spawnMon(u, r.effect); e.summon = (e.summon || []).concat(nu.i); e.redeem = [nu.i]; e.txt += '，召喚了 ' + nu.name; if (r.status_name && applyStatus(u, nu, r.status_name, r.turns || 3, 1, null)) e.txt += '，' + nu.name + ' 獲得「' + r.status_name + '」' }
        else { var lw = al.reduce(function (a, b) { return b.hp / b.b.mhp < a.hp / a.b.mhp ? b : a }); e.redeem = [lw.i]; if (r.status_name && applyStatus(u, lw, r.status_name, r.turns || 3, 1, null)) e.txt += '，' + lw.name + ' 獲得「' + r.status_name + '」'; var g = heal(u, lw, lw.b.mhp * (num(r.condition) || 0.2), null, true); if (g) e.txt += '，恢復 ' + g }
      });
      if (u.side === 'm') effs.forEach(function (r) { if (r.effect_kind !== 'sun') return; u.sun = { n: parseInt(r.turns, 10) || 3, v: num(r.value) || 0.3, nm: sk.n }; e.sunN = [u.i, u.sun.n]; e.txt += '，一顆魔日在敵陣上空燃起（' + u.sun.n + ' 回合）' }); /* 魔日映照：每回合開始燒敵方全體 */
      if (u.side === 'm') effs.forEach(function (r) {
        if (r.effect_kind !== 'summon') return; var smid = String(r.effect || '').indexOf(';') >= 0 ? pickOne(String(r.effect).split(';').map(function (x) { return x.trim() }).filter(function (x) { return D.mon[x] })) : r.effect; if (!smid || !D.mon[smid]) return; /* effect 可以填好幾隻（a;b;c）= 隨機叫其中一隻（諸神之暮） */
        var allM = String(r.condition || '').trim() === 'all_monsters';
        var aliveN = M.filter(function (m) { return !m.dead && (allM || m.mid === smid) }).length;
        if (aliveN >= (num(r.value) || 1)) { if (allM) e.txt += '，但場上已經滿了'; return }
        var ch = String(r.apply_chance || '').trim() === '' ? 1 : num(r.apply_chance);
        if (RND() >= ch) { e.txt += '，但沒有同伴回應'; return }
        var nu = monster(D.mon[smid], u.stg || 1, D); nu.b.mhp = Math.round(nu.b.mhp * (u.hs || 1)); nu.stg = u.stg; nu.hs = u.hs; if (u.as) { nu.b.patk = Math.round(nu.b.patk * u.as); nu.b.matk = Math.round(nu.b.matk * u.as); nu.as = u.as } /* 召喚物跟召喚者同樣的秘境倍率 */
        var same = M.filter(function (m) { return m.mid === smid }).length; nu.name += ' ' + 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[Math.min(25, same)];
        nu.i = M.length; nu.hp = nu.b.mhp; nu.st = []; nu.cy = Math.floor(RND() * nu.cycle.length); nu.dead = false; nu.used = {}; nu.flags = {}; nu.dragon = 0; nu.summoned = true;
        M.push(nu); U.push(nu); e.summon = (e.summon || []).concat(nu.i); e.txt += '，召喚了 ' + nu.name;
      });
      /* 幻獸：主人 SP +n（value = 數字，或 r0-2 = 隨機 0～2）、主人技能冷卻歸零 */
      effs.forEach(function (r) { var o = u.owner || u;
        if (r.effect_kind === 'fate_rite') { /* 天命祭儀：引爆全場命格（各自獻祭後消失），我方被引爆的人 SP +1 */
          P.concat(M).filter(function (t) { return !t.dead && t.hp > 0 }).forEach(function (t) { var of = t.st.filter(function (q) { return q.rows.some(function (x) { return x.k === 'fate' }) })[0]; if (!of) return;
            var fk = (o.special || []).filter(function (x) { return x.k === 'fate_keep' })[0], keep = fk && RND() < (fk.v || 0.35); /* 凝時命定：每個命格各自判定保留 */
            if (!keep) t.st.splice(t.st.indexOf(of), 1); fateBurst(of, t, e); if (keep) { e.txt += '（凝時命定：命格保留）'; (e.fkeep = e.fkeep || []).push([t.side, t.i]) }
            if (SPM && t.side === o.side && t.side === 'p') { var s1 = t.sp | 0, g1 = num(r.value) || 1; t.sp = Math.min(SPMAX, s1 + g1); if (t.sp > s1) { numAdd(t, t.sp - s1, 'sp'); e.txt += '，' + t.name + ' SP +' + (t.sp - s1) } } }); return }
        if (r.effect_kind === 'sp_gain' && SPM && o.side === 'p') (r.target === 'ally_all' ? P.filter(function (q) { return !q.dead && !banished(q) }) : [o]).forEach(function (o) { var vs = String(r.value).trim(), w = /^w(\d)(\d)(\d)$/.exec(vs), n0 = vs === 'r0-2' ? Math.floor(RND() * 3) : w ? (function () { var x = RND() * 10; return x < +w[1] ? 1 : x < +w[1] + +w[2] ? 2 : 3 })() /* w613：60% +1、30% +2、10% +3（神輝治療術） */ : (num(r.value) | 0), s0 = o.sp | 0; o.sp = Math.min(SPMAX, s0 + n0); if (o.sp > s0) { numAdd(o, o.sp - s0, 'sp'); e.txt += '，' + o.name + ' SP +' + (o.sp - s0) } }); /* target = ally_all：全隊（萬物復甦、神輝治療術） */
        if (r.effect_kind === 'cd_cut') { var cv = num(r.value) || 2; (r.target === 'ally_all' ? P.filter(function (q) { return !q.dead && !banished(q) }) : [o]).forEach(function (q) { if (q.cd) Object.keys(q.cd).forEach(function (k) { q.cd[k] = Math.max(0, q.cd[k] - cv) }) }); e.txt += '，' + (r.target === 'ally_all' ? '我方全體' : o.name) + '技能冷卻 −' + cv } /* 翡翠聖頌：所有技能冷卻減少 */
        if (r.effect_kind === 'cd_reset' && o.cd) { o.cd = {}; e.txt += '，' + o.name + ' 的技能冷卻歸零' }
        if (r.effect_kind === 'extra_turn' && o.side === 'p' && !o.dead) { if (o._xr !== rounds) { o._xr = rounds; o._again = true; e.txt += '，' + o.name + ' 立刻再行動一次' } else e.txt += '（這回合已經再行動過了）' } });
      NC = null; /* 額外治療列（生命脈衝、至高打擊、奉獻詩歌…）；target 填 target = 跟技能同一個目標（堅毅禱言、意志禱言） */
      effs.forEach(function (r) {
        if (r.effect_kind !== 'heal') return;
        var who = r.target === 'target' ? tg.filter(function (t) { return !t.dead && t.side === u.side }) : r.target === 'self' ? [u] : r.target === 'ally_all' ? friends(u) : r.target === 'ally_others' ? friends(u).filter(function (x) { return x !== u }) : r.target === 'ally_single' ? [choose(friends(u), r.condition || 'lowest_hp')] : [];
        var out = [], tot = 0, cal = 0; if (r.target === 'ally_single') u._hlT = who[0] || null; /* 秘能星移：記住補了誰 */
        who.forEach(function (t) {
          if (!t) return;
          var v, c = false;
          if (r.base === 'sacrificed_hp') v = sac * num(r.value);
          else if (r.base === 'mhp') v = num(r.value) * t.b.mhp; /* 照目標最大生命的比例（褪皮），不擲暴擊 */
          else { c = RND() < stat(u, 'crit'); v = num(r.value) * (r.base === 'p_atk' ? stat(u, 'patk') : stat(u, 'matk')) * (1 + u.b.heal) * (c ? 1 + stat(u, 'cdmg') : 1) }
          cal += healCalc(t, v); var got = heal(u, t, v); tot += got; if (got) { out.push(t.name + (c ? ' 暴擊！' : ' ') + '恢復 ' + got); addStat(e, u, 'heal', got, sk.n) }
          if (who.length === 1 && r.base !== 'sacrificed_hp' && (r.target === 'ally_single' || r.target === 'self' || (r.target === 'target' && tg.length === 1))) { if (out.length) { e.txt += '，' + out.join('，'); out = [] } lifeFlow(u, t, v, e) } /* 命流：單體治療（祕法共振這類附帶的也算） */
        });
        if (out.length) e.txt += '，' + out.join('，');
        if ((tot > 0 || cal > 0) && r.base !== 'sacrificed_hp') echo(u, tot, e, cal);
        e.hl = (e.hl || []).concat(who.filter(function (t) { return t && t.side === 'p' && (e.hl || []).indexOf(t.i) < 0 }).map(function (t) { return t.i }));
      });
      /* 鹿之守護、月之淨化：主動治療時 */
    }
    function echo(u, tot, e, cal) { if (cal == null) cal = tot; /* tot = 實際回復量（生命同調用），cal = 算出來的治療數字（鹿之守護、月之淨化用） */
      u.special.forEach(function (s) { if (s.k === 'heal_echo') { var g = heal(u, u, tot * s.v, null, true); if (g) { e.txt += '，' + u.name + ' 同調恢復 ' + g; addStat(e, u, 'heal', g, '生命同調') } } });
      if (u.runes.indexOf('rune16') >= 0 && D.STS['生命守護']) { applyStatus(u, u, '生命守護', 3, 1, null); var shv = 0; u.st.forEach(function (s) { if (s.n === '生命守護') { s.shield = Math.min(cal * RV(D, 'rune16', 0, 0.5, u), u.b.mhp * RV(D, 'rune16', 1, 0.3, u)); shv = s.shield } }); if (shv > 0) e.txt += '，鹿之守護：' + u.name + ' 獲得 ' + Math.round(shv) + ' 護盾' }
      if (u.runes.indexOf('rune15') >= 0) { var f = foes(u).filter(function (q) { return !banished(q) }); if (f.length) { var t = pickOne(f), mAmt = Math.round(cal * RV(D, 'rune15', 0, 0.5, u));
        rq(e, 'rune15', function (r) { if (t.dead || u.dead) return false; var d = hurt(t, mAmt, u); r.txt = u.name + ' 的「月之淨化」：' + t.name + ' 受到 ' + d + ' 真實傷害'; addStat(r, u, 'dmg', d, '月之淨化'); addStat(r, t, 'taken', d, u.name + ' 月之淨化'); fxOn(r, 'moon', u, [t]); checkDeath(t, r) }) } }
    }

    /* --- 主迴圈 --- */
    function alive(a) { return a.some(function (x) { return !x.dead && !swallowed(x) && !x.st.some(function (s) { return s.dcurse && !s.paused }) }) } /* 死之詛咒倒地的也不算還能戰鬥：全隊倒地＝全滅 */ /* 被吞的人不算還能戰鬥 */
    if (lone) line({ kind: 'note', idle: true, txt: P[0].name + ' 獨自上陣，進入「獨狼」狀態：生命、物理攻擊力、魔法攻擊力 ×1.5' });
    if (duo) line({ kind: 'note', idle: true, txt: P[0].name + ' 與 ' + P[1].name + ' 兩人同行，進入「雙人成行」狀態：兩人的生命、物理攻擊力、魔法攻擊力 ×1.5' });
    if (SPM) P.forEach(function (u) { if (u.mst && u.mst.sp_start) line({ kind: 'note', idle: true, txt: u.name + ' 的「' + u.mst.sp_start.n + '」：開場 SP +' + (u.mst.sp_start.v | 0) }) }); /* 職業精通加的 SP 都寫進戰報 */
    /* 新的一回合：回傳這回合的行動順序（速度高先動，加一點隨機讓同速的隨機排） */
    function round() {
      rounds++; P.forEach(function (o) { o._hP = o._hR || 0; o._hR = 0 }); /* 上一回合受到的傷害（舊痛重演） */
      if (rounds > 1) nwrRound(); /* 冥界使骸：上一回合結束，鬼火 −1 */
      if (rounds > 1) vjRound(); /* 罪罰聖誡：層數計時 */
      tsRound(); /* 三相流轉 */
      vjTwinHeal(); /* 雙生靈光：聖裁／神罰時每回合開始全隊回血 */
      P.concat(M).forEach(function (o) { if (o.st.some(function (q) { return q.rndEnd })) o.st = o.st.filter(function (q) { return !q.rndEnd }) }); /* 雙魚撫慰：持續到該回合結束 */
      flushBoom();
      if (rounds > 1) plagueSpread(); /* 疫病：上一回合結束時傳染 */
      var rl = line({ kind: 'round', txt: '— 第 ' + rounds + ' 回合 —' });
      if (SPM && rounds > 1) P.forEach(function (u) { if (!u.dead) u.sp = Math.min(SPMAX, (u.sp | 0) + 1) });
      if (rounds === 1) warCry();
      if (SPM) rl.hp = hpSnap(); /* 回合開始回 SP 後馬上更新畫面上的 SP 點，免得跟實際可用的對不上 */
      /* 骨堆倒數：倒下的那回合不算，下一回合開始時還是滿的倒數，之後每回合開始減 1，到 0 滿血變回骨兵（3 = 整整當 3 回合骨堆） */
      M.forEach(function (u) { if (u.dead || !u.undead || u.undead.born >= rounds - 1) return; u.undead.n--;
        if (u.undead.n <= 0) { var o2 = u.name, bk = u.undead.back; delete u.undead; morph(u, bk); var rz = line({ side: 'm', a: u.i, txt: o2 + ' 重新組成了「' + u.name + '」！', tf: [u.i, u.sprite, u.name, 'rise'] }); rz.hp = hpSnap() }
        else { var cz = line({ side: 'm', a: u.i, idle: 1, txt: u.name + ' 的骨頭微微顫動……（倒數 ' + u.undead.n + '）', cd: [u.i, u.undead.n] }); cz.hp = hpSnap() } });
      /* 褻瀆之光（靈氣 regen_all）：每回合開始，持有者替全體同伴（含骨堆）恢復最大生命的一定比例 */
      M.forEach(function (src) { if (src.dead || src.undead) return; (src.aura || []).forEach(function (a) { if (a.k !== 'regen_all') return; var gl = [];
        M.forEach(function (q) { if (q.dead || q.hp >= q.b.mhp) return; var g = heal(src, q, q.b.mhp * a.v, null, true); if (g) gl.push(q.name + ' ' + g) });
        if (gl.length) { var hz = line({ side: 'm', a: src.i, idle: 1, txt: src.name + ' 的「' + (D.SK[a.id] ? D.SK[a.id].n : '靈氣') + '」：' + gl.join('、') + ' 恢復生命' }); hz.hp = hpSnap() } }) });
      /* 常駐狀態（被動 perm_status，例：冰霜元素的元素霜甲）：每回合開始，身上沒有就補上（第一回合等於開場就有） */
      M.forEach(function (u) { if (u.dead || u.undead) return; (u.special || []).forEach(function (sp) { if (sp.k !== 'perm_status' || !sp.st || u.st.some(function (s) { return s.n === sp.st })) return; applyStatus(u, u, sp.st, sp.turns || 99, 1, null) }) });
      /* 死靈威壓（被動 stun_all，trigger round_start）：每回合開始，每個敵人擲一次機率暈眩；上回合被這招暈過的人這回合不會再被暈 */
      M.forEach(function (src) { if (src.dead || src.undead) return; (src.special || []).forEach(function (sp) { if (sp.k !== 'stun_all') return; var hit = [];
        foes(src).forEach(function (q) { if (q.dead || banished(q) || q._dread === rounds - 1) return; if (RND() < sp.ch && applyStatus(src, q, sp.st || '暈眩', sp.turns || 1, 1, null)) { q._dread = rounds; hit.push(q) } });
        if (hit.length) { var dz = line({ side: 'm', a: src.i, idle: 1, dread: hit.filter(function (q) { return q.side === 'p' }).map(function (q) { return q.i }), dst: sp.st || '暈眩', txt: src.name + ' 的「' + (D.SK[sp.id] ? D.SK[sp.id].n : '威壓') + '」：' + hit.map(function (q) { return q.name }).join('、') + ' 陷入「' + (sp.st || '暈眩') + '」' }); dz.hp = hpSnap() } }) });
      /* 褻瀆光環（被動 curse_wave）：每回合開始一圈紅色氣浪掃過，每個敵人各有 v 機率中 condition 清單裡隨機一個負面狀態 */
      M.forEach(function (src) { if (src.dead || src.undead) return; (src.special || []).forEach(function (sp) { if (sp.k !== 'curse_wave') return; var L = String(sp.cond || '').split(';').map(function (x) { return x.trim() }).filter(function (x) { return D.STS[x] }), hit = [];
        foes(src).forEach(function (q) { if (q.dead || banished(q) || !L.length) return; if (RND() < sp.v) { var sn = pickOne(L); if (applyStatus(src, q, sn, sp.turns || 2, 1, null)) hit.push(q.name + ' 陷入「' + sn + '」') } });
        var wz = line({ side: 'm', a: src.i, idle: 1, cwave: 1, txt: src.name + ' 的「' + (D.SK[sp.id] ? D.SK[sp.id].n : '光環') + '」掃過全場' + (hit.length ? '：' + hit.join('、') : '') }); wz.hp = hpSnap() }) });
      /* 魔日映照：每回合開始，魔日燒敵方全體一次（施放者魔攻 ×v 的火焰魔法傷害），燒完回合數 −1 */
      M.forEach(function (src) { if (src.dead || !src.sun || src.sun.n <= 0) return; var tg = P.filter(function (q) { return !q.dead && !banished(q) }); if (!tg.length) return; var out = [], sr = line({ side: 'm', a: src.i, idle: 1, txt: '' });
        tg.forEach(function (q) { var amt = Math.max(1, Math.round(stat(src, 'matk') * src.sun.v * (1 + stat(src, 'mdmg')) * (1 - Math.min(stat(q, 'mred'), 0.9)) * (1 - Math.min(resOf(q, 'fire'), 0.9)))); NC = { el: 'fire', dt: 'm' }; var d = hurt(q, amt, src); addStat(sr, src, 'dmg', d, src.sun.nm); addStat(sr, q, 'taken', d, src.name + ' ' + src.sun.nm); out.push(q.name + ' ' + d); checkDeath(q, sr) });
        src.sun.n--; sr.sunB = [src.i, src.sun.n]; sr.txt = '魔日灼燒全隊：' + out.join('、') + ' 火焰傷害' + (src.sun.n > 0 ? '（還剩 ' + src.sun.n + ' 回合）' : '，魔日燃盡了'); flushRel(sr); sr.hp = hpSnap(); if (src.sun.n <= 0) src.sun = null });
      /* 墮天（被動 fall_stack）：每回合開始 ch 機率疊一層，物攻魔攻各 +v，最多 cond 層 */
      M.forEach(function (src) { if (src.dead || src.undead) return; (src.special || []).forEach(function (sp) { if (sp.k !== 'fall_stack') return; var mx = parseInt(sp.cond, 10) || 5; if ((src.fstk | 0) >= mx || RND() >= sp.ch) return; src.fstk = (src.fstk | 0) + 1; src.fstkV = sp.v;
        var fz = line({ side: 'm', a: src.i, idle: 1, fallen: 1, txt: src.name + ' 的「' + (D.SK[sp.id] ? D.SK[sp.id].n : '墮天') + '」加深了，傷害提升（' + src.fstk + ' 層）' }); fz.hp = hpSnap() }) });
      /* 虐戮的軍勢（被動 horde）：同伴少於 v 隻時開始倒數，每 turns 回合隨機叫一隻（condition 清單） */
      M.slice().forEach(function (src) { if (src.dead || src.undead || !src.special) return; src.special.forEach(function (sp) { if (sp.k !== 'horde') return; if (kinOf(src).length >= (sp.v || 2)) { src._hd = 0; return } src._hd = (src._hd | 0) + 1; if (src._hd < (parseInt(sp.turns, 10) || 3)) return; src._hd = 0;
        var hl = String(sp.cond || '').split(';').map(function (x) { return x.trim() }).filter(function (x) { return D.mon[x] }); if (!hl.length) return; var hn = spawnMon(src, pickOne(hl)), hr = line({ side: 'm', a: src.i, sk: sp.id, ty: 'buff', summon: [hn.i], sumFx: 'demon', txt: src.name + ' 的「' + (D.SK[sp.id] ? D.SK[sp.id].n : '召喚') + '」：' + hn.name + ' 衝了進來！' }); hr.hp = hpSnap() }) });
      if (rounds > 1) U.forEach(function (u) { if (u.runes.indexOf('rune18') >= 0) u.dragon = Math.max(RV(D, 'rune18', 2, 0.2, u), u.dragon - RV(D, 'rune18', 1, 0.05, u)) });
      curOrder = U.filter(function (u) { return !u.dead && !u.undead }).map(function (u) { return { u: u, s: stat(u, 'speed') + RND() * 3 } })/* 骨堆不行動 */.sort(function (a, b) { return b.s - a.s }).map(function (x) { return x.u });
      P.concat(M).forEach(function (u) { u._xtra = false; u._again = false; u._kn = 0; u._fz2 = 0 });
      return curOrder;
    }
    /* 輪到 u 時先做的事（聖潔驅散），再 begin */
    function start(u) { if (u.undead) return false; /* 骨堆不行動 */ if (u.special.some(function (x) { return x.k === 'auto_cleanse' })) autoClean(u); return begin(u) }
    /* 戰棋的「待機」：有行動但不出手，狀態照常減一次 */
    /* 待機：有行動但不出手，狀態照常減一次；SP 制度下額外 +1 SP */
    function wait(u) { var e = u._e || line({ side: u.side, a: u.i, txt: '' }); delete u._e; nowAct = u; e.txt = u.name + ' 待機'; e.idle = 1;
      if (SPM && u.side === 'p') { var g0 = u.sp | 0; u.sp = Math.min(SPMAX, g0 + 1); e.txt += u.sp > g0 ? '，恢復 1 SP' : ''; e.wt = 1; if (u.sp > g0) numAdd(u, 1, 'sp') }
      endAct(u, null); e.hp = hpSnap(); nwrTurn(u) }
    /* 戰鬥結束時還在肚子裡的人算陣亡 */
    function endSwallow() { P.forEach(function (x) { if (x.dead || !swallowed(x)) return; x.hp = 0; x.dead = true; x.st = []; line({ kind: 'note', idle: true, txt: x.name + ' 沒能從肚子裡出來……', pko: [x.i], hp: hpSnap() }) }) }
    function over() { return !alive(P) || !alive(M) || rounds >= MAXR }
    return { P: P, M: M, U: U, ev: ev, hooks: hooks, SPM: SPM, cands: cands, canUse: canUse, cdOf: cdOf, round: round, start: start, begin: begin, finish: finish, wait: wait, act: act, stat: stat, ctrl: ctrl, has: has, banished: banished, swallowed: swallowed, endSwallow: endSwallow, alive: alive, over: over,
      rounds: function () { return rounds }, res: function () { flushBoom(); return !alive(P) ? 'lose' /* 同歸於盡算輸 */ : alive(M) ? 'draw' : 'win' }, MAXR: MAXR };
  }
  /* 自動戰鬥：整場一次跑完 */
  function run(P, M, D, opt) {
    var S = session(P, M, D, opt);
    while (S.alive(P) && S.alive(M) && S.rounds() < MAXR) {
      var order = S.round();
      for (var q = 0; q < order.length; q++) {
        var u = order[q]; if (u.dead) continue;
        if (!S.alive(P) || !S.alive(M)) break;
        if (S.start(u)) S.finish(u);
      }
    }
    S.endSwallow();
    var rs = S.res(); return { ev: S.ev, res: rs === 'win' ? 'win' : 'lose', rounds: S.rounds() };
  }

  var API = { beast: beastOf, prepare: prepare, player: player, monster: monster, stageMonsters: stageMonsters, stageRow: stageRow, run: run, session: session, ELN: ELN };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.BattleEngine = API;
})(this);
