// Firebase: Google sign-in + one character per account (players/{uid}, names/{nameKey}).
// Loaded as <script type="module">; exposes window.FB and fires a 'fb-ready' event.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signOut } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getFirestore, initializeFirestore, disableNetwork, enableNetwork, doc, getDoc, setDoc, updateDoc, runTransaction, serverTimestamp, collection, query, orderBy, limit, getDocs, writeBatch, arrayUnion, arrayRemove, onSnapshot, increment, where, deleteField, documentId, deleteDoc } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const app = initializeApp({
  apiKey: 'AIzaSyDOaardrrtoqBHH7-KOc-OPu9cY2yuHS_E',
  authDomain: 'bigadventure-8033f.firebaseapp.com',
  projectId: 'bigadventure-8033f',
  storageBucket: 'bigadventure-8033f.firebasestorage.app',
  messagingSenderId: '732488307020',
  appId: '1:732488307020:web:412ea31fc4ecb9f6473fe9'
});
const auth = getAuth(app);
// iPhone Safari 開著頁面一陣子（尤其切到背景、螢幕關掉再回來）連線偶爾會卡住、存檔一直等不到回應：
// 讓 Firestore 自動判斷要不要改用長輪詢；回到頁面時、或存檔逾時時，把連線斷掉重連一次
let db; try { db = initializeFirestore(app, { experimentalAutoDetectLongPolling: true }); } catch (e) { db = getFirestore(app); }
let kicking = null; const netKick = () => kicking || (kicking = disableNetwork(db).then(() => enableNetwork(db)).catch(() => {}).finally(() => { setTimeout(() => { kicking = null; }, 3000); }));
let hiddenAt = 0; document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') hiddenAt = Date.now(); else if (hiddenAt && Date.now() - hiddenAt > 30000) netKick(); });

let firstUser;
const tmo = (pr, ms = 10000) => Promise.race([pr, new Promise((_, rej) => setTimeout(() => { netKick(); rej(Object.assign(new Error('timeout'), { code: 'timeout' })); }, ms))]);/* 存檔逾時：順便把連線重連，卡住的寫入通常就會送出去 */
const ready = new Promise(res => { const off = onAuthStateChanged(auth, u => { firstUser = u; off(); res(u); }); });

// ---- speed-ups: local copy of my player doc (page switches show instantly, then re-check in the background), timeouts ----
const ME_KEY = 'bigadv:me', ME_TTL = 5 * 60 * 1000, LIST_KEY = 'bigadv:list', LIST_TTL = 45 * 1000;
const ser = o => { if (o && typeof o === 'object') { if (typeof o.toMillis === 'function') return o.toMillis(); if (o._methodName) return Date.now(); if (Array.isArray(o)) return o.map(ser); const r = {}; for (const k in o) r[k] = ser(o[k]); return r; } return o; };
const meGet = () => { try { const c = JSON.parse(localStorage.getItem(ME_KEY) || 'null'); return c && c.uid && c.player ? c : null; } catch (e) { return null; } };
const meSet = (uid, player) => { try { localStorage.setItem(ME_KEY, JSON.stringify({ uid, t: Date.now(), player: ser(player) })); } catch (e) {} };
const meClear = () => { try { localStorage.removeItem(ME_KEY); sessionStorage.removeItem(LIST_KEY); } catch (e) {} };
/* 寫入成功後同步本機快取；欄位名稱有點（例如 'jobLv.job07'）時要寫進巢狀的地方，不然快取裡的職業等級會是舊的 */
const mePatch = fields => { const c = meGet(); if (!c) return; try { const f = ser(fields); Object.keys(f).forEach(k => { const ps = k.split('.'); let o = c.player; for (let i = 0; i < ps.length - 1; i++) { if (!o[ps[i]] || typeof o[ps[i]] !== 'object') o[ps[i]] = {}; o = o[ps[i]]; } o[ps[ps.length - 1]] = f[k]; }); c.t = Date.now(); localStorage.setItem(ME_KEY, JSON.stringify(c)); } catch (e) {} };
const withTimeout = (pr, ms) => new Promise((res, rej) => { const t = setTimeout(() => { const e = new Error('timeout'); e.code = 'timeout'; rej(e); }, ms); pr.then(v => { clearTimeout(t); res(v); }, e => { clearTimeout(t); rej(e); }); });
const say = t => { const e = document.getElementById('loading'); if (e) e.textContent = t; };

const nameKeyOf = n => String(n || '').trim().toLowerCase();

