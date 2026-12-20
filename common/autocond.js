/* 自動戰鬥：戰鬥技能格的使用條件（選單文字）
   - AutoCond.opts(sk)  → [[code, 文字]…]：依技能類型給選項（傷害、減益 = 攻擊類；恢復、增益 = 恢復輔助類）
   - AutoCond.def(sk)   → 這招的預設條件（恢復：有人生命低於 70%、增益：自己身上沒有這個增益、其他：無條件）
   - AutoCond.label(code, sk) → 顯示用文字（code 空字串 = 預設）
   判斷寫在 battle/engine.js 的 condOk，兩邊的 code 要一致 */
(function (g) {
  'use strict';
  var ATK = [['none', '無條件'], ['foe2', '敵人 2 隻以上'], ['foe3', '敵人 3 隻以上'], ['boss', '有首領時'], ['low50', '有敵人生命低於 50%'], ['low30', '有敵人生命低於 30%'], ['sp4', '自己 SP 4 以上']];
  var SUP = [['none', '無條件'], ['hp70', '我方有人生命低於 70%'], ['hp50', '我方有人生命低於 50%'], ['hp30', '我方有人生命低於 30%'], ['hp70x2', '我方 2 人以上生命低於 70%'], ['dead', '有隊友倒下'], ['debuff', '有隊友帶負面狀態'], ['nobuff', '自己身上沒有這個增益'], ['sp4', '自己 SP 4 以上']];
  var ALL = {}; ATK.concat(SUP).forEach(function (x) { ALL[x[0]] = x[1] });
  function ty(sk) { return sk ? (sk.ty || '') : '' }
  function sup(sk) { var t = ty(sk); return t === 'heal' || t === 'buff' }
  function def(sk) { var t = ty(sk); return t === 'heal' ? 'hp70' : t === 'buff' ? 'nobuff' : 'none' }
  function opts(sk) { return sup(sk) ? SUP : ATK }
  function label(code, sk) { return ALL[code || def(sk)] || '無條件' }
  g.AutoCond = { opts: opts, def: def, label: label };
})(typeof window !== 'undefined' ? window : this);
