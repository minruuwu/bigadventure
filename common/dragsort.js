/* 按住把手上下拖拉排序（技能書、NPC 技能設定共用）
   DragSort.bind(root, {box, item, handle, onMove(from, to)})
   - root：一直存在的外層（事件掛這裡，裡面重畫也沒關係）；box / item / handle：清單、每一格、把手的選擇器
   - 拖的時候清單加上 class dsing（CSS 用來把條件、說明收起來），放手才呼叫 onMove
   - 只有按把手才會拖，其他地方照樣能捲動；靠近上下邊緣自動捲動；把手聚焦時也能用鍵盤 ↑↓ */
(function (g) {
  'use strict';
  function scroller(e) { for (e = e.parentElement; e && e !== document.body; e = e.parentElement) { var o = getComputedStyle(e).overflowY; if ((o === 'auto' || o === 'scroll') && e.scrollHeight > e.clientHeight + 1) return e } return document.scrollingElement || document.documentElement }
  function bind(root, o) {
    var d = null;
    function items(box) { return Array.prototype.slice.call(box.querySelectorAll(o.item)) }
    function view(sc) { if (sc === document.scrollingElement || sc === document.documentElement) return { top: 0, bottom: innerHeight }; var r = sc.getBoundingClientRect(); return { top: Math.max(0, r.top), bottom: Math.min(innerHeight, r.bottom) } }
    function place() {
      var L = d.L, y = d.y - d.y0 + d.sc.scrollTop - d.s0 + d.base, lo = d.tops[0] - d.tops[d.from], hi = d.tops[L.length - 1] - d.tops[d.from]; y = Math.max(lo - 8, Math.min(hi + 8, y));
      var c = d.tops[d.from] + y, to = 0; for (var i = 0; i < L.length; i++) if (c >= d.tops[i] - d.h / 2) to = i; d.to = to;
      L.forEach(function (e, i) { e.style.transform = i === d.from ? 'translateY(' + y + 'px)' : i > d.from && i <= to ? 'translateY(' + -d.h + 'px)' : i < d.from && i >= to ? 'translateY(' + d.h + 'px)' : '' });
    }
    function tick() { if (!d) return; var v = view(d.sc), z = 56, k = d.y < v.top + z ? -(v.top + z - d.y) : d.y > v.bottom - z ? d.y - (v.bottom - z) : 0; if (k) { var b = d.sc.scrollTop; d.sc.scrollTop = b + Math.max(-10, Math.min(10, k / 5)); if (d.sc.scrollTop !== b) place() } d.raf = requestAnimationFrame(tick) }
    function down(e) {
      var h = e.target.closest && e.target.closest(o.handle); if (!h || d || (e.pointerType === 'mouse' && e.button > 0)) return; var it = h.closest(o.item), box = h.closest(o.box); if (!it || !box) return;
      e.preventDefault(); var L = items(box), sc = scroller(box), t0 = it.getBoundingClientRect().top;
      box.classList.add('dsing'); it.classList.add('dson');
      /* 收起條件後清單變短：先捲動補回來，不夠的用內距補，讓抓著的那格留在手指下 */
      var df = t0 - it.getBoundingClientRect().top; if (df) sc.scrollTop -= df; df = t0 - it.getBoundingClientRect().top; if (df > 0) { box.style.paddingTop = df + 'px'; df = t0 - it.getBoundingClientRect().top }
      var bt = box.getBoundingClientRect().top, tops = L.map(function (x) { return x.getBoundingClientRect().top - bt });
      d = { box: box, it: it, L: L, h: L.length > 1 ? tops[1] - tops[0] : it.offsetHeight, tops: tops, from: L.indexOf(it), to: L.indexOf(it), y0: e.clientY, y: e.clientY, sc: sc, s0: sc.scrollTop, base: df, id: e.pointerId };
      try { root.setPointerCapture(e.pointerId) } catch (x) { } place(); d.raf = requestAnimationFrame(tick);
    }
    function move(e) { if (!d || e.pointerId !== d.id) return; e.preventDefault(); d.y = e.clientY; place() }
    function clean() { cancelAnimationFrame(d.raf); d.L.forEach(function (x) { x.style.transform = '' }); d.it.classList.remove('dson'); d.box.classList.remove('dsing'); d.box.style.paddingTop = ''; try { root.releasePointerCapture(d.id) } catch (x) { } }
    function keep(i, top, sc) { var b = root.querySelector(o.box), x = b && items(b)[i]; if (x) sc.scrollTop += x.getBoundingClientRect().top - top } /* 條件展開後，剛放下的那格留在原本的高度 */
    function up(e) { if (!d || e.pointerId !== d.id) return; var q = d, top = q.box.getBoundingClientRect().top + q.tops[q.to]; clean(); d = null; if (q.to !== q.from) o.onMove(q.from, q.to); keep(q.to, top, q.sc) }
    function cancel(e) { if (!d || (e && e.pointerId !== d.id)) return; clean(); d = null }
    root.addEventListener('pointerdown', down); root.addEventListener('pointermove', move, { passive: false }); root.addEventListener('pointerup', up); root.addEventListener('pointercancel', cancel);
    root.addEventListener('click', function (e) { if (e.target.closest && e.target.closest(o.handle)) e.preventDefault() });
    root.addEventListener('contextmenu', function (e) { if (e.target.closest && e.target.closest(o.handle)) e.preventDefault() });
    root.addEventListener('keydown', function (e) { var h = e.target.closest && e.target.closest(o.handle); if (!h || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return; e.preventDefault(); var L = items(h.closest(o.box)), i = L.indexOf(h.closest(o.item)), j = i + (e.key === 'ArrowUp' ? -1 : 1); if (j < 0 || j >= L.length) return; o.onMove(i, j); var x = items(root.querySelector(o.box))[j]; x = x && x.querySelector(o.handle); if (x) x.focus() });
  }
  /* 陣列搬移：第 from 個移到第 to 個 */
  function mv(a, from, to) { var b = a.slice(); b.splice(to, 0, b.splice(from, 1)[0]); return b }
  g.DragSort = { bind: bind, mv: mv };
})(window);