const FB = {
  ready,                                   // Promise<user|null> (first auth state)
  user: () => auth.currentUser,
  inApp: () => /Line\/|FBAN|FBAV|Instagram|MicroMessenger|; wv\)/i.test(navigator.userAgent),
  async signIn() { meClear(); const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); return (await signInWithPopup(auth, p)).user; },
  signOut: () => { meClear(); return signOut(auth); },
  async getPlayer(uid) { const s = await getDoc(doc(db, 'players', uid)); return s.exists() ? s.data() : null; },
  nameKeyOf,
  validName(n) { n = String(n || '').trim(); if (!n) return '請先寫下名字。'; if (Array.from(n).length > 10) return '名字最多 10 個字。'; if (/[\/]/.test(n) || n === '.' || n === '..') return '名字不能包含「/」。'; return ''; },
  async nameTaken(n) { const s = await getDoc(doc(db, 'names', nameKeyOf(n))); return s.exists(); },
  // {active, max, full}; missing setup docs count as full so nobody slips past the cap
  async capacity() {
    const [s, c] = await Promise.all([getDoc(doc(db, 'meta', 'stats')), getDoc(doc(db, 'meta', 'config'))]);
    const active = s.exists() ? (s.data().active | 0) : 0, max = c.exists() ? (c.data().maxPlayers | 0) : 0;
    return { active, max, full: !s.exists() || !c.exists() || active >= max };
  },
  async createPlayer(data) {
    const u = auth.currentUser; if (!u) throw new Error('not-signed-in');
    const name = String(data.name).trim(), key = nameKeyOf(name);
    const statsRef = doc(db, 'meta', 'stats'), cfgRef = doc(db, 'meta', 'config');
    await runTransaction(db, async tx => {
      const s = await tx.get(statsRef), c = await tx.get(cfgRef), n = await tx.get(doc(db, 'names', key));
      if (!s.exists() || !c.exists()) { const e = new Error('setup-missing'); e.code = 'setup-missing'; throw e; }
      const active = s.data().active | 0;
      if (active >= (c.data().maxPlayers | 0)) { const e = new Error('full'); e.code = 'full'; throw e; }
      if (n.exists()) { const e = new Error('name-taken'); e.code = 'name-taken'; throw e; }
      tx.set(doc(db, 'players', u.uid), Object.assign({}, data, { name, nameKey: key, createdAt: serverTimestamp(), lastSeen: serverTimestamp() }));
      tx.set(doc(db, 'names', key), { uid: u.uid });
      tx.update(statsRef, { active: active + 1 });
    });
  },
  // Saves fields on the signed-in player's own document (appearance, weapon, job, point allocation ...).
  // 營地「想說的話」(最多 50 字);時間用伺服器時間
  async saySet(text) { await ready; const u = auth.currentUser; if (!u) throw new Error('not-signed-in'); const t = String(text).slice(0, 50); await updateDoc(doc(db, 'players', u.uid), { say: t, sayAt: serverTimestamp() }); mePatch({ say: t, sayAt: Date.now() }); },
  // 餵寵物：好感等級 +1、餅乾減少（cookies 與 pets.<id>.lv 一起寫入；規則檢查等級只能 +1、餅乾只能減少）
  async feedPet(id, lv, cookiesLeft) { await ready; const u = auth.currentUser; if (!u) throw new Error('not-signed-in'); await tmo(updateDoc(doc(db, 'players', u.uid), { cookies: cookiesLeft, ['pets.' + id + '.lv']: lv })); const c = meGet(); const pets = Object.assign({}, (c && c.player.pets) || {}); pets[id] = Object.assign({}, pets[id], { lv }); mePatch({ cookies: cookiesLeft, pets }); },
  // 帳棚：寵物「邀請進帳棚」開關（只改 pets.<id>.tent）
  async setPetTent(id, on) { await ready; const u = auth.currentUser; if (!u) throw new Error('not-signed-in'); await tmo(updateDoc(doc(db, 'players', u.uid), { ['pets.' + id + '.tent']: !!on })); const c = meGet(); const pets = Object.assign({}, (c && c.player.pets) || {}); pets[id] = Object.assign({}, pets[id], { tent: !!on }); mePatch({ pets }); },
  // 營地跑馬燈公告：meta/notice = {text, on}；只有管理者能寫
  async noticeGet() { await ready; const s = await withTimeout(getDoc(doc(db, 'meta', 'notice')), 8000); return s.exists() ? s.data() : null; },
  async noticeSet(text, on) { await ready; if (!auth.currentUser) throw new Error('not-signed-in'); await tmo(setDoc(doc(db, 'meta', 'notice'), { text: String(text || '').slice(0, 200), on: !!on })); },
  // 怪物強度倍率：meta/difficulty = {hp, atk}（0.5～2，預設 1）；所有人可讀、只有管理者能寫
  async difficultyGet() { await ready; const s = await withTimeout(getDoc(doc(db, 'meta', 'difficulty')), 6000); const d = s.exists() ? s.data() : {}; const f = v => { v = Number(v); return v >= 0.5 && v <= 2 ? v : 1; }; return { hp: f(d.hp), atk: f(d.atk) }; },
  async difficultySet(hp, atk) { await ready; if (!auth.currentUser) throw new Error('not-signed-in'); await tmo(setDoc(doc(db, 'meta', 'difficulty'), { hp: Number(hp), atk: Number(atk) })); },
  // 鍛造存檔被擋時的檢查：用 REST 讀原始型別，找出哪個欄位不合規則（小數型別的鍛造石或武器等級可以自動修正）
  async forgeCheck() { await ready; const u = auth.currentUser; if (!u) return { why: ['沒有登入'] }; const why = [], fix = { stones: null, lv: {} };
    const tk = await u.getIdToken(); const rr = await withTimeout(fetch('https://firestore.googleapis.com/v1/projects/bigadventure-8033f/databases/(default)/documents/players/' + u.uid, { headers: { Authorization: 'Bearer ' + tk } }), 8000); const j = await rr.json(), F = j.fields || {};
    const ty = v => v ? Object.keys(v)[0] : '無', nv = v => v ? Number(v.integerValue != null ? v.integerValue : v.doubleValue) : 0;
    if (F.stones && !('integerValue' in F.stones)) { why.push('鍛造石存成了' + ty(F.stones)); fix.stones = Math.max(0, Math.floor(nv(F.stones))); }
    const W = (F.weapons && F.weapons.mapValue && F.weapons.mapValue.fields) || {}, OK = ['weapon01','weapon02','weapon03','weapon04','weapon05','weapon06','weapon07','weapon08'];
    Object.keys(W).forEach(k => { if (OK.indexOf(k) < 0) { why.push('武器清單有不認得的項目 ' + k); return; } const w = (W[k].mapValue && W[k].mapValue.fields) || {};
      if (w.lv && !('integerValue' in w.lv)) { why.push(k + ' 等級存成了' + ty(w.lv)); fix.lv[k] = Math.min(100, Math.max(1, Math.floor(nv(w.lv)))); }
      const lv = nv(w.lv) || 1, pts = w.pts && w.pts.arrayValue ? (w.pts.arrayValue.values || []) : null;
      if (pts) { if (pts.length !== 3 || pts.some(x => !('integerValue' in x))) why.push(k + ' 淬火點數格式不對'); else if (pts.reduce((a, x) => a + Number(x.integerValue), 0) * 5 > lv) why.push(k + ' 淬火點數超過上限'); }
      const en = w.ench && w.ench.arrayValue ? (w.ench.arrayValue.values || []) : []; if (en.length > (lv >= 75 ? 3 : lv >= 60 ? 2 : lv >= 30 ? 1 : 0)) why.push(k + ' 符文數量超過上限'); });
    return { why, fix, fixable: fix.stones != null || Object.keys(fix.lv).length > 0, types: 'stones=' + ty(F.stones) }; },
  // 鍛造存檔：鍛造石（只能減少）與各武器等級（只能增加）、淬火點數、附魔同一次寫入；lvs = {武器u_sn: {lv,pts,ench}}
  async myFresh() { await ready; const u = auth.currentUser; if (!u) throw new Error('not-signed-in'); const p = await withTimeout(FB.getPlayer(u.uid), 12000); if (p) meSet(u.uid, p); return p ? ser(p) : null; },
  // 營地跑馬燈公告：meta/notice = {text, on}；只有管理者能寫
  async noticeGet() { await ready; const s = await withTimeout(getDoc(doc(db, 'meta', 'notice')), 8000); return s.exists() ? s.data() : null; },
  async noticeSet(text, on) { await ready; if (!auth.currentUser) throw new Error('not-signed-in'); await tmo(setDoc(doc(db, 'meta', 'notice'), { text: String(text || '').slice(0, 200), on: !!on })); },
  // 營地羊皮紙公告：board/{id} = {title, text, at}；大家都能讀（營地抓最近 20 則），只有管理者能新增、修改、刪除
  async boardList(n) { await ready; const qs = await withTimeout(getDocs(query(collection(db, 'board'), orderBy('at', 'desc'), limit(n || 20))), 8000); return qs.docs.map(d => { const x = d.data() || {}; return { id: d.id, title: String(x.title || ''), text: String(x.text || ''), at: x.at && x.at.toMillis ? x.at.toMillis() : 0 }; }); },
  async boardAdd(title, text) { await ready; if (!auth.currentUser) throw new Error('not-signed-in'); const r = doc(collection(db, 'board')); await tmo(setDoc(r, { title: String(title || '').slice(0, 40), text: String(text || '').slice(0, 2000), at: serverTimestamp() })); return r.id; },
  async boardEdit(id, title, text) { await ready; if (!auth.currentUser) throw new Error('not-signed-in'); await tmo(updateDoc(doc(db, 'board', id), { title: String(title || '').slice(0, 40), text: String(text || '').slice(0, 2000) })); },
  async boardDel(id) { await ready; if (!auth.currentUser) throw new Error('not-signed-in'); await tmo(deleteDoc(doc(db, 'board', id))); },
  // 怪物強度倍率：meta/difficulty = {hp, atk}（0.5～2，預設 1）；所有人可讀、只有管理者能寫
  async difficultyGet() { await ready; const s = await withTimeout(getDoc(doc(db, 'meta', 'difficulty')), 6000); const d = s.exists() ? s.data() : {}; const f = v => { v = Number(v); return v >= 0.5 && v <= 2 ? v : 1; }; return { hp: f(d.hp), atk: f(d.atk) }; },
  async difficultySet(hp, atk) { await ready; if (!auth.currentUser) throw new Error('not-signed-in'); await tmo(setDoc(doc(db, 'meta', 'difficulty'), { hp: Number(hp), atk: Number(atk) })); },
  /* 秘境專用倍率（meta/rift）：疊在全域怪物強度倍率上面，只影響秘境；範圍 0.5～3 */
  async riftMulGet() { await ready; const s = await withTimeout(getDoc(doc(db, 'meta', 'rift')), 6000); const d = s.exists() ? s.data() : {}; const f = v => { v = Number(v); return v >= 0.5 && v <= 3 ? v : 1; }; return { hp: f(d.hp), atk: f(d.atk) }; },
  async riftMulSet(hp, atk) { await ready; if (!auth.currentUser) throw new Error('not-signed-in'); await tmo(setDoc(doc(db, 'meta', 'rift'), { hp: Number(hp), atk: Number(atk) })); },
  // 獎勵等級遞減：meta/reward = {step, cut, floor}（戰力每超過建議等級 step 級，經驗與鍛造石少 cut，最低保留 floor）；所有人可讀、只有管理者能寫
  async rewardGet() { await ready; const s = await withTimeout(getDoc(doc(db, 'meta', 'reward')), 6000); const d = s.exists() ? s.data() : {}; const st = parseInt(d.step, 10), c = Number(d.cut), f = Number(d.floor);
    return { step: st >= 1 && st <= 50 ? st : 3, cut: c >= 0 && c <= 1 ? c : 0.1, floor: f >= 0 && f <= 1 ? f : 0.1 }; },
  async rewardSet(step, cut, floor) { await ready; if (!auth.currentUser) throw new Error('not-signed-in'); await tmo(setDoc(doc(db, 'meta', 'reward'), { step: parseInt(step, 10), cut: Number(cut), floor: Number(floor) })); },
  // 鍛造存檔被擋時的檢查：用 REST 讀原始型別，找出哪個欄位不合規則（小數型別的鍛造石或武器等級可以自動修正）
  async forgeCheck(lvs, spent) { await ready; const u = auth.currentUser; if (!u) return { why: ['沒有登入'] }; const why = [], fix = { stones: null, lv: {} };
    const tk = await u.getIdToken(); const rr = await withTimeout(fetch('https://firestore.googleapis.com/v1/projects/bigadventure-8033f/databases/(default)/documents/players/' + u.uid, { headers: { Authorization: 'Bearer ' + tk } }), 8000); if (!rr.ok) return { why: ['讀不到伺服器資料（HTTP ' + rr.status + '）'], stale: [], fix, fixable: false }; const j = await rr.json(), F = j.fields || {}; const stale = [];
    const ty = v => v ? Object.keys(v)[0] : '無', nv = v => v ? Number(v.integerValue != null ? v.integerValue : v.doubleValue) : 0;
    if (F.stones && !('integerValue' in F.stones)) { why.push('鍛造石存成了' + ty(F.stones)); fix.stones = Math.max(0, Math.floor(nv(F.stones))); }
    const W = (F.weapons && F.weapons.mapValue && F.weapons.mapValue.fields) || {}, OK = ['weapon01','weapon02','weapon03','weapon04','weapon05','weapon06','weapon07','weapon08'];
    Object.keys(W).forEach(k => { if (OK.indexOf(k) < 0) { why.push('武器清單有不認得的項目 ' + k); return; } const w = (W[k].mapValue && W[k].mapValue.fields) || {};
      if (w.lv && !('integerValue' in w.lv)) { why.push(k + ' 等級存成了' + ty(w.lv)); fix.lv[k] = Math.min(100, Math.max(1, Math.floor(nv(w.lv)))); }
      const lv = nv(w.lv) || 1, pts = w.pts && w.pts.arrayValue ? (w.pts.arrayValue.values || []) : null;
      if (pts) { if (pts.length !== 3 || pts.some(x => !('integerValue' in x))) why.push(k + ' 淬火點數格式不對'); else if (pts.reduce((a, x) => a + Number(x.integerValue), 0) * 5 > lv) why.push(k + ' 淬火點數超過上限'); }
      const en = w.ench && w.ench.arrayValue ? (w.ench.arrayValue.values || []) : []; if (en.length > (lv >= 75 ? 3 : lv >= 60 ? 2 : lv >= 30 ? 1 : 0)) why.push(k + ' 符文數量超過上限'); });
    /* 這次要寫入的附魔：規則要求新版帳號、同一把不重複、每個符文至少 1 片碎片、數量不超過格數 */
    if ((spent | 0) > 0 && nv(F.stones) < spent) stale.push('鍛造石不夠（伺服器 ' + nv(F.stones) + '）');
    Object.keys(lvs || {}).forEach(k => { const w = (W[k] && W[k].mapValue && W[k].mapValue.fields) || {}; if (w.lv && nv(w.lv) > ((lvs[k] || {}).lv | 0)) stale.push(k + ' 伺服器是 Lv' + nv(w.lv)); });
    const RS = (F.rs && F.rs.mapValue && F.rs.mapValue.fields) || {}, rv = F.runeV ? nv(F.runeV) : 0;
    Object.keys(lvs || {}).forEach(k => { const v = lvs[k] || {}, en = Array.isArray(v.ench) ? v.ench : [], lv = v.lv | 0 || 1, w = (W[k] && W[k].mapValue && W[k].mapValue.fields) || {};
      const old = w.ench && w.ench.arrayValue ? (w.ench.arrayValue.values || []).map(x => x.stringValue) : [];
      if (JSON.stringify(old) === JSON.stringify(en)) return;
      if (rv !== 2) why.push('帳號還沒轉成新版符文（runeV=' + rv + '）');
      if (new Set(en).size !== en.length) why.push(k + ' 同一個符文裝了兩次');
      en.forEach(id => { if (!(RS[id] && nv(RS[id]) >= 1)) why.push(k + ' 的 ' + id + ' 在資料庫裡沒有碎片'); });
      if (en.length > (lv >= 75 ? 3 : lv >= 60 ? 2 : lv >= 30 ? 1 : 0)) why.push(k + ' 符文數量超過 Lv' + lv + ' 的格數'); });
    return { why, stale, fix, fixable: fix.stones != null || Object.keys(fix.lv).length > 0, types: 'stones=' + ty(F.stones) }; },
  // 鍛造存檔：鍛造石用「減少花掉的量」寫入（不寫絕對值），手機上的舊快取不會蓋掉伺服器上的數字
  async saveForge(spent, lvs, fix) { await ready; const u = auth.currentUser; if (!u) throw new Error('not-signed-in'); const f = {}; if (fix && fix.stones != null) f.stones = Math.max(0, fix.stones - spent); else if (spent > 0) f.stones = increment(-spent); if (fix && fix.lv) Object.keys(fix.lv).forEach(k => { if (!lvs[k]) f['weapons.' + k + '.lv'] = fix.lv[k]; }); Object.keys(lvs).forEach(k => { const v = lvs[k]; f['weapons.' + k + '.lv'] = v.lv; f['weapons.' + k + '.pts'] = v.pts; f['weapons.' + k + '.ench'] = v.ench; }); await tmo(updateDoc(doc(db, 'players', u.uid), f)); const c = meGet(); const weapons = Object.assign({}, (c && c.player.weapons) || {}); Object.keys(lvs).forEach(k => { weapons[k] = Object.assign({}, weapons[k], lvs[k]); }); mePatch({ stones: Math.max(0, ((c && c.player.stones) | 0) - spent), weapons }); },
  // 符文碎片兌換：x 的碎片 −10、id 的碎片 +1（increment，不怕快取舊）
  async runeConvert(x, id) { await ready; const u = auth.currentUser; if (!u) throw new Error('not-signed-in');
    /* 先讀最新的碎片數，寫入換算後的數字（不用 increment，理由同秘境） */
    const s0 = await withTimeout(getDoc(doc(db, 'players', u.uid)), 10000); const d = s0.exists() ? s0.data() : {}, rs0 = d.rs || {};
    if ((rs0[x] | 0) < 10) throw Object.assign(new Error('碎片不足'), { code: 'not-enough' });
    await tmo(updateDoc(doc(db, 'players', u.uid), { ['rs.' + x]: (rs0[x] | 0) - 10, ['rs.' + id]: (rs0[id] | 0) + 1, rsFrom: x, rsTo: id }));
    const rs = Object.assign({}, rs0); rs[x] = (rs[x] | 0) - 10; rs[id] = (rs[id] | 0) + 1; mePatch({ rs }); },
  // 符文改版遷移：所有武器的附魔清空，標記 runeV = 2（只做一次）
  async runeMigrate(ks) { await ready; const u = auth.currentUser; if (!u) throw new Error('not-signed-in'); const f = { runeV: 2 }; (ks || []).forEach(k => { f['weapons.' + k + '.ench'] = []; }); await tmo(updateDoc(doc(db, 'players', u.uid), f)); const c = meGet(), weapons = Object.assign({}, (c && c.player.weapons) || {}); (ks || []).forEach(k => { weapons[k] = Object.assign({}, weapons[k], { ench: [] }); }); mePatch({ runeV: 2, weapons }); },
  // 秘境勝利：碎片用 increment 加上去、這間的最高等級往前、今天的次數（日期換了就從 1 算），同一次寫入；第一次打秘境也順便做符文遷移
  /* 秘境：讀資料庫裡最新的今日次數、進度、碎片（管理後台改過時，畫面上的快取會是舊的） */
  async riftState() { await ready; const u = auth.currentUser; if (!u) return null; const s0 = await withTimeout(getDoc(doc(db, 'players', u.uid)), 8000); if (!s0.exists()) return null; const d = s0.data(), o = { riftDay: d.riftDay || '', riftN: d.riftN | 0, rift: d.rift || {}, rs: d.rs || {}, runeV: d.runeV | 0 }; mePatch(o); return o; },
  async riftWin(r) { await ready; const u = auth.currentUser; if (!u) throw new Error('not-signed-in');
    /* 存檔前先讀一次自己的最新資料：今日次數、這間房的進度、是否已轉新版都以資料庫為準（避免畫面上的資料過期，例如管理後台剛改過） */
    let d = {}; try { const s0 = await withTimeout(getDoc(doc(db, 'players', u.uid)), 10000); d = s0.exists() ? s0.data() : {}; } catch (e) { d = null; }
    if (d) { r = Object.assign({}, r); const used = d.riftDay === r.day ? (d.riftN | 0) : 0; r.n = used + 1; const ob = ((d.rift || {})[r.room]) | 0; r.best = r.lv && r.lv > ob ? r.lv : 0; r.migrate = (d.runeV | 0) >= 2 ? null : Object.keys(d.weapons || {}); }
    const f = { riftAt: serverTimestamp(), riftDay: r.day, riftN: r.n, riftRm: r.room, riftDbg: deleteField() };
    /* 碎片寫入「加完之後的數字」而不是 increment：規則對巢狀欄位的 increment 做加減比對會失敗（秘境除錯查出來的） */
    Object.keys(r.shards || {}).forEach(k => { f['rs.' + k] = d ? (((d.rs || {})[k]) | 0) + r.shards[k] : increment(r.shards[k]); }); if (r.best) f['rift.' + r.room] = r.best;
    if (r.migrate) { f.runeV = 2; (r.migrate || []).forEach(k => { f['weapons.' + k + '.ench'] = []; }); }
    try { await tmo(updateDoc(doc(db, 'players', u.uid), f)); } catch (e) { try { e.why = await this.riftWhy(r, d || {}); } catch (e2) { e.why = ['檢查失敗']; } throw e; }
    const c = meGet(), pl = (c && c.player) || {}, rs = Object.assign({}, (d && d.rs) || pl.rs || {}), rift = Object.assign({}, (d && d.rift) || pl.rift || {});
    Object.keys(r.shards || {}).forEach(k => { rs[k] = (rs[k] | 0) + r.shards[k]; }); if (r.best) rift[r.room] = r.best; const p2 = { rs, rift, riftDay: r.day, riftN: r.n }; if (r.migrate) p2.runeV = 2; mePatch(p2); return r; },
  /* 秘境存檔被擋時，照資料庫規則逐項檢查，找出是哪一條不符合 */
  async riftWhy(r, d) { const why = [], RK = [], WK = []; for (let i = 1; i <= 26; i++) RK.push('rune' + String(i).padStart(2, '0')); for (let i = 1; i <= 8; i++) WK.push('weapon0' + i);
    const at = d.riftAt && d.riftAt.toMillis ? d.riftAt.toMillis() : 0; if (at && Date.now() - at < 10000) why.push('距離上一場秘境存檔不到 10 秒');
    if (r.n > 10) why.push('今天已經打滿 10 次（資料庫 riftN=' + (d.riftN | 0) + '）');
    const bad = Object.keys(d.rs || {}).filter(k => RK.indexOf(k) < 0); if (bad.length) why.push('碎片裡有不認得的欄位：' + bad.join('、'));
    const tot = Object.keys(r.shards || {}).reduce((a, k) => a + r.shards[k], 0); if (tot < 2 || tot > 5) why.push('這場碎片共 ' + tot + ' 片（規則要 2～5）');
    if (r.pool && Object.keys(r.shards || {}).some(k => r.pool.indexOf(k) < 0)) why.push('掉落的碎片不在這間房的符文池');
    const rb = Object.keys(d.rift || {}).filter(k => !/^r[1-7]$/.test(k)); if (rb.length) why.push('秘境進度有不認得的房間：' + rb.join('、'));
    const ob = ((d.rift || {})[r.room]) | 0; if (r.best && (r.best % 10 || r.best > 200 || r.best > ob + 10)) why.push('進度 Lv' + r.best + ' 跳太多（資料庫是 Lv' + ob + '）');
    if (r.migrate) { const wb = Object.keys(d.weapons || {}).filter(k => WK.indexOf(k) < 0); if (wb.length) why.push('武器裡有不認得的欄位：' + wb.join('、')); }
    try { const tk = await auth.currentUser.getIdToken(); const rr = await withTimeout(fetch('https://firestore.googleapis.com/v1/projects/bigadventure-8033f/databases/(default)/documents/players/' + auth.currentUser.uid, { headers: { Authorization: 'Bearer ' + tk } }), 8000); const j = await rr.json(), F = j.fields || {};
      const rsF = F.rs && F.rs.mapValue && F.rs.mapValue.fields || {}; Object.keys(rsF).forEach(k => { if (!('integerValue' in rsF[k])) why.push(k + ' 碎片存成了小數或其他型別'); });
      const rfF = F.rift && F.rift.mapValue && F.rift.mapValue.fields || {}; Object.keys(rfF).forEach(k => { if (!('integerValue' in rfF[k])) why.push('秘境進度 ' + k + ' 不是整數'); });
      if (F.riftN && !('integerValue' in F.riftN)) why.push('riftN 不是整數'); } catch (e) { }
    if (!why.length) why.push('資料檢查都正常');
    why.push('存檔前：日=' + d.riftDay + ' 次=' + d.riftN + ' 隔=' + (at ? Math.round((Date.now() - at) / 1000) + '秒' : '無') + ' 版=' + (d.runeV | 0) + ' 武器=' + Object.keys(d.weapons || {}).join('/') + ' 進度=' + JSON.stringify(d.rift || {}) + ' 碎片=' + JSON.stringify(d.rs || {}) + '；寫入：房=' + r.room + ' 日=' + r.day + ' 次=' + r.n + ' 進度=' + r.best + ' 遷移=' + (r.migrate ? r.migrate.join('/') : '否') + ' 碎片+' + JSON.stringify(r.shards || {}));
    return why; },
  // 冒險勝利：自己的經驗、鍛造石（、寵物餅乾）用 increment 加上去，關卡進度往前；隊友的分成累積在自己（隊長）資料的 owe.<隊友uid> 裡，同一次寫入
  // 存檔前讀一次自己的最新資料：用最新的隊伍名單過濾隊友分成、檢查跟上一場的間隔；失敗時附上判斷到的原因（e.why）
  async advCheck(r) { await ready; const u = auth.currentUser; if (!u) return {}; const s = await withTimeout(getDoc(doc(db, 'players', u.uid)), 10000); const d = s.exists() ? s.data() : {};
    const at = d.advAt && d.advAt.toMillis ? d.advAt.toMillis() : 0, party = d.party || [], why = [];
    if (at && Date.now() - at < 20000) why.push('距離上一場存檔不到 20 秒');
    if ((r.share || []).some(m => party.indexOf(m.to) < 0)) why.push('隊伍名單已變動');
    const cur = ((d.adv || {})[r.area]) | 0; if (r.clear && r.clear > cur + 1) why.push('關卡進度跳太多（資料庫是第 ' + cur + ' 關）');
    ['exp', 'stones', 'cookies'].forEach(k => { if (d[k] != null && !Number.isInteger(d[k])) why.push(k + ' 不是整數（' + d[k] + '）'); });
    /* 用 REST 讀原始型別（SDK 分不出整數和小數）：規則要求 exp、stones、adv 是整數型別 */
    try { const tk = await u.getIdToken(); const rr = await withTimeout(fetch('https://firestore.googleapis.com/v1/projects/bigadventure-8033f/databases/(default)/documents/players/' + u.uid, { headers: { Authorization: 'Bearer ' + tk } }), 8000); const j = await rr.json(), F = j.fields || {};
      const ty = v => v ? Object.keys(v)[0] : '無'; const types = ['exp', 'stones', 'cookies', 'advAt', 'party', 'owe'].map(k => k + '=' + ty(F[k])); const ad = F.adv && F.adv.mapValue && F.adv.mapValue.fields || {}; types.push('adv.area01=' + ty(ad.area01));
      ['exp', 'stones', 'cookies'].forEach(k => { if (F[k] && !('integerValue' in F[k])) why.push(k + ' 存成了' + ty(F[k]) + '（規則要整數）'); }); if (ad.area01 && !('integerValue' in ad.area01)) why.push('adv.area01 存成了' + ty(ad.area01));
      /* 掃整份資料：存成 NaN／Infinity 的欄位，每次比對新舊時都會被當成「有改動」，任何存檔都會被規則擋下 */
      const bad = []; (function walk(o, path) { Object.keys(o || {}).forEach(k => { const v = o[k], pth = path ? path + '.' + k : k; if (!v || typeof v !== 'object') return;
        if ('doubleValue' in v && !isFinite(Number(v.doubleValue))) bad.push(pth + '=' + v.doubleValue);
        else if (v.mapValue) walk(v.mapValue.fields, pth); else if (v.arrayValue) (v.arrayValue.values || []).forEach((x, i) => walk({ [i]: x }, pth)); }); })(F, '');
      if (bad.length) why.push('有欄位存成無效數字：' + bad.slice(0, 5).join('、'));
      /* 關卡進度：規則要求只能有 area01～03、每章都是整數且不超過 20；任何一章不合格，所有冒險存檔都會被擋 */
      const AD = (F.adv && F.adv.mapValue && F.adv.mapValue.fields) || {};
      Object.keys(AD).forEach(k => { const v = AD[k]; if (!/^area0[1-8]$/.test(k)) why.push('關卡進度有規則不認得的章節 ' + k); else if (!('integerValue' in v)) why.push('關卡進度 ' + k + ' 存成了' + ty(v)); else if (Number(v.integerValue) > 20) why.push('關卡進度 ' + k + ' = ' + v.integerValue + '（規則上限 20）'); });
      why.types = types.join(' '); } catch (e) { why.types = 'REST 讀取失敗 ' + (e && e.message); }
    return { party, at, why, types: why.types, cur, adv: d.adv || {} }; }, /* cur = 資料庫裡這一章目前的進度（換手機打過時會比這台新） */
  async advWin(r) { await ready; const u = auth.currentUser; if (!u) throw new Error('not-signed-in'); const f = { exp: increment(r.exp), stones: increment(r.stones), advAt: serverTimestamp() };
    if (r.cookie) f.cookies = increment(1); if (r.clear) f['adv.' + r.area] = r.clear;
    (r.share || []).forEach(m => { f['owe.' + m.to + '.exp'] = increment(m.exp); f['owe.' + m.to + '.stones'] = increment(m.stones); });
    await tmo(updateDoc(doc(db, 'players', u.uid), f)); const c = meGet(), pl = (c && c.player) || {}, adv = Object.assign({}, pl.adv || {}); if (r.clear) adv[r.area] = r.clear;
    mePatch({ exp: (pl.exp | 0) + r.exp, stones: (pl.stones | 0) + r.stones, cookies: (pl.cookies | 0) + (r.cookie ? 1 : 0), adv }); },
  // 隊友分成：讀把我加進隊伍的隊長們，看各自累積了多少（owe.<我的uid>）
  // 加速：隊長名單先用本機快取（不用先等伺服器讀自己的資料）；自己的最新資料與所有隊長的資料「同時」讀，
  //       隊長用一個查詢一次讀完（documentId in [...]，一次最多 30 位），不再一人一個請求
  async shareList() { await ready; const u = auth.currentUser; if (!u) return { list: [], claims: {} };
    const c0 = meGet(), cached = c0 && c0.uid === u.uid ? c0.player : null;
    const fresh = withTimeout(FB.getPlayer(u.uid), 10000).catch(() => withTimeout(FB.getPlayer(u.uid), 12000)).catch(() => null);
    const leadersOf = me => { const cur = ((me && me.leaders) || []).slice(0, 5), past = ((me && me.pastLeaders) || []); return { cur, past, ls: cur.concat(past.filter(l => cur.indexOf(l) < 0).slice(-10)) }; };
    const readMany = async ids => { const out = []; for (let i = 0; i < ids.length; i += 30) { const part = ids.slice(i, i + 30), q = query(collection(db, 'players'), where(documentId(), 'in', part));
        const snap = await withTimeout(getDocs(q), 10000).catch(() => withTimeout(getDocs(q), 12000)); snap.forEach(d => out.push(Object.assign({ uid: d.id }, ser(d.data())))); } return out; };
    let me = cached; if (!me) { me = await fresh; if (!me) { const e = new Error('timeout'); e.code = 'timeout'; throw e; } }
    let L = leadersOf(me);
    const [docs0, me2] = await Promise.all([L.ls.length ? readMany(L.ls) : Promise.resolve([]), fresh]);
    let docs = docs0;
    if (me2) { me = me2; meSet(u.uid, me2); const L2 = leadersOf(me2), extra = L2.ls.filter(l => L.ls.indexOf(l) < 0); L = L2; if (extra.length) docs = docs.concat(await readMany(extra).catch(() => [])); }
    /* 現在的隊長補記到 pastLeaders（被移出後還能領以前累積的分成）；最多保留最近 20 位；背景寫入，不卡讀信 */
    const miss = L.cur.filter(l => L.past.indexOf(l) < 0); if (miss.length && me2) { const np = L.past.concat(miss).slice(-20); updateDoc(doc(db, 'players', u.uid), { pastLeaders: np }).catch(() => {}); }
    docs = docs.filter(d => L.ls.indexOf(d.uid) >= 0);
    return { list: docs.map(d => { const o = (d.owe || {})[u.uid] || {}; return { uid: d.uid, name: d.name, exp: o.exp | 0, stones: o.stones | 0, past: L.cur.indexOf(d.uid) < 0 }; }).filter(x => !x.past || x.exp || x.stones), claims: ser((me && me.claims) || {}) }; },
  // 領取某位隊長那邊的分成：自己加經驗、鍛造石並記下領取時間；隊長那邊的 owe.<我> 刪掉（同一批寫入，規則核對金額與每天早上 6 點的領取週期）
  async shareClaim(L) { await ready; const u = auth.currentUser; if (!u) throw new Error('not-signed-in'); const lr = doc(db, 'players', L), mr = doc(db, 'players', u.uid);
    const got = await tmo(runTransaction(db, async tx => { const ls = await tx.get(lr); const o = ((ls.exists() && ls.data().owe) || {})[u.uid] || {}; const e = o.exp | 0, st = o.stones | 0;
      tx.update(mr, { exp: increment(e), stones: increment(st), ['claims.' + L]: serverTimestamp(), claimFrom: L }); tx.update(lr, { ['owe.' + u.uid]: deleteField() }); return { exp: e, stones: st }; }));
    const c = meGet(), pl = (c && c.player) || {}, claims = Object.assign({}, pl.claims || {}); claims[L] = Date.now(); mePatch({ exp: (pl.exp | 0) + got.exp, stones: (pl.stones | 0) + got.stones, claims }); return got; },
  // 管理後台（admin/ 頁面用；寫入是否允許由 Firestore 規則依管理者 email 決定）
  async adminList(n) { await ready; const s = await withTimeout(getDocs(query(collection(db, 'players'), orderBy('lastSeen', 'desc'), limit(n || 200))), 15000); return s.docs.map(d => Object.assign({ uid: d.id }, ser(d.data()))); },
  // 管理後台：所有人的組隊分紅（owe）歸零；回傳清掉幾位。需要 Firestore 規則的管理者欄位清單包含 'owe'
  async adminClearOwe() { await ready; if (!auth.currentUser) throw new Error('not-signed-in');
    const s = await withTimeout(getDocs(collection(db, 'players')), 20000), hit = s.docs.filter(d => { const o = d.data().owe; return o && typeof o === 'object' && Object.keys(o).length; });
    for (let i = 0; i < hit.length; i += 400) { const b = writeBatch(db); hit.slice(i, i + 400).forEach(d => b.update(d.ref, { owe: deleteField() })); await withTimeout(b.commit(), 20000); }
    return hit.length; },
  async adminUpdate(uid, fields) { await ready; if (!auth.currentUser) throw new Error('not-signed-in'); await updateDoc(doc(db, 'players', uid), fields); },
  // ---- 組隊：leader doc `party`(最多 3 個隊員 uid，全隊 4 人)、member doc `leaders`(把我放進隊伍的隊長 uid，最多 5 個)，兩邊用 batch 一起寫 ----
  async getPlayers(uids) { await ready; return Promise.all((uids || []).map(u => withTimeout(getDoc(doc(db, 'players', u)), 10000).then(s => s.exists() ? Object.assign({ uid: u }, ser(s.data())) : null).catch(() => null))); },
  async partyAdd(uid) { await ready; const u = auth.currentUser; if (!u) throw new Error('not-signed-in'); const b = writeBatch(db); b.update(doc(db, 'players', u.uid), { party: arrayUnion(uid) }); b.update(doc(db, 'players', uid), { leaders: arrayUnion(u.uid), pastLeaders: arrayUnion(u.uid) }); await tmo(b.commit()); const c = meGet(); mePatch({ party: ((c && c.player.party) || []).filter(x => x !== uid).concat(uid) }); },
  async partyRemove(uid) { await ready; const u = auth.currentUser; if (!u) throw new Error('not-signed-in'); const b = writeBatch(db); b.update(doc(db, 'players', u.uid), { party: arrayRemove(uid) }); b.update(doc(db, 'players', uid), { leaders: arrayRemove(u.uid) }); await tmo(b.commit()); const c = meGet(); mePatch({ party: ((c && c.player.party) || []).filter(x => x !== uid) }); },
  async partyLeave(leaderUid) { await ready; const u = auth.currentUser; if (!u) throw new Error('not-signed-in'); const b = writeBatch(db); b.update(doc(db, 'players', u.uid), { leaders: arrayRemove(leaderUid) }); b.update(doc(db, 'players', leaderUid), { party: arrayRemove(u.uid) }); await tmo(b.commit()); const c = meGet(); mePatch({ leaders: ((c && c.player.leaders) || []).filter(x => x !== leaderUid) }); },
  // ---- 營地聊天：chat/s00..s29 輪流覆蓋(只留 30 則)，chat/meta.n 是已發言總數；聊天視窗開著才監聽 ----
  chatListen(cb, onErr) { return onSnapshot(query(collection(db, 'chat'), orderBy('at', 'desc'), limit(30)), s => cb(s.docs.map(d => { const v = d.data(); return { id: d.id, uid: v.uid, name: v.name, jobSn: v.jobSn, text: v.text, at: v.at && v.at.toMillis ? v.at.toMillis() : Date.now() }; })), e => onErr && onErr(e)); },
  async chatSend(text, name, jobSn) {
    await ready; const u = auth.currentUser; if (!u) throw new Error('not-signed-in');
    const t = String(text).replace(/\s+/g, ' ').trim().slice(0, 50); if (!t) return;
    const metaRef = doc(db, 'chat', 'meta'), pRef = doc(db, 'players', u.uid);
    await tmo(runTransaction(db, async tx => {
      const m = await tx.get(metaRef), n = m.exists() ? (m.data().n | 0) : 0, id = 's' + String(n % 30).padStart(2, '0');
      tx.set(doc(db, 'chat', id), { uid: u.uid, name, jobSn: jobSn || '', text: t, at: serverTimestamp() });
      tx.set(metaRef, { n: n + 1 });
      tx.update(pRef, { chatAt: serverTimestamp() });
    }));
    mePatch({ chatAt: Date.now() });
  },
  // ---- 幻獸孵蛋(實境頁)：beastEggs、hatch {egg, m}、beasts [{sp, name, at}]；規則在 firestore.rules 的 beastOk ----
  async beastHatchStart(egg) { await ready; const u = auth.currentUser; if (!u) throw new Error('not-signed-in');
    const p = await FB.myFresh(); if (!p) throw new Error('no-player'); if (p.hatch) throw new Error('busy');
    if ((p.beasts || []).length >= 6) throw new Error('full'); const n = ((p.beastEggs || {})[egg]) | 0; if (n < 1) throw new Error('no-egg');
    const f = {}; f['beastEggs.' + egg] = n - 1; f.hatch = { egg, m: 0 }; await tmo(updateDoc(doc(db, 'players', u.uid), f)); mePatch(f); return f; },
  async beastHatchStep(m) { await ready; const u = auth.currentUser; if (!u) throw new Error('not-signed-in');
    const f = { 'hatch.m': Math.min(2000, Math.round(m)) }; await tmo(updateDoc(doc(db, 'players', u.uid), f)); mePatch(f); return f['hatch.m']; },
  netKick() { return netKick(); },
  async beastHatchDone(name) { await ready; const u = auth.currentUser; if (!u) throw new Error('not-signed-in');
    const nm = String(name || '').trim().slice(0, 8); if (!nm) throw new Error('no-name');
    // 網路慢時多等一下、多試一次；寫入逾時不一定是失敗（可能晚一點才送到），所以逾時後再讀一次看有沒有孵好
    const fresh = async () => { for (let i = 0; i < 2; i++) { try { const p = await withTimeout(FB.getPlayer(u.uid), i ? 20000 : 12000); if (p) meSet(u.uid, p); return p ? ser(p) : null; } catch (e) { if (i) throw e; await netKick(); } } };/* 第一次逾時就重連再讀 */
    const doneOn = p => { const L = (p && p.beasts) || []; const b = L[L.length - 1]; return p && !p.hatch && b && b.name === nm ? b : null; };
    const fin = p => { const c = meGet(); if (c) { delete c.player.hatch; c.player.beasts = p.beasts; try { localStorage.setItem(ME_KEY, JSON.stringify(c)); } catch (e) {} } };
    let p = await fresh(); if (!p) throw new Error('no-player');
    const got = doneOn(p); if (got) { fin(p); return got; }/* 上一次其實已經存進去了 */
    if (!p.hatch || (p.hatch.m || 0) < 2000) throw new Error('not-ready');
    const b = { sp: p.hatch.egg, name: nm, at: Date.now() }, nb = (p.beasts || []).concat([b]);
    /* 新的一隻用 arrayUnion 接在最後：原本的幻獸由伺服器保留，不從手機重寫（避免手機上的資料跟伺服器有一點點不同就被規則擋下） */
    try { await tmo(updateDoc(doc(db, 'players', u.uid), { hatch: deleteField(), beasts: arrayUnion(b) }), 15000); }
    catch (e) { if (e && e.code === 'timeout') { await netKick(); const p2 = await fresh().catch(() => null); const g2 = doneOn(p2); if (g2) { fin(p2); return g2; } }
      if (e && e.code === 'permission-denied') { try { e.why = await FB.hatchWhy(b); } catch (e2) { e.why = ['檢查失敗']; } } throw e; }
    fin({ beasts: nb }); return b; },
  // 孵化完成被規則擋下時：用 REST 讀伺服器上的原始資料（看得到整數／小數型別），逐項對照規則 beastOk 找原因
  async hatchWhy(b) { await ready; const u = auth.currentUser; if (!u) return ['沒有登入']; const why = [];
    const tk = await u.getIdToken(); const rr = await withTimeout(fetch('https://firestore.googleapis.com/v1/projects/bigadventure-8033f/databases/(default)/documents/players/' + u.uid, { headers: { Authorization: 'Bearer ' + tk } }), 8000);
    if (!rr.ok) return ['讀不到伺服器資料（HTTP ' + rr.status + '）']; const F = (await rr.json()).fields || {};
    const ty = v => v ? Object.keys(v)[0].replace('Value', '') : '無', nv = v => v ? Number(v.integerValue != null ? v.integerValue : v.doubleValue) : NaN;
    const H = F.hatch && F.hatch.mapValue ? (F.hatch.mapValue.fields || {}) : null;
    if (!H) why.push('伺服器上沒有孵化中的蛋（hatch=' + ty(F.hatch) + '）');
    else { if (!(nv(H.m) >= 2000)) why.push('伺服器進度 ' + nv(H.m) + ' 公尺（' + ty(H.m) + '）'); const eg = H.egg && H.egg.stringValue; if (eg !== b.sp) why.push('蛋的元素不同（伺服器 ' + eg + '）'); const hk = Object.keys(H).filter(k => k !== 'egg' && k !== 'm'); if (hk.length) why.push('hatch 多了欄位 ' + hk.join('、')); }
    if (F.beasts && !F.beasts.arrayValue) why.push('beasts 不是清單（' + ty(F.beasts) + '）');
    const L = F.beasts && F.beasts.arrayValue ? (F.beasts.arrayValue.values || []) : []; if (L.length >= 6) why.push('已經有 ' + L.length + ' 隻');
    if (!b.name || Array.from(b.name).length > 8) why.push('名字長度不對');
    why.push('幻獸 ' + L.length + ' 隻、欄位 ' + Object.keys(F).length + ' 個'); return why; },
  // 照料幻獸：先讀最新資料，再由 fn(玩家資料) 算出要寫的欄位（餵養要用最新的素材數量；規則 beastEditOk 會核對）
  async beastEdit(fn) { await ready; const u = auth.currentUser; if (!u) throw new Error('not-signed-in');
    const p = await FB.myFresh(); if (!p) throw new Error('no-player'); const f = fn(p); if (!f) throw new Error('bad-op');
    try { await tmo(updateDoc(doc(db, 'players', u.uid), f)); }
    catch (e) { if (e && e.code === 'permission-denied' && f.bOp) { try { e.why = await FB.beastWhy(f); } catch (e2) { e.why = ['檢查失敗']; } } throw e; }
    mePatch(f); return f; },
  // 照料幻獸被規則擋下時：用 REST 讀伺服器原始資料（看得到型別），把這次要寫的跟伺服器上的逐項比對，列出差在哪
  async beastWhy(f) { await ready; const u = auth.currentUser; if (!u) return ['沒有登入']; const tk = await u.getIdToken();
    const rr = await withTimeout(fetch('https://firestore.googleapis.com/v1/projects/bigadventure-8033f/databases/(default)/documents/players/' + u.uid, { headers: { Authorization: 'Bearer ' + tk } }), 8000);
    if (!rr.ok) return ['讀不到伺服器資料（HTTP ' + rr.status + '）']; const F = (await rr.json()).fields || {};
    const jv = v => { if (!v) return undefined; if ('integerValue' in v) return 'i' + v.integerValue; if ('doubleValue' in v) return 'd' + v.doubleValue; if ('stringValue' in v) return 's' + v.stringValue; if ('booleanValue' in v) return 'b' + v.booleanValue; if ('nullValue' in v) return 'null';
      if ('arrayValue' in v) return '[' + (v.arrayValue.values || []).map(jv).join(',') + ']'; if ('mapValue' in v) { const m = v.mapValue.fields || {}; return '{' + Object.keys(m).sort().map(k => k + ':' + jv(m[k])).join(',') + '}'; } return '?' + Object.keys(v)[0]; };
    const lv = x => { if (x == null) return 'null'; if (typeof x === 'number') return (Number.isInteger(x) ? 'i' : 'd') + x; if (typeof x === 'string') return 's' + x; if (typeof x === 'boolean') return 'b' + x; if (Array.isArray(x)) return '[' + x.map(lv).join(',') + ']'; return '{' + Object.keys(x).sort().map(k => k + ':' + lv(x[k])).join(',') + '}'; };
    const op = f.bOp || {}, i = op.i | 0, why = ['動作 ' + op.t + ' 第' + i + '隻'], OB = (F.beasts && F.beasts.arrayValue && F.beasts.arrayValue.values) || [], NB = f.beasts || [];
    if (OB.length !== NB.length) why.push('隻數 ' + OB.length + '→' + NB.length);
    OB.forEach((v, k) => { if (k !== i && jv(v) !== lv(NB[k])) why.push('第' + k + '隻被改到'); });
    const o = (OB[i] && OB[i].mapValue && OB[i].mapValue.fields) || {}, n = NB[i] || {};
    Object.keys(Object.assign({}, o, n)).forEach(k => { const a = jv(o[k]), b = n[k] === undefined ? undefined : lv(n[k]); if (a !== b) why.push(k + ' ' + (a === undefined ? '無' : a) + '→' + (b === undefined ? '無' : b)); });
    if (f.beastMat) { const M = (F.beastMat && F.beastMat.mapValue && F.beastMat.mapValue.fields) || {}; Object.keys(Object.assign({}, M, f.beastMat)).forEach(k => { const a = jv(M[k]), b = f.beastMat[k] === undefined ? undefined : lv(f.beastMat[k]); if (a !== b) why.push(k + ' ' + a + '→' + b); }); }
    why.push('bOp ' + jv(F.bOp) + '→' + lv(op));
    if (op.t === 'evo') { try { const p = await FB.myFresh(), ob = (p.beasts || [])[i] || {}, nb = NB[i] || {}, COL = { fire: 'red', ice: 'blue', bolt: 'yellow', wind: 'teal', leaf: 'green', sun: 'gold', moon: 'purple' };
        const base = { ob, nb, om: p.beastMat || {}, nm: f.beastMat || {}, c: COL[ob.sp] || 'purple' }, out = [];
        for (const t of ['ok', 'st', 'diff', 'base', 'sk', 'mat', 'all']) { try { await tmo(setDoc(doc(db, 'ruledbg', u.uid), Object.assign({ t }, base)), 8000); out.push(t + '✓'); } catch (e3) { out.push(t + '✗'); } }
        why.push('診斷 ' + out.join(' ')); } catch (e4) { why.push('診斷失敗'); } }
    return why; },
  // 孵化送的一次屬性：還沒領過（沒有 fr）的幻獸，9 項裡平均隨機加 3 格（同一項可重複，滿 15 格的不會抽到）；回傳 [加了哪幾項的 key]
  async beastFree() { const got = []; await FB.beastEdit(p => { const L = (p.beasts || []).slice(), i = L.findIndex(b => b && !b.fr && !b.ev); if (i < 0) return null;
      const K = ['atk','dmg','crit','red','hp','res','eva','cdmg','ores'], st = Object.assign({}, L[i].st || {});
      for (let r = 0; r < 3; r++) { const open = K.filter(k => (st[k] | 0) < 15); if (!open.length) return null; const k = open[Math.floor(Math.random() * open.length)]; st[k] = (st[k] | 0) + 1; got.push(k); }
      L[i] = Object.assign({}, L[i], { st, fr: 1 }); got.unshift(i); return { beasts: L, bOp: { t: 'free', i } }; }); return got; },
  // 實境冒險勝利：經驗、同一顏色的幾種素材、可能一顆蛋、這個時段打倒的怪物點（規則 realWinOk）
  async realWin(r) { await ready; const u = auth.currentUser; if (!u) throw new Error('not-signed-in');
    const p = await FB.myFresh(); if (!p) throw new Error('no-player'); const ok = p.realK || { p: -1, k: [] };
    const k = ok.p === r.p ? (ok.k || []).slice() : []; if (k.indexOf(r.id) >= 0) { const e = new Error('already'); e.code = 'already'; throw e; } k.push(r.id);
    const rk = { p: r.p, k, c: r.col, m: r.mats, e: r.egg || '' }, f = { exp: increment(r.exp), realK: rk, realAt: serverTimestamp() }; Object.keys(r.mats).forEach(m => { f['beastMat.' + m] = increment(r.mats[m]); }); if (r.egg) f['beastEggs.' + r.egg] = increment(1);
    await tmo(updateDoc(doc(db, 'players', u.uid), f)); const bm = Object.assign({}, p.beastMat || {}), be = Object.assign({}, p.beastEggs || {}); Object.keys(r.mats).forEach(m => { bm[m] = (bm[m] | 0) + r.mats[m]; }); if (r.egg) be[r.egg] = (be[r.egg] | 0) + 1;
    mePatch({ exp: (p.exp | 0) + r.exp, realK: rk, beastMat: bm, beastEggs: be }); return rk; },
  async updatePlayer(fields) { await ready; const u = auth.currentUser; if (!u) throw new Error('not-signed-in'); await tmo(updateDoc(doc(db, 'players', u.uid), fields)); mePatch(fields); },
  // Rename: names must stay unique; at most 3 renames; the old name is released after success.
  async renamePlayer(newName) {
    await ready; const u = auth.currentUser; if (!u) throw new Error('not-signed-in');
    const name = String(newName).trim(), key = nameKeyOf(name), pRef = doc(db, 'players', u.uid);
    await runTransaction(db, async tx => {
      const p = await tx.get(pRef); if (!p.exists()) throw new Error('no-player');
      const d = p.data(), used = d.renames | 0;
      if (used >= 3) { const e = new Error('no-renames'); e.code = 'no-renames'; throw e; }
      const oldKey = d.nameKey || nameKeyOf(d.name);
      if (key !== oldKey) {
        const n = await tx.get(doc(db, 'names', key));
        if (n.exists()) { const e = new Error('name-taken'); e.code = 'name-taken'; throw e; }
        tx.set(doc(db, 'names', key), { uid: u.uid });
        tx.delete(doc(db, 'names', oldKey));
      }
      tx.update(pRef, { name, nameKey: key, renames: used + 1 });
    });
    mePatch({ name, nameKey: key, renames: (meGet() && meGet().player.renames | 0) + 1 });
  },
  // Marks the signed-in player as recently online (players/{uid}.lastSeen).
  async touch() { await ready; const u = auth.currentUser; if (!u) return; try { await updateDoc(doc(db, 'players', u.uid), { lastSeen: serverTimestamp() }); } catch (e) { console.warn('touch failed', e.code || e); } },
  // Most recently online players: [{uid, ...data, lastSeen: millis}]
  async listPlayers(n) {
    const key = LIST_KEY + ':' + (n || 30);
    try { const c = JSON.parse(sessionStorage.getItem(key) || 'null'); if (c && Date.now() - c.t < LIST_TTL) return c.list; } catch (e) {}
    const s = await withTimeout(getDocs(query(collection(db, 'players'), orderBy('lastSeen', 'desc'), limit(n || 30))), 12000);
    const list = s.docs.map(d => { const v = ser(d.data()); return Object.assign({ uid: d.id }, v, { lastSeen: v.lastSeen || 0 }); });
    try { sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), list })); } catch (e) {}
    return list;
  },

  // For game pages: resolves {user, player} or sends the visitor to login / registration.
  async requirePlayer(root) {
    const beat = () => { FB.touch(); if (!FB._beat) FB._beat = setInterval(() => { if (document.visibilityState === 'visible') FB.touch(); }, 5 * 60 * 1000); };
    const cached = meGet();
    if (cached && Date.now() - cached.t < ME_TTL) {
      // show the saved copy right away; check the account and refresh it in the background
      (async () => {
        try {
          const u = await withTimeout(ready, 20000);
          if (!u) { meClear(); location.replace(root); return; }
          if (u.uid !== cached.uid) { meClear(); location.reload(); return; }
          const p = await withTimeout(FB.getPlayer(u.uid), 20000);
          if (!p) { meClear(); location.replace(root + 'create/'); return; }
          if (p.disabled) { meClear(); location.replace(root); return; }
          meSet(u.uid, p); beat();
          if (JSON.stringify(ser(p)) !== JSON.stringify(cached.player)) window.dispatchEvent(new CustomEvent('fb-player-updated', { detail: ser(p) }));
        } catch (e) { console.warn('background check failed', e.code || e); }
      })();
      return { user: { uid: cached.uid }, player: cached.player, cached: true };
    }
    let lastErr;
    for (let i = 0; i < 2; i++) {
      try {
        const u = await withTimeout(ready, 10000);
        if (!u) { meClear(); location.replace(root); return new Promise(() => {}); }
        const p = await withTimeout(FB.getPlayer(u.uid), 10000);
        if (!p) { meClear(); location.replace(root + 'create/'); return new Promise(() => {}); }
        if (p.disabled) { meClear(); location.replace(root); return new Promise(() => {}); }
        meSet(u.uid, p); beat();
        return { user: u, player: p };
      } catch (e) { lastErr = e; if (i === 0) say('連線不穩，正在重試…'); }
    }
    const el = document.getElementById('loading');
    say('連線逾時，點一下重新載入'); if (el) { el.style.cursor = 'pointer'; el.addEventListener('click', () => location.reload()); }
    throw new Error('連線逾時，點一下重新載入（' + ((lastErr && (lastErr.code || lastErr.message)) || '') + '）');
  }
};
// 載入計時（網址加 ?perf=1 才有）：畫面左上角列出各段花的時間
// 加一次 ?perf=1 就會一直顯示（記在這台手機）；?perf=2 一樣顯示但 8 秒後自動收起；加 ?perf=0 關掉
try { const pm = location.search.match(/[?&]perf=([012])/); if (pm) { if (pm[1] === '0') localStorage.removeItem('perf'); else localStorage.setItem('perf', pm[1]); } } catch (e) {}
let perfOn = false, perfAuto = false; try { const pv = localStorage.getItem('perf'); perfOn = pv === '1' || pv === '2'; perfAuto = pv === '2'; } catch (e) {}
if (perfOn) {
  const P = window.__perf = window.__perf || [], mk = (n) => P.push([n, performance.now()]);
  mk('fb.js 載入完成'); ready.then(() => mk('登入確認完成'));
  Object.keys(FB).forEach((k) => { const f = FB[k]; if (typeof f !== 'function') return; let first = true;
    FB[k] = function () { const r = f.apply(this, arguments); if (first && r && r.then) { first = false; const t0 = performance.now(); r.then(() => P.push(['讀取 ' + k + '（' + Math.round(performance.now() - t0) + 'ms）', performance.now()]), () => {}) } return r } });
  const nv = performance.getEntriesByType('navigation')[0];
  const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:4px;top:4px;z-index:99999;background:rgba(0,0,0,.82);color:#9f9;font:11px/1.45 monospace;padding:6px 8px;white-space:pre;pointer-events:none;max-width:96vw';
  const draw = () => { const L = []; if (nv) { L.push('頁面下載完成 ' + Math.round(nv.responseEnd) + 'ms'); if (nv.domContentLoadedEventEnd) L.push('HTML 解析完成 ' + Math.round(nv.domContentLoadedEventEnd) + 'ms'); if (nv.loadEventEnd) L.push('所有檔案載完 ' + Math.round(nv.loadEventEnd) + 'ms') }
    P.slice().sort((a, b) => a[1] - b[1]).forEach((x) => L.push(x[0] + ' ' + Math.round(x[1]) + 'ms')); L.push('快取：' + (navigator.serviceWorker && navigator.serviceWorker.controller ? '有' : '無')); box.textContent = L.join('\n'); if (!box.isConnected && document.body) document.body.appendChild(box) };
  let n = 0; const iv = setInterval(() => { draw(); if (++n > (perfAuto ? 16 : 60)) { clearInterval(iv); if (perfAuto) box.remove(); } }, 500); // perf=1：一直留著（30 秒後停止更新）；perf=2：8 秒後自動收起
}
window.FB = FB;
window.dispatchEvent(new Event('fb-ready'));

