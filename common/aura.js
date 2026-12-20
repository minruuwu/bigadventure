/* 靈氣特效（戰鬥、營地、角色頁共用）
   有裝備而且學會的靈氣被動，持有者腳下常駐一圈慢慢轉的光環＋往上飄的小光點；受加成的隊友（戰鬥）只有淡淡的光環。
   同時有好幾種靈氣：一次顯示一種，約 2.5 秒輪流換（淡入淡出）。
   Aura.ids(玩家資料) → 這個人身上的靈氣 id 清單（被動欄＋等級開格＋職業等級學會）
   Aura.ring(ctx, 腳底 x, 腳底 y, 像素倍率, 時間, ids, 淡=true/false)：腳下光環（先畫，在角色後面）
   Aura.motes(ctx, 腳底 x, 腳底 y, 像素倍率, 時間, ids)：往上飄的光點（後畫，在角色前面）
   座標都是美術像素；像素倍率 = 一個美術像素在畫布上幾個點（營地、角色頁 1，戰鬥是 U） */
(function (g) {
  'use strict';
  var DEF = {
    skill148: { n: '虔誠靈氣', j: 'job13', lv: 10, c: ['#eef4ff', '#a8c4ff', '#6a8cd8'], m: 'shield' },
    skill152: { n: '抵抗靈氣', j: 'job13', lv: 25, c: ['#ff7a3a', '#8ed4ff', '#ffe95a', '#7cf0c4', '#8ed65a', '#ffe9a0', '#a35af0'], m: 'rainbow' },
    skill175: { n: '引導靈光', j: 'job16', lv: 10, c: ['#e6d4ff', '#b48cff', '#7a4ae0'], m: 'rune' },
    skill193: { n: '狂熱靈氣', j: 'job18', lv: 10, c: ['#ffd06a', '#ff7a2a', '#d8341a'], m: 'ember' },
    skill197: { n: '審判靈氣', j: 'job18', lv: 25, c: ['#fff2c0', '#ffb42a', '#e0442a'], m: 'star' },
    skill605: { n: '真理靈光', j: 'job31', lv: 25, c: ['#f2e6ff', '#b07cff', '#6a3ad0'], m: 'hex' }, /* 祕奧使徒：紫色六芒星法陣，四顆閃爍的紫色十字星芒沿邊緣環繞 */
    skill615: { n: '亡咒法陣', j: 'job32', lv: 25, c: ['#e2ffe9', '#6fe39a', '#1f6b3a'], m: 'curse', foe: 1 }, /* 妖術領主：作用在敵人身上（隊友腳下不畫淡光環）；白綠＋暗綠兩層圓，三個小圓 2/3 在大圓內，小圓和大圓上有符文 */
    skill569: { n: '英勇靈氣', j: 'job28', lv: 5, c: ['#fff4c8', '#ffd54a', '#c9961a'], m: 'cross' }, /* 聖光軍團長：雙同心圓＋四臂等長、臂端圓頭的十字，圓和十字各自呼吸（頻率錯開） */
    skill313: { n: '噬血光環', j: 'monster', lv: 999, c: ['#ff6a78', '#d8142e', '#7a0a1a'], m: 'blood' }, /* 亡骸‧冥屍龍（怪物專用）：深紅光環，血滴往上飛 */
    skill344: { n: '褻瀆之光', j: 'monster', lv: 999, c: ['#c8fff0', '#3fe8c0', '#0f7a64'], m: 'blood' } /* 不死君王‧李奧瑞克（怪物專用）：亡靈青綠光環 */
  };
  var PSLOT = [1, 30, 60, 90];
  function ids(p) {
    if (!p) return [];
    var lv = Math.max(1, p.lv | 0 || 1), jl = p.jobLv || {}, pas = (p.skills && Array.isArray(p.skills.passive)) ? p.skills.passive : [], out = [];
    pas.forEach(function (id, q) { var d = DEF[id]; if (d && lv >= PSLOT[q] && (p.npcLearn ? lv >= (p.npcLearn[id] || 999) : (jl[d.j] | 0) >= d.lv) && out.indexOf(id) < 0) out.push(id) /* NPC：依人物等級學會（npcLearn） */ });
    return out;
  }
  /* 現在輪到哪一種、透明度（切換時淡入淡出 0.3 秒） */
  function pick(list, t) {
    list = (list || []).filter(function (id) { return DEF[id] }); /* 沒有定義光環樣式的靈氣（例如教皇的聖域守護）就不畫，避免整個畫面卡住 */
    if (!list.length) return null;
    var P = 2500, k = Math.floor(t / P) % list.length, u = t % P, a = list.length > 1 ? Math.min(1, u / 300, (P - u) / 300) : 1;
    return { d: DEF[list[k]], a: Math.max(0, a) };
  }
  function px(ctx, x, y, s, c, a) { if (a <= 0) return; ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = c; var z = Math.max(1, Math.round(s)); ctx.fillRect(Math.round(x * s), Math.round(y * s), z, z) }
  function pat(ctx, x, y, s, rows, c, a) { rows.forEach(function (r, j) { for (var i = 0; i < r.length; i++) if (r.charAt(i) === 'X') px(ctx, x + i, y + j, s, c, a) }) }
  var SHIELD = ['XXX', 'XXX', '.X.'], RUNE = ['.X.', 'X.X', '.X.'], STAR = ['.X.', 'XXX', '.X.'];
  var CROSS = ['.....X.....', '....XXX....', '.....X.....', '.....X.....', '.X...X...X.', 'XXXXXXXXXXX', '.X...X...X.', '.....X.....', '.....X.....', '....XXX....', '.....X.....'];
  /* 英勇靈氣（持有者）：兩圈金色同心圓，白光沿圓順時針／逆時針流動（像虔誠靈氣）；十字比外圈略長，白光從中心往外、再從外往內平順流動 */
  function crossRing(ctx, x, y, s, t, d, A, K) {
    var G = d.c[1], W = '#ffffff';
    [[15.5, 4.9, 1], [12, 3.8, -1]].forEach(function (r, ri) { var n = Math.round(r[0] * 4.2 * K), sp = r[2] * t / 900; for (var i = 0; i < n; i++) { var an = i / n * Math.PI * 2, h = Math.pow(Math.max(0, Math.cos(an - sp), Math.cos(an - sp - Math.PI)), 8), xx = x + Math.cos(an) * r[0] * K, yy = y + Math.sin(an) * r[1] * K;
      px(ctx, xx, yy, s, ri ? d.c[0] : G, A * (.5 + .2 * h)); if (h > .02) px(ctx, xx, yy, s, W, A * h * .9) } });
    var L = 18 * K, V = 6 * K, p = (1 - Math.cos(t / 750)) / 2, glow = function (r) { return Math.exp(-Math.pow((r - p) / .2, 2)) };
    function dot(xx, yy, r, a0) { px(ctx, xx, yy, s, G, A * a0); var g = glow(r); if (g > .02) px(ctx, xx, yy, s, W, A * g * .95) }
    /* 十字：每一臂是兩條平行線的外輪廓（中間淡淡填金），臂端是三瓣梅花狀的圓頭輪廓 */
    for (var i = 2; i <= L - 2; i++) [-1, 1].forEach(function (sg) { var r = i / L; dot(x + sg * i, y - 1, r, .8); dot(x + sg * i, y + 1, r, .8); px(ctx, x + sg * i, y, s, G, A * .25) });
    for (var j = 1.5; j <= V - 1.5; j += .5) [-1, 1].forEach(function (sg) { var r = j / V; dot(x - 2, y + sg * j, r, .8); dot(x + 2, y + sg * j, r, .8); px(ctx, x - 1, y + sg * j, s, G, A * .25); px(ctx, x, y + sg * j, s, G, A * .25); px(ctx, x + 1, y + sg * j, s, G, A * .25) });
    for (var c = -1; c <= 1; c++) px(ctx, x + c, y, s, G, A * .3);
    function lobe(cx, cy, rx, ry) { for (var k = 0; k < 10; k++) { var an = k / 10 * Math.PI * 2; dot(cx + Math.cos(an) * rx, cy + Math.sin(an) * ry, 1, .85) } px(ctx, cx, cy, s, G, A * .35) }
    [-1, 1].forEach(function (sg) { lobe(x + sg * (L + 1.5), y, 1.8, 1.2); lobe(x + sg * (L - .5), y - 1.8, 1.6, 1); lobe(x + sg * (L - .5), y + 1.8, 1.6, 1);
      lobe(x, y + sg * (V + 1.2), 1.8, 1); lobe(x - 2.4, y + sg * (V - .3), 1.5, .9); lobe(x + 2.4, y + sg * (V - .3), 1.5, .9) });
    ctx.globalAlpha = 1;
  }
  /* 真理靈光（持有者）：腳下紫色六芒星法陣（外圈＋內圈＋兩個三角形），四顆閃爍的十字星芒沿外圈轉 */
  function hexRing(ctx, x, y, s, t, d, A, K) {
    var RX = 17 * K, RY = 5.4 * K, rot = t / 2600;
    function E(an, r) { return [x + Math.cos(an) * RX * r, y + Math.sin(an) * RY * r] }
    function seg(p, q, c, a) { var n = Math.max(2, Math.round(Math.hypot(q[0] - p[0], (q[1] - p[1]) * 2) * 1.4)); for (var i = 0; i <= n; i++) px(ctx, p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n, s, c, a) }
    var N = Math.round(60 * K); for (var i = 0; i < N; i++) { var an = i / N * Math.PI * 2, p = E(an, 1), h = Math.pow(Math.max(0, Math.cos(an - t / 900)), 8); px(ctx, p[0], p[1], s, h > .3 ? d.c[0] : d.c[1], A * (.75 + .25 * h)) }
    var N2 = Math.round(44 * K); for (var i2 = 0; i2 < N2; i2++) { var a2 = i2 / N2 * Math.PI * 2, p2 = E(a2, .8); px(ctx, p2[0], p2[1], s, d.c[1], A * .6) }
    var br = .85 + .15 * Math.sin(t / 600);
    for (var tri = 0; tri < 2; tri++) { var P = []; for (var k = 0; k < 3; k++) P.push(E(rot + tri * Math.PI / 3 + k * Math.PI * 2 / 3 - Math.PI / 2, .8)); for (var k2 = 0; k2 < 3; k2++) seg(P[k2], P[(k2 + 1) % 3], tri ? d.c[0] : '#ffffff', A * br) }
    for (var j = -RX + 2; j <= RX - 2; j++) { var w = Math.sqrt(1 - (j / RX) * (j / RX)) * RY; for (var kk = -Math.floor(w) + 1; kk < w; kk++) px(ctx, x + j, y + kk, s, d.c[1], A * .16) }
    for (var st = 0; st < 4; st++) { var an3 = st / 4 * Math.PI * 2 + t / 1500, p3 = E(an3, 1), tw = .5 + .5 * Math.sin(t / 170 + st * 1.7), L = 2 + Math.round(tw * 3), a3 = A * (.7 + .3 * tw);
      for (var r = -L; r <= L; r++) { px(ctx, p3[0] + r, p3[1], s, Math.abs(r) < 1 ? '#ffffff' : d.c[1], a3 * (1 - Math.abs(r) / (L + 1) * .5)); if (r) px(ctx, p3[0], p3[1] + r, s, d.c[1], a3 * (1 - Math.abs(r) / (L + 1) * .5)) } px(ctx, p3[0], p3[1], s, '#ffffff', a3) }
    ctx.globalAlpha = 1;
  }
  /* 亡咒法陣（持有者）：外圈白綠、內圈暗綠，三個小圓（2/3 在大圓內）裡有符文，兩兩小圓之間的外圈上也有小符文；整體偏透明、慢慢轉 */
  var CRUNE = [['.X.', 'XX.', '.X.', '.X.'], ['X..', '.X.', 'XX.', '.X.'], ['.X.', 'XXX', '.X.', '.X.'], ['.XX', '.X.', 'XX.', '.X.'], ['X.X', '.X.', '.X.', 'X.X']];
  function curseRing(ctx, x, y, s, t, d, A, K) {
    A *= .6; var RX = 15.5 * K, RY = 4.9 * K, rot = t / 3200;
    function E(an, r) { return [x + Math.cos(an) * RX * r, y + Math.sin(an) * RY * r] }
    var N = Math.round(58 * K); for (var i = 0; i < N; i++) { var an = i / N * Math.PI * 2, p = E(an, 1), h = Math.pow(Math.max(0, Math.cos(an - t / 1100)), 8); px(ctx, p[0], p[1], s, h > .3 ? '#ffffff' : d.c[0], A * (.6 + .3 * h)) }
    var N2 = Math.round(48 * K); for (var i2 = 0; i2 < N2; i2++) { var a2 = i2 / N2 * Math.PI * 2, p2 = E(a2, .86); px(ctx, p2[0], p2[1], s, d.c[2], A * .85) }
    for (var j = -RX + 2; j <= RX - 2; j++) { var w = Math.sqrt(1 - (j / RX) * (j / RX)) * RY; for (var kk = -Math.floor(w) + 1; kk < w; kk++) px(ctx, x + j, y + kk, s, d.c[2], A * .18) }
    var r = .27, dd = 1 - r / 3, br = .8 + .2 * Math.sin(t / 650);
    for (var k = 0; k < 3; k++) { var ak = rot - Math.PI / 2 + k * Math.PI * 2 / 3, c = E(ak, dd), rx = RX * r, ry = RY * r * 1.25, n = Math.round(18 * K);
      for (var q = -Math.floor(rx) + 1; q < rx; q++) { var w2 = Math.sqrt(1 - (q / rx) * (q / rx)) * ry; for (var z = -Math.floor(w2) + 1; z < w2; z++) px(ctx, c[0] + q, c[1] + z, s, d.c[2], A * .35) }
      for (var m = 0; m < n; m++) { var am = m / n * Math.PI * 2; px(ctx, c[0] + Math.cos(am) * rx, c[1] + Math.sin(am) * ry, s, d.c[0], A * br) }
      pat(ctx, c[0] - 1, c[1] - 2, s, CRUNE[k], d.c[1], A * br);
      for (var u = 0; u < 3; u++) { var au = ak + Math.PI / 3 + (u - 1) * .32, pu = E(au, .93); pat(ctx, pu[0] - 1, pu[1] - 1.5, s, CRUNE[(k + u + 2) % 5].slice(0, 3), d.c[1], A * .75) } }
    ctx.globalAlpha = 1;
  }
  /* 腳下光環：橢圓（寬 rx、高 ry），一圈淡色＋兩段亮的轉動弧；狂熱會一跳一跳 */
  function ring(ctx, x, y, s, t, list, faint, K) {
    K = K || 1; var q = pick(list, t); if (!q) return; var d = q.d, A = q.a * (faint ? .45 : 1), rx = 10 * K, ry = 3.2 * K, N = Math.round(40 * K);
    if (d.m === 'cross' && !faint) { crossRing(ctx, x, y, s, t, d, A, K); return }
    if (d.m === 'hex' && !faint) { hexRing(ctx, x, y, s, t, d, A, K); return }
    if (d.m === 'curse') { if (!faint) curseRing(ctx, x, y, s, t, d, A, K); return }
    /* 持有者：外面再一圈更大的同心光環（反方向轉、比較淡，用第三個顏色：審判是紅、虔誠是深藍） */
    if (!faint) for (var o = 0; o < Math.round(56 * K); o++) { var ao = o / Math.round(56 * K) * Math.PI * 2, so = -t / 1300, ho = Math.pow(Math.max(0, Math.cos(ao - so), Math.cos(ao - so - Math.PI)), 6);
      px(ctx, x + Math.cos(ao) * 14.5 * K, y + Math.sin(ao) * 4.6 * K, s, d.m === 'rainbow' ? d.c[Math.floor((o / 56 * 7 - t / 700 + 70) % 7)] : (ho > .5 ? d.c[1] : d.c[2]), q.a * (.25 + .45 * ho)) }
    var beat = d.m === 'ember' ? 1 + .12 * Math.max(0, Math.sin(t / 140)) : 1;
    for (var i = 0; i < N; i++) {
      var an = i / N * Math.PI * 2, xx = x + Math.cos(an) * rx * beat, yy = y + Math.sin(an) * ry * beat;
      var spin = t / 900, h1 = Math.cos(an - spin), h2 = Math.cos(an - spin - Math.PI), hi = Math.max(0, h1, h2), hl = Math.pow(hi, 6);
      var col = d.m === 'rainbow' ? d.c[Math.floor((i / N * 7 + t / 600) % 7)] : (hl > .5 ? d.c[0] : d.c[1]);
      px(ctx, xx, yy, s, col, A * (.38 + .55 * hl));
    }
    if (!faint) { var g2 = (d.m === 'blood' ? .22 : .12) * A; for (var j = -rx + 2; j <= rx - 2; j++) { var w = Math.sqrt(1 - (j / rx) * (j / rx)) * ry; for (var k = -Math.floor(w) + 1; k < w; k++) px(ctx, x + j, y + k, s, d.c[d.m === 'rainbow' ? 5 : 1], g2) } }
    ctx.globalAlpha = 1;
  }
  /* 往上飄的光點：4 顆，從光環上升約 16 格、淡出 */
  function motes(ctx, x, y, s, t, list, K) {
    K = K || 1; var q = pick(list, t); if (!q) return; var d = q.d, A = q.a, NM = d.m === 'blood' ? 11 : 4;/* 噬血光環的血滴比較多、看起來比較兇 */
    for (var i = 0; i < NM; i++) {
      var per = 1700 + i * 230, u = ((t + i * 520) % per) / per, cyc = Math.floor((t + i * 520) / per), ox = (((cyc * 7 + i * 5) % 15) - 7) * K * (NM > 4 ? 1.25 : 1), mx = x + ox + Math.sin(u * 5 + i) * 1, my = y - 1 - u * 16 * K, a = A * Math.sin(u * Math.PI) * .95;
      var c = d.m === 'rainbow' ? d.c[(cyc + i) % 7] : d.c[i % 2 ? 1 : 0];
      if (d.m === 'shield') { pat(ctx, mx - 1, my - 1, s, SHIELD, d.c[1], a); px(ctx, mx, my - 1, s, d.c[0], a) }
      else if (d.m === 'rune') { pat(ctx, mx - 1, my - 1, s, RUNE, c, a); px(ctx, mx, my, s, d.c[0], a * .6) }
      else if (d.m === 'curse') { pat(ctx, mx - 1, my - 2, s, CRUNE[(cyc + i) % 5], d.c[1], a * .7) }
      else if (d.m === 'hex') { pat(ctx, mx - 1, my - 1, s, STAR, d.c[1], a); px(ctx, mx, my, s, '#ffffff', a) }
      else if (d.m === 'star') { pat(ctx, mx - 1, my - 1, s, STAR, d.c[1], a); px(ctx, mx, my, s, '#ffffff', a) }
      else if (d.m === 'blood') { px(ctx, mx, my - 1, s, d.c[0], a); px(ctx, mx, my, s, d.c[1], a); px(ctx, mx, my + 1, s, d.c[1], a * .9); px(ctx, mx + 1, my + 1, s, d.c[2], a * .6) }
      else if (d.m === 'ember') { px(ctx, mx, my, s, u < .4 ? d.c[0] : d.c[1], a); if (Math.floor(t / 90 + i) % 3) px(ctx, mx, my + 1, s, d.c[2], a * .6) }
      else { px(ctx, mx, my, s, c, a); px(ctx, mx + 1, my, s, c, a * .6) }
    }
    ctx.globalAlpha = 1;
  }
  /* 現在這一刻的靈氣主色與透明度（角色頁做輪廓光暈用） */
  function color(list, t) { var q = pick(list, t); if (!q) return null; var d = q.d; return { c: d.m === 'rainbow' ? d.c[Math.floor(t / 400) % 7] : d.c[1], a: q.a } }
  g.Aura = { DEF: DEF, ids: ids, ring: ring, motes: motes, color: color };
})(this);
