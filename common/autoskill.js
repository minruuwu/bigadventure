/* 一鍵配置戰鬥技能（玩家的技能書、NPC 的技能設定共用）
   - AutoSkill.init(skill_info 列, skill_effect 列, status_info 列)
   - AutoSkill.build(mode, 技能代號陣列, {patk, matk}) → {combat:[6 格，空格 'atk'], cond:[6 格，'' = 預設], can: 有沒有治療技能}
   - AutoSkill.bar(技能代號陣列) → 按鈕列 HTML（按鈕：data-a="skauto" data-v="mode"）；按完只跳提示、按鈕不亮（之後還能手動改，亮著會誤會）
   - AutoSkill.msg(mode) → 提示文字
   規則：自動戰鬥由上往下找第一招能放的，所以有條件的放上面、無條件的攻擊放下面。
   傷害招比「總倍率 × 攻擊力 × 段數」，SP 每多 1 點打折；條件代號跟 autocond.js、battle/engine.js 的 condOk 一致。
   改規則後用 tools/draft/autoskill/ 的模擬重跑一次。 */
(function (g) {
  'use strict';
  var MODES = [['bal', '均衡'], ['solo', '單體優先'], ['aoe', '群體優先'], ['heal', '治療優先']];
  var SK = {}, OFF = /^(p_atk|m_atk|p_damage|m_damage|damage|crit)/;
  function num(x) { var v = parseFloat(x); return isNaN(v) ? 0 : v }
  function init(info, eff, sts) {
    var buff = {}; (function () { var last = ''; (sts || []).forEach(function (r) { var n = r.status_name || last; last = n; var b = buff[n] = buff[n] || { deb: false, off: false }; if (r.polarity === 'debuff') b.deb = true; if (num(r.value) > 0 && OFF.test(r.effect || '')) b.off = true }) })();
    var E = {}; (eff || []).forEach(function (r) { if (r.skill_id) (E[r.skill_id] = E[r.skill_id] || []).push(r) });
    SK = {}; (info || []).forEach(function (r) {
      if (!r.skill_id || r.kind !== 'combat') return;
      var parts = [1, 2, 3, 4].map(function (i) { return { d: r['part' + i + '_dmg'], r: num(r['part' + i + '_ratio']) } }).filter(function (x) { return x.r > 0 });
      var e = E[r.skill_id] || [], own = e.filter(function (x) { return x.effect_kind === 'status' && !/enemy/.test(x.target || '') && buff[x.status_name] && !buff[x.status_name].deb });
      var k = { id: r.skill_id, t: r.target || '', ty: r.type, lv: parseInt(r.job_level, 10) || 0, parts: parts, hits: parseInt(r.hits, 10) || 1,
        sp: String(r.sp == null ? '' : r.sp).trim() !== '' ? Math.max(0, parseInt(r.sp, 10) || 0) : (/_all$/.test(r.target || '') || r.target === 'ally_others' ? 2 : 1),
        off: own.some(function (x) { return buff[x.status_name].off }), pw: parts.reduce(function (a, x) { return a + x.r }, 0) * (parseInt(r.hits, 10) || 1) };
      k.r = e.some(function (x) { return /summon/.test(x.effect_kind + ' ' + x.effect) }) ? 'summon'
        : k.ty === 'damage' ? (k.t === 'enemy_all' ? 'aoe' : 'single') : k.ty === 'debuff' ? 'debuff' : k.t === 'ally_dead' ? 'revive'
        : k.ty === 'heal' && k.t !== 'self' ? (/_all$|_others$/.test(k.t) ? 'gheal' : k.pw > 0 || own.length ? 'sheal' : 'cleanse') : 'buff';
      SK[k.id] = k });
  }
  function build(mode, ids, c) {
    var pa = Math.max(1, (c && c.patk) || 1), ma = Math.max(1, (c && c.matk) || 1), hi = Math.max(pa, ma);
    var L = (ids || []).map(function (id) { return SK[id] }).filter(Boolean).map(function (k) { var s = k.r === 'single' || k.r === 'aoe' ? k.parts.reduce(function (a, x) { return a + x.r * (x.d === 'p' ? pa : x.d === 'm' ? ma : hi) }, 0) * k.hits / hi : 0; return { k: k, s: s, e: s / (1 + .25 * Math.max(0, k.sp - 1)) } });
    function by(r, f) { return L.filter(function (x) { return x.k.r === r }).sort(f) }
    var fe = function (a, b) { return b.e - a.e }, fp = function (a, b) { return b.k.pw - a.k.pw }, fl = function (a, b) { return b.k.lv - a.k.lv };
    var S = by('single', fe), A = by('aoe', fe), G = by('gheal', fp), H = by('sheal', fp), R = by('revive', fl), C = by('cleanse', fl), DB = by('debuff', fl), SM = by('summon', fl);
    var B = by('buff', function (a, b) { return (b.k.off - a.k.off) || fl(a, b) }), BO = B.filter(function (x) { return x.k.off }), BS = BO.filter(function (x) { return x.k.t !== 'ally_single' }); /* 單體優先：只放自己或全隊的增益（單體增益會丟給隨機隊友） */
    var top = S[0] ? S[0].s : 0, A2 = A.filter(function (x) { return x.s * 2 >= top * .95 }), A3 = A.filter(function (x) { return A2.indexOf(x) < 0 }); /* 打 2 隻就比單體划算 → 敵人 2 隻以上，否則 3 隻以上 */
    var out = [];
    function put(arr, n, cond) { arr.forEach(function (x) { if (n > 0 && out.length < 6 && !out.some(function (y) { return y.x === x })) { out.push({ x: x, c: cond || '' }); n-- } }) }
    function aoe(n) { var b = out.length; put(A2, n, 'foe2'); put(A3, n - (out.length - b), 'foe3') }
    if (mode === 'heal') { put(R, 1, 'dead'); put(G, 1, 'hp70x2'); put(H, 1, 'hp70'); put(G, 1, 'hp70x2'); put(C, 1, 'debuff'); put(B, 1, 'nobuff'); out = out.slice(0, 5); put(S.slice().sort(function (a, b) { return a.k.sp - b.k.sp || b.s - a.s }), 1) }
    else if (mode === 'solo') { put(SM, 1, 'none'); put(BS, 1, 'nobuff'); put(S, 6) }
    else if (mode === 'aoe') { put(SM, 1, 'none'); aoe(3); put(S, 6) }
    else { put(R, 1, 'dead'); put(G, 1, 'hp70x2'); if (!G.length) put(H, 1, 'hp50'); put(SM, 1, 'none'); put(BO, 1, 'nobuff'); aoe(1); put(S, 6) }
    /* 補位 */
    put(S, 6); aoe(6); put(DB, 1); put(B, 6, 'nobuff'); put(SM, 1, 'none'); if (mode === 'bal' || mode === 'heal') { put(H, 6, 'hp70'); put(G, 6, 'hp70x2') }
    /* 最後一格保底：至少有一招 1 SP 以下的單體攻擊，免得 SP 不夠時一直普攻 */
    if (out.length === 6 && !out.some(function (y) { return y.x.k.r === 'single' && y.x.k.sp <= 1 })) { var f = S.filter(function (x) { return x.k.sp <= 1 })[0]; if (f) out[5] = { x: f, c: '' } }
    var I = [0, 1, 2, 3, 4, 5]; return { combat: I.map(function (i) { return out[i] ? out[i].x.k.id : 'atk' }), cond: I.map(function (i) { return out[i] ? out[i].c : '' }) };
  }
  function canHeal(ids) { return (ids || []).some(function (id) { return SK[id] && /^(gheal|sheal|revive)$/.test(SK[id].r) }) }
  function msg(mode) { var m = MODES.filter(function (x) { return x[0] === mode })[0]; return '已切換為' + (m ? m[1] : '') + '技能配置' }
  function bar(ids) { var ch = canHeal(ids); return '<div class="skauto"><span>一鍵配置</span>' + MODES.map(function (m) { var no = m[0] === 'heal' && !ch; return '<button type="button" data-a="skauto" data-v="' + m[0] + '"' + (no ? ' disabled title="目前沒有治療技能"' : '') + '>' + m[1] + '</button>' }).join('') + '</div>' }
  g.AutoSkill = { MODES: MODES, init: init, build: build, canHeal: canHeal, bar: bar, msg: msg };
  if (typeof module !== 'undefined' && module.exports) module.exports = g.AutoSkill;
})(typeof window !== 'undefined' ? window : this);