// 離線快取（2026-12）：註冊網站根目錄的 sw.js；背景發現網站有新版時，右下角跳「有新版本，點此更新」
try {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register(new URL('../sw.js', import.meta.url).href, { updateViaCache: 'none' }).catch(() => {});
    precacheAll();
    let shown = false;
    navigator.serviceWorker.addEventListener('message', (ev) => {
      if (shown || !ev.data || ev.data.t !== 'ba-upd') return; shown = true;
      const b = document.createElement('button'); b.type = 'button'; b.textContent = '有新版本，點此更新';
      b.style.cssText = 'position:fixed;right:10px;bottom:10px;z-index:99999;font:inherit;font-size:13px;font-weight:900;color:#f0dfb8;background:#4a2a12;border:0;box-shadow:0 0 0 2px #1d1008;padding:8px 12px;cursor:pointer';
      b.onclick = () => location.reload(); document.body.appendChild(b);
    });
  }
} catch (e) {}

// 進遊戲時一次把各頁會用到的檔案抓進手機（清單：assets/precache.json，不含音樂、幻境地圖）；缺很多時顯示載入畫面和進度條
function precacheAll() {
  if (!window.caches) return;
  const base = new URL('../', import.meta.url).href;
  let ov = null, bar = null, txt = null;
  // 2026-12-23 加速：同一次開啟只檢查一次；改成一次列出快取清單來比對（原本 812 個檔案逐一比對要 1 秒以上，還會卡住同時在載的外觀圖）
  try { if (sessionStorage.getItem('pcOK')) return; } catch (e) {}
  const okFlag = () => { try { sessionStorage.setItem('pcOK', '1'); } catch (e) {} };
  fetch(base + 'assets/precache.json', { cache: 'no-cache' }).then((r) => r.json()).then((list) => caches.open('ba-v1').then((c) =>
    c.keys().then((ks) => { const have = new Set(ks.map((q) => { const x = new URL(q.url); return x.origin + x.pathname; })); return list.filter((u) => !have.has(new URL(base + u).origin + new URL(base + u).pathname)); }).then((miss) => {
      if (!miss.length) { okFlag(); return; }
      const N = miss.length; let done = 0, i = 0;
      if (N > 20) {
        ov = document.createElement('div');
        ov.style.cssText = 'position:fixed;inset:0;z-index:99998;background:#0c0a09;color:#f0dfb8;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;font-size:15px;font-weight:900';
        ov.innerHTML = '<div>正在準備冒險…</div><div style="width:220px;height:10px;background:#2a1709;box-shadow:0 0 0 2px #6e4528"><i style="display:block;height:100%;width:0;background:#d39a5c"></i></div><small style="font-size:12px;opacity:.8">第一次進來會比較久，之後切換頁面就很快</small><small style="font-size:12px"></small>';
        bar = ov.querySelector('i'); txt = ov.querySelectorAll('small')[1];
        (document.body || document.documentElement).appendChild(ov);
      }
      const one = () => { if (i >= N) return Promise.resolve(); const u = miss[i++];
        return fetch(base + u, { cache: 'no-cache' }).then((r) => { if (!r.ok) return; return r.blob().then((b) => { const h = new Headers(r.headers); h.set('sw-t', String(Date.now())); return c.put(base + u, new Response(b, { status: 200, headers: h })); }); }).catch(() => {})
          .then(() => { done++; if (bar) { bar.style.width = (done / N * 100).toFixed(1) + '%'; txt.textContent = done + ' / ' + N; } return one(); }); };
      return Promise.all([one(), one(), one(), one(), one(), one(), one(), one()]).then(okFlag);
    }))).catch(() => {}).then(() => { if (ov) ov.remove(); });
}
