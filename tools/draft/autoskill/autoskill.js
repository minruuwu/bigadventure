/* 一鍵配置戰鬥技能：AutoSkill.build(mode, list, ctx) → {combat:[6], cond:[6]}；草稿 */
(function (g) {
  'use strict';
  var MODES = [['bal', '均衡'], ['solo', '單體優先'], ['aoe', '群體優先'], ['heal', '治療優先']];
  function isAll(k) { return k.t === 'enemy_all' }
  function role(k, sts, c) {
    var pw = k.parts.reduce(function (a, x) { return a + x.r }, 0);
    if (c.summon && c.summon(k)) return 'summon';
    if (k.ty === 'damage') return isAll(k) ? 'aoe' : 'single';
    if (k.ty === 'debuff') return 'debuff';
    if (k.t === 'ally_dead') return 'revive';
    if (k.ty === 'heal') { if (k.t === 'self') return 'buff'; if (/_all$|_others$/.test(k.t)) return 'gheal'; return pw > 0 || sts.length ? 'sheal' : 'cleanse' }
    return 'buff';
  }
  function dmg(k, c) { var hp = 0; k.parts.forEach(function (x) { hp += x.r * (x.d === 'p' ? c.patk : x.d === 'm' ? c.matk : Math.max(c.patk, c.matk)) }); return hp * (k.hits || 1) / Math.max(1, c.patk, c.matk) }
  var OFF = /^(p_atk|m_atk|p_damage|m_damage|damage|crit)/;
  function build(mode, list, c) {
    var L = list.map(function (k) { var st = c.status(k), r = role(k, st, c); return { k: k, r: r, s: r === 'single' || r === 'aoe' ? dmg(k, c) : 0, sp: k.sp, cd: k.cdN, off: st.some(function (x) { return OFF.test(x) }), lv: k.lv } });
    function by(r) { return L.filter(function (x) { return x.r === r }) }
    function eff(x) { return x.s / (1 + (c.spw == null ? .25 : c.spw) * Math.max(0, x.sp - 1)) }
    var S = by('single').sort(function (a, b) { return eff(b) - eff(a) }), A = by('aoe').sort(function (a, b) { return eff(b) - eff(a) });
    var hv = function (x) { return x.k.parts.reduce(function (a, y) { return a + y.r }, 0) * (x.k.hits || 1) };
    var G = by('gheal').sort(function (a, b) { return hv(b) - hv(a) }), H = by('sheal').sort(function (a, b) { return hv(b) - hv(a) }), R = by('revive'), C = by('cleanse');
    var B = by('buff').sort(function (a, b) { return (b.off - a.off) || b.lv - a.lv }), BO = B.filter(function (x) { return x.off }), DB = by('debuff').sort(function (a, b) { return b.lv - a.lv });
    var SM = by('summon'), top = S[0] ? S[0].s : 0;
    /* 群體招：打 2 隻就比單體划算 → 敵人 2 隻以上；要 3 隻才划算 → 3 隻以上；4 隻都不划算就排到最後 */
    var A2 = A.filter(function (x) { return x.s * 2 >= top * .95 }), A3 = A.filter(function (x) { return A2.indexOf(x) < 0 }), AF = function (n) { var b = out.length; put(A2, n, 'foe2'); put(A3, n - (out.length - b), 'foe3') };
    var BS = BO.filter(function (x) { return x.k.t !== 'ally_single' }); /* 單體優先：只放自己或全隊的增益，單體增益會丟給隨機隊友 */
    var out = [], put = function (arr, n, cond) { arr.forEach(function (x) { if (n > 0 && out.length < 6 && !out.some(function (y) { return y.x === x })) { out.push({ x: x, c: cond || '' }); n-- } }) };
    if (mode === 'heal') { put(R, 1, 'dead'); put(G, 1, 'hp70x2'); put(H, 1, 'hp70'); put(G, 1, 'hp70x2'); put(C, 1, 'debuff'); put(B, 1, 'nobuff'); if (out.length > 5) out = out.slice(0, 5); put(S.slice().sort(function (a, b) { return a.sp - b.sp || b.s - a.s }), 1) }
    if (mode === 'bal') { put(R, 1, 'dead'); put(G, 1, 'hp70x2'); if (!G.length) put(H, 1, 'hp50'); put(SM, 1, 'none'); put(BO, 1, 'nobuff'); AF(1); put(S, 6) }
    if (mode === 'solo') { put(SM, 1, 'none'); put(BS, 1, 'nobuff'); put(S, 6) }
    if (mode === 'aoe') { put(SM, 1, 'none'); AF(3); put(S, 6) }
    /* 補位 */
    put(S, 6); AF(6); put(A, 6, mode === 'solo' ? '' : 'foe3'); put(DB, 1); put(B, 6, 'nobuff'); put(SM, 1, 'none'); if (mode !== 'solo' && mode !== 'aoe') { put(H, 6, 'hp70'); put(G, 6, 'hp70x2') }
    /* 最後一格留 1 SP 以下的攻擊招 */
    if (out.length === 6 && !out.some(function (y) { return (y.x.r === 'single') && y.x.sp <= 1 })) { var f = S.filter(function (x) { return x.sp <= 1 })[0]; if (f) out[5] = { x: f, c: '' } }
    return { combat: [0, 1, 2, 3, 4, 5].map(function (i) { return out[i] ? out[i].x.k.id : '' }), cond: [0, 1, 2, 3, 4, 5].map(function (i) { return out[i] ? out[i].c : '' }), can: !!(G.length || H.length || R.length) };
  }
  g.AutoSkill = { MODES: MODES, build: build, role: role };
})(typeof window !== 'undefined' ? window : module.exports);
