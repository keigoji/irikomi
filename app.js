'use strict';
// ============================================================ 入り込み記録
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const trimJ = s => String(s ?? '').replace(/^[\s\u3000]+|[\s\u3000]+$/g, '');

// ------------------------------------------------------------ 日付
const WD = '日月火水木金土';
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const pd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ymd(d); };
const dow = s => pd(s).getDay();
const mondayOf = s => addDays(s, -((dow(s) + 6) % 7));
const md = s => { const d = pd(s); return `${d.getMonth() + 1}/${d.getDate()}（${WD[d.getDay()]}）`; };
const todayS = () => ymd(new Date());
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
const daysBetween = (a, b) => Math.round((pd(b) - pd(a)) / 864e5);

// 日本の祝日（振替休日・国民の休日を含む）
const HOL = {};
function holidaysOf(y) {
  if (HOL[y]) return HOL[y];
  const h = {};
  const nthMon = (m, n) => { const d = new Date(y, m - 1, 1); const first = (8 - d.getDay()) % 7 + 1; return ymd(new Date(y, m - 1, first + (n - 1) * 7)); };
  const k = y - 1980, lp = Math.floor(k / 4);
  const fixed = { '1-1': '元日', '2-11': '建国記念の日', '2-23': '天皇誕生日', '4-29': '昭和の日', '5-3': '憲法記念日', '5-4': 'みどりの日', '5-5': 'こどもの日', '8-11': '山の日', '11-3': '文化の日', '11-23': '勤労感謝の日' };
  for (const [md_, n] of Object.entries(fixed)) { const [m, d] = md_.split('-').map(Number); h[ymd(new Date(y, m - 1, d))] = n; }
  h[nthMon(1, 2)] = '成人の日'; h[nthMon(7, 3)] = '海の日'; h[nthMon(9, 3)] = '敬老の日'; h[nthMon(10, 2)] = 'スポーツの日';
  h[ymd(new Date(y, 2, Math.floor(20.8431 + 0.242194 * k - lp)))] = '春分の日';
  h[ymd(new Date(y, 8, Math.floor(23.2488 + 0.242194 * k - lp)))] = '秋分の日';
  for (const d of Object.keys(h).sort()) {
    if (dow(d) === 0) { let x = addDays(d, 1); while (h[x]) x = addDays(x, 1); h[x] = '振替休日'; }
  }
  for (const d of Object.keys(h)) { const x = addDays(d, 2); if (h[x] && !h[addDays(d, 1)] && dow(addDays(d, 1)) !== 0) h[addDays(d, 1)] = '国民の休日'; }
  return (HOL[y] = h);
}
const holiday = s => holidaysOf(+s.slice(0, 4))[s] || '';

// ------------------------------------------------------------ 状態
const DEF_SUBJECTS = ['国語', '数学', '英語', '理科', '社会', '音楽', '美術', '保健体育', '技術', '家庭科', '道徳', '総合', '学活', '特活', '会議', '保健室対応'];
const DEF_TYPES = ['個別', 'TT', '机間', '抽出', '別室対応', '見守り'];
const DEFAULT = () => ({ settings: { grade: '1年生', title: '入り込み授業支援記録', recorder: '郷司', start: '2026-11-23', periods: 6, subjects: [...DEF_SUBJECTS], types: [...DEF_TYPES] }, days: {} });
let S = DEFAULT();
const ST = () => S.settings;
const fixSettings = s => { const d = DEFAULT().settings; s = Object.assign(d, s || {}); s.periods = Math.min(8, Math.max(1, +s.periods || 6)); if (!isDate(s.start)) s.start = d.start; return s; };

const pEmpty = p => !p || (!trimJ(p.s) && !(p.t && p.t.length) && !trimJ(p.c));
const periodsOf = d => Object.keys((d && d.p) || {}).map(Number).filter(n => !pEmpty(d.p[n])).sort((a, b) => a - b);
function dayClean(d) {
  const p = {};
  for (const [k, v] of Object.entries(d.p || {})) if (!pEmpty(v)) p[k] = { s: trimJ(v.s), t: [...new Set(v.t || [])], c: trimJ(v.c) };
  const o = { p };
  if (trimJ(d.memo)) o.memo = trimJ(d.memo);
  if (trimJ(d.label)) o.label = trimJ(d.label);
  if (d.off === true || d.off === false) o.off = d.off;
  if (d.extra) o.extra = true;
  return (Object.keys(p).length || o.memo || o.label || 'off' in o || o.extra) ? o : null;
}
const dayOff = s => { const d = S.days[s]; return d && (d.off === true || d.off === false) ? d.off : !!holiday(s); };
const dayLabel = s => { const d = S.days[s]; return (d && d.label) || (dayOff(s) ? holiday(s) : '') || ''; };
// 土日は翌週に含める（土曜参観→月曜振替のような使い方に合わせる）
const weekMon = s => dow(s) === 6 ? addDays(s, 2) : dow(s) === 0 ? addDays(s, 1) : mondayOf(s);
const weekNo = s => Math.floor(daysBetween(mondayOf(ST().start), weekMon(s)) / 7) + 1;
const weekMonday = n => addDays(mondayOf(ST().start), (n - 1) * 7);
// その週に表示する日：記録のある直前の土日＋月〜金
function weekCols(mon) {
  const out = [];
  for (let i = -2; i < 5; i++) { const s = addDays(mon, i); if (i >= 0 || S.days[s]) out.push(s); }
  return out;
}

// ------------------------------------------------------------ 保存
const LS = 'irikomi-state';
let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    if (CLOUD) pushDiff();
    else try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) { toast('保存できませんでした：' + e.message); }
  }, 150);
}
function setDay(date, fn) {
  const d = clone(S.days[date] || { p: {} });
  fn(d);
  const c = dayClean(d);
  if (c) S.days[date] = c; else delete S.days[date];
  save();
}

// ------------------------------------------------------------ 画面の部品
let toastTimer = null;
function toast(msg, undo) {
  const t = $('#toast');
  t.innerHTML = esc(msg) + (undo ? '<button>元に戻す</button>' : '');
  if (undo) t.querySelector('button').onclick = () => { t.classList.remove('show'); undo(); };
  t.classList.add('show'); clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), undo ? 5000 : 2600);
}
function openModal(html) { const m = $('#modal'); m.innerHTML = `<div class="sheet">${html}</div>`; m.hidden = false; m.onclick = e => { if (e.target === m) closeModal(); }; return m.firstChild; }
function closeModal() { const m = $('#modal'); m.hidden = true; m.innerHTML = ''; }
function confirmBox(msg, ok = 'OK', danger = false) {
  return new Promise(res => {
    const el = openModal(`<p style="white-space:pre-wrap">${esc(msg)}</p><div class="acts"><button class="btn" id="cn">やめる</button><button class="btn ${danger ? 'danger' : 'pri'}" id="ok">${esc(ok)}</button></div>`);
    $('#cn', el).onclick = () => { closeModal(); res(false); };
    $('#ok', el).onclick = () => { closeModal(); res(true); };
  });
}
const badges = t => (t || []).map(x => `<span class="bd">${esc(x)}</span>`).join('');

// ------------------------------------------------------------ ルーティング
function go(h) { if (location.hash === h) render(); else location.hash = h; }
window.addEventListener('hashchange', () => { closeModal(); render(); });
function render() {
  const [, tab = 'day', arg = ''] = location.hash.split('/');
  $$('#tabs a').forEach(a => a.classList.toggle('on', a.dataset.t === tab));
  const main = $('#main'); main.className = tab === 'week' ? 'wide' : '';
  const V = { day: viewDay, week: viewWeek, stats: viewStats, data: viewData, settings: viewSettings }[tab] || viewDay;
  V(main, decodeURIComponent(arg));
}

// ------------------------------------------------------------ 日の記録
let curDay = null;
function defaultDay() {
  let s = todayS();
  if ((dow(s) === 0 || dow(s) === 6) && !S.days[s]) s = addDays(s, dow(s) === 6 ? -1 : -2); // 土日は直前の金曜
  return s;
}
const isSchoolDayCandidate = s => (dow(s) !== 0 && dow(s) !== 6) || !!S.days[s];
function stepDay(s, dir) { let x = addDays(s, dir); for (let i = 0; i < 10 && !isSchoolDayCandidate(x); i++) x = addDays(x, dir); return x; }

function viewDay(main, arg) {
  const s = isDate(arg) ? arg : (curDay || defaultDay());
  curDay = s;
  const d = S.days[s] || { p: {} };
  const off = dayOff(s), lab = dayLabel(s), we = dow(s) === 0 || dow(s) === 6;
  const n = ST().periods;
  let cards = '';
  for (let i = 1; i <= n; i++) {
    const p = d.p && d.p[i];
    cards += pEmpty(p)
      ? `<button class="pc" data-p="${i}"><span class="no">${i}<small>校時</small></span><span class="body"><span class="empty">＋ 記録する</span></span></button>`
      : `<button class="pc filled" data-p="${i}"><span class="no">${i}<small>校時</small></span><span class="body"><span class="subj">${esc(p.s || '（教科なし）')}</span><span class="badges">${badges(p.t)}</span><div class="cont">${esc(p.c)}</div></span></button>`;
  }
  const mon = weekMon(s);
  main.innerHTML = `
    <div class="dayhead"><button class="nav" id="prev" aria-label="前の日">‹</button>
      <div class="ttl"><b>${md(s)}</b><small>${pd(s).getFullYear()}年　第${weekNo(s)}週</small></div>
      <button class="nav" id="next" aria-label="次の日">›</button></div>
    <div class="daytools">
      <button class="btn" id="today">今日</button>
      <label class="btn datepick">日付を選ぶ<input type="date" id="pick" value="${s}"></label>
      <button class="btn" id="dset">日の設定</button>
      <a class="btn" href="#/week/${mon}" style="flex:1;text-align:center;text-decoration:none;color:inherit;line-height:24px">週で見る</a>
    </div>
    ${off ? `<div class="banner off">休み${lab ? '：' + esc(lab) : ''}（記録した内容は出力されます）</div>` : lab ? `<div class="banner">${esc(lab)}</div>` : ''}
    ${we && !S.days[s] ? `<div class="banner off">土・日曜日です。記録すると、次の週の表の先頭に列が追加されます。</div>` : ''}
    ${cards}
    <label class="f memo"><span>メモ（この日）</span><textarea id="memo" rows="2" placeholder="気づいたことなど（生徒の名前は書かない）">${esc(d.memo || '')}</textarea></label>`;
  $('#prev').onclick = () => go('#/day/' + stepDay(s, -1));
  $('#next').onclick = () => go('#/day/' + stepDay(s, 1));
  $('#today').onclick = () => { curDay = null; go('#/day/' + todayS()); };
  $('#pick').onchange = e => { if (isDate(e.target.value)) go('#/day/' + e.target.value); };
  $('#dset').onclick = () => daySettings(s);
  $$('.pc', main).forEach(b => b.onclick = () => editPeriod(s, +b.dataset.p));
  const memo = $('#memo');
  memo.oninput = () => { clearTimeout(memo._t); memo._t = setTimeout(() => setDay(s, x => { x.memo = memo.value; }), 500); };
  memo.onblur = () => { clearTimeout(memo._t); setDay(s, x => { x.memo = memo.value; }); };
}

function daySettings(s) {
  const d = S.days[s] || {};
  const hol = holiday(s), off = dayOff(s);
  const el = openModal(`<h3>${md(s)} の設定</h3>
    <label class="f"><span>行事名など（週の表の日付の下に出ます。例：参観、球技大会）</span><input type="text" id="lab" value="${esc(d.label || '')}" placeholder="${esc(hol)}"></label>
    <div class="lbl">この日は</div>
    <div class="chips"><button class="chip ${off ? '' : 'on'}" data-o="0">授業あり</button><button class="chip ${off ? 'on' : ''}" data-o="1">休み（灰色で表示）</button></div>
    ${hol ? `<p class="hint">祝日（${esc(hol)}）です。</p>` : ''}
    <div class="acts"><button class="btn" id="cn">やめる</button><button class="btn pri" id="ok">保存</button></div>`);
  let o = off;
  $$('[data-o]', el).forEach(b => b.onclick = () => { o = b.dataset.o === '1'; $$('[data-o]', el).forEach(x => x.classList.toggle('on', x === b)); });
  $('#cn', el).onclick = closeModal;
  $('#ok', el).onclick = () => {
    setDay(s, x => { x.label = $('#lab', el).value; x.off = (o === !!hol) ? undefined : o; if (dow(s) === 0 || dow(s) === 6) x.extra = true; });
    closeModal(); render();
  };
}

function editPeriod(s, n) {
  const cur = (S.days[s] && S.days[s].p && S.days[s].p[n]) || { s: '', t: [], c: '' };
  const st = { s: cur.s || '', t: [...(cur.t || [])], c: cur.c || '' };
  const subs = ST().subjects, types = [...ST().types, ...st.t.filter(x => !ST().types.includes(x))];
  const el = openModal(`<h3>${md(s)}　${n}校時</h3>
    <div class="lbl">教科</div>
    <div class="chips" id="subs">${subs.map(x => `<button class="chip" data-s="${esc(x)}">${esc(x)}</button>`).join('')}</div>
    <input type="text" id="subx" placeholder="その他（自由に入力）" style="margin-top:8px">
    <div class="lbl">支援の形（いくつでも選べます）</div>
    <div class="chips" id="tps">${types.map(x => `<button class="chip tg" data-t="${esc(x)}">${esc(x)}</button>`).join('')}</div>
    <div class="lbl">内容</div>
    <textarea id="cont" rows="3" placeholder="例：机間指導を行い、支援が必要な生徒への支援を行った"></textarea>
    <div class="chips" id="sug" style="margin-top:6px"></div>
    <div class="subacts"><button class="btn" id="same">前の校時と同じ</button><button class="btn danger" id="clr">このコマを消す</button></div>
    <div class="acts"><button class="btn" id="cn">やめる</button><button class="btn pri" id="ok">保存</button>${n < ST().periods ? '<button class="btn pri" id="okn">保存して次へ</button>' : ''}</div>`);
  const paint = () => {
    const inList = subs.includes(st.s);
    $$('[data-s]', el).forEach(b => b.classList.toggle('on', b.dataset.s === st.s));
    const sx = $('#subx', el); if (document.activeElement !== sx) sx.value = inList ? '' : st.s;
    $$('[data-t]', el).forEach(b => b.classList.toggle('on', st.t.includes(b.dataset.t)));
    const ct = $('#cont', el); if (document.activeElement !== ct) ct.value = st.c;
    // 同じ教科で最近書いた内容
    const seen = new Set(), sug = [];
    if (st.s) for (const dt of Object.keys(S.days).sort().reverse()) { for (const p of Object.values(S.days[dt].p || {})) { if (p.s === st.s && p.c && !seen.has(p.c)) { seen.add(p.c); sug.push(p.c); } } if (sug.length >= 6) break; }
    $('#sug', el).innerHTML = sug.length ? sug.slice(0, 6).map((c, i) => `<button class="chip sug" data-g="${i}">${esc(c.length > 24 ? c.slice(0, 24) + '…' : c)}</button>`).join('') : '';
    $$('[data-g]', el).forEach(b => b.onclick = () => { st.c = sug[+b.dataset.g]; paint(); });
  };
  paint();
  $$('[data-s]', el).forEach(b => b.onclick = () => { st.s = st.s === b.dataset.s ? '' : b.dataset.s; paint(); });
  $('#subx', el).oninput = e => { st.s = e.target.value; paint(); };
  $$('[data-t]', el).forEach(b => b.onclick = () => { const t = b.dataset.t; st.t = st.t.includes(t) ? st.t.filter(x => x !== t) : [...st.t, t]; paint(); });
  $('#cont', el).oninput = e => { st.c = e.target.value; };
  $('#same', el).onclick = () => {
    const d = S.days[s] || { p: {} }; let src = null;
    for (let i = n - 1; i >= 1 && !src; i--) if (!pEmpty(d.p[i])) src = d.p[i];
    if (!src) return toast('この日のこれより前の校時に記録がありません');
    st.s = src.s; st.t = [...(src.t || [])]; st.c = src.c; paint();
  };
  $('#clr', el).onclick = () => {
    const before = clone(S.days[s] || null);
    setDay(s, x => { delete x.p[n]; }); closeModal(); render();
    if (!pEmpty(cur)) toast(`${n}校時を消しました`, () => { if (before) S.days[s] = before; else delete S.days[s]; save(); render(); });
  };
  $('#cn', el).onclick = closeModal;
  const commit = () => { setDay(s, x => { x.p = x.p || {}; x.p[n] = { s: st.s, t: st.t, c: $('#cont', el).value }; if (dow(s) === 0 || dow(s) === 6) x.extra = true; }); };
  $('#ok', el).onclick = () => { commit(); closeModal(); render(); toast('保存しました'); };
  const nx = $('#okn', el); nx && (nx.onclick = () => { commit(); render(); editPeriod(s, n + 1); });
}

// ------------------------------------------------------------ 週表示
function viewWeek(main, arg) {
  const mon = weekMon(isDate(arg) ? arg : (curDay || defaultDay()));
  const cols = weekCols(mon), no = weekNo(mon), n = ST().periods;
  let h = `<div class="weekhead"><button class="nav" id="prev" aria-label="前の週">‹</button>
    <div class="ttl"><b>第${no}週</b><small>${pd(mon).getFullYear()}年${md(mon)}〜${md(addDays(mon, 4))}</small></div>
    <button class="nav" id="next" aria-label="次の週">›</button></div>
    <div class="row" style="margin-bottom:8px"><button class="btn sm" id="thisw">今週</button><span class="grow"></span><button class="btn sm" id="exp">この週を出力</button></div>
    <div class="wscroll"><table class="wk"><thead><tr><th class="pno">校時</th>`;
  for (const c of cols) { const lab = dayLabel(c); h += `<th class="${dayOff(c) ? 'off' : ''}" data-d="${c}">${md(c)}${lab ? `<small>${esc(lab)}</small>` : ''}</th>`; }
  h += '</tr></thead><tbody>';
  for (let i = 1; i <= n; i++) {
    h += `<tr><td class="pno">${i}<small>校時</small></td>`;
    for (const c of cols) {
      const p = S.days[c] && S.days[c].p && S.days[c].p[i];
      h += `<td class="c ${dayOff(c) ? 'offc' : ''}" data-d="${c}" data-p="${i}">${pEmpty(p) ? '' : `<b>${esc(p.s)}</b><div class="bds">${badges(p.t)}</div><div class="tx">${esc(p.c)}</div>`}</td>`;
    }
    h += '</tr>';
  }
  h += `<tr><td class="pno" style="font-size:12px">メモ</td>${cols.map(c => `<td class="mm" data-m="${c}">${esc((S.days[c] && S.days[c].memo) || '')}</td>`).join('')}</tr></tbody></table></div>
    <p class="hint">マスを押すと入力できます。日付を押すとその日の画面に移ります。</p>`;
  main.innerHTML = h;
  $('#prev').onclick = () => go('#/week/' + addDays(mon, -7));
  $('#next').onclick = () => go('#/week/' + addDays(mon, 7));
  $('#thisw').onclick = () => go('#/week/' + weekMon(todayS()));
  $('#exp').onclick = () => { exportPreset = { from: no, to: no }; go('#/data'); };
  $$('th[data-d]', main).forEach(t => t.onclick = () => go('#/day/' + t.dataset.d));
  $$('td.c', main).forEach(t => t.onclick = () => editPeriod(t.dataset.d, +t.dataset.p));
  $$('td.mm', main).forEach(t => t.onclick = () => go('#/day/' + t.dataset.m));
  curDay = cols.includes(curDay) ? curDay : mon;
}

// ------------------------------------------------------------ 集計
function allDates() { return Object.keys(S.days).sort(); }
function computeStats(from, to) {
  const types = [...ST().types];
  const subj = {}, typ = {}, months = {}, cross = {};
  let koma = 0; const dset = new Set();
  for (const dt of allDates()) {
    if (dt < from || dt > to) continue;
    const ps = periodsOf(S.days[dt]); if (!ps.length) continue;
    dset.add(dt);
    const mk = dt.slice(0, 7);
    const M = months[mk] || (months[mk] = { koma: 0, days: 0, t: {} }); M.days++;
    for (const n of ps) {
      const p = S.days[dt].p[n]; koma++; M.koma++;
      const s = p.s || '（教科なし）';
      subj[s] = (subj[s] || 0) + 1;
      const cr = cross[s] || (cross[s] = { n: 0, t: {} }); cr.n++;
      for (const t of p.t || []) { if (!types.includes(t)) types.push(t); typ[t] = (typ[t] || 0) + 1; M.t[t] = (M.t[t] || 0) + 1; cr.t[t] = (cr.t[t] || 0) + 1; }
      if (!(p.t || []).length) { typ['（未選択）'] = (typ['（未選択）'] || 0) + 1; }
    }
  }
  const usedTypes = types.filter(t => typ[t]);
  return { from, to, koma, days: dset.size, subj: Object.entries(subj).sort((a, b) => b[1] - a[1]), typ, types, usedTypes, months, cross };
}
let statRange = { k: 'all' };
function rangeOf(r) {
  const t = todayS(), d = pd(t);
  const first = allDates()[0] || ST().start, last = allDates().slice(-1)[0] || t;
  switch (r.k) {
    case 'week': return [addDays(weekMon(t), -2), addDays(weekMon(t), 4), '今週'];
    case 'month': return [ymd(new Date(d.getFullYear(), d.getMonth(), 1)), ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0)), `${d.getMonth() + 1}月`];
    case 'prev': return [ymd(new Date(d.getFullYear(), d.getMonth() - 1, 1)), ymd(new Date(d.getFullYear(), d.getMonth(), 0)), `${(d.getMonth() + 11) % 12 + 1}月`];
    case 'custom': return [r.from || first, r.to || last, '期間指定'];
    default: return [first < ST().start ? first : ST().start, last > t ? last : t, '全期間'];
  }
}
const fmtRange = (a, b) => `${a.replace(/-/g, '/')}〜${b.replace(/-/g, '/')}`;
function viewStats(main) {
  const [from, to, nm] = rangeOf(statRange);
  const R = computeStats(from, to);
  const max = Math.max(1, ...R.subj.map(x => x[1]));
  const tmax = Math.max(1, ...R.types.map(t => R.typ[t] || 0));
  const pct = v => R.koma ? Math.round(v / R.koma * 100) + '%' : '';
  const months = Object.keys(R.months).sort();
  main.innerHTML = `
    <div class="ranges">${[['week', '今週'], ['month', '今月'], ['prev', '先月'], ['all', '全期間'], ['custom', '期間指定']].map(([k, l]) => `<button class="chip ${statRange.k === k ? 'on' : ''}" data-k="${k}">${l}</button>`).join('')}</div>
    ${statRange.k === 'custom' ? `<div class="row" style="margin-bottom:8px"><input type="date" id="f1" value="${from}" class="grow" style="width:auto"><span>〜</span><input type="date" id="f2" value="${to}" class="grow" style="width:auto"></div>` : ''}
    <p class="hint">${nm}：${fmtRange(from, to)}</p>
    <div class="tiles"><div class="tile"><div class="v">${R.koma}</div><div class="k">入り込みコマ数</div></div><div class="tile"><div class="v">${R.days}</div><div class="k">入り込み日数</div></div><div class="tile"><div class="v">${R.days ? (R.koma / R.days).toFixed(1) : '0'}</div><div class="k">1日あたりコマ</div></div></div>
    ${R.koma ? `
    <h2>教科別</h2><div class="card"><div class="bars">${R.subj.map(([k, v]) => `<span class="bk">${esc(k)}</span><span class="track"><span class="bar" style="display:block;width:${v / max * 100}%" title="${esc(k)}：${v}コマ"></span></span><span class="bv">${v}<small>${pct(v)}</small></span>`).join('')}</div></div>
    <h2>支援の形別</h2><div class="card"><div class="bars">${R.types.filter(t => ST().types.includes(t) || R.typ[t]).map(t => `<span class="bk">${esc(t)}</span><span class="track"><span class="bar" style="display:block;width:${(R.typ[t] || 0) / tmax * 100}%" title="${esc(t)}：${R.typ[t] || 0}コマ"></span></span><span class="bv">${R.typ[t] || 0}<small>${pct(R.typ[t] || 0)}</small></span>`).join('')}</div>
      <p class="hint">1コマで複数選んだ場合はそれぞれに数えます。％は入り込みコマ数に対する割合です。${R.typ['（未選択）'] ? `支援の形を選んでいないコマ：${R.typ['（未選択）']}` : ''}</p></div>
    <h2>月別</h2><div class="card tbl"><table><thead><tr><th>月</th><th>日数</th><th>コマ</th>${R.usedTypes.map(t => `<th>${esc(t)}</th>`).join('')}</tr></thead><tbody>
      ${months.map(m => `<tr><td>${+m.slice(0, 4)}年${+m.slice(5)}月</td><td>${R.months[m].days}</td><td>${R.months[m].koma}</td>${R.usedTypes.map(t => `<td>${R.months[m].t[t] || 0}</td>`).join('')}</tr>`).join('')}
      <tr class="tot"><td>合計</td><td>${R.days}</td><td>${R.koma}</td>${R.usedTypes.map(t => `<td>${R.typ[t] || 0}</td>`).join('')}</tr></tbody></table></div>
    <h2>教科 × 支援の形</h2><div class="card tbl"><table><thead><tr><th>教科</th><th>コマ</th>${R.usedTypes.map(t => `<th>${esc(t)}</th>`).join('')}</tr></thead><tbody>
      ${R.subj.map(([k]) => `<tr><td>${esc(k)}</td><td>${R.cross[k].n}</td>${R.usedTypes.map(t => `<td>${R.cross[k].t[t] || 0}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <div class="row" style="margin:12px 0"><button class="btn grow" id="sw">集計をWordで出力</button><button class="btn grow" id="sp">集計をPDFで出力</button></div>`
    : '<div class="card hint">この期間の記録はまだありません。</div>'}`;
  $$('[data-k]', main).forEach(b => b.onclick = () => { statRange = b.dataset.k === 'custom' ? { k: 'custom', from, to } : { k: b.dataset.k }; render(); });
  const f1 = $('#f1'), f2 = $('#f2');
  if (f1) { f1.onchange = f2.onchange = () => { statRange = { k: 'custom', from: f1.value || from, to: f2.value || to }; render(); }; }
  const sw = $('#sw'); sw && (sw.onclick = () => runExport('docx', [], R));
  const sp = $('#sp'); sp && (sp.onclick = () => runExport('pdf', [], R));
}

// ------------------------------------------------------------ 出力・データ
let exportPreset = null;
function weekRangeAll() {
  const ds = allDates();
  const a = Math.min(1, ds.length ? weekNo(ds[0]) : 1);
  const b = Math.max(weekNo(todayS()) + 4, ds.length ? weekNo(ds[ds.length - 1]) : 1);
  const out = []; for (let i = a; i <= b; i++) out.push(i); return out;
}
function viewData(main) {
  const ws = weekRangeAll(), cur = weekNo(todayS());
  const pre = exportPreset || { from: cur, to: cur }; exportPreset = null;
  const opt = sel => ws.map(i => { const m = weekMonday(i); const has = weekCols(m).some(d => periodsOf(S.days[d]).length || (S.days[d] && S.days[d].memo)); return `<option value="${i}" ${i === sel ? 'selected' : ''}>第${i}週　${m.slice(5).replace('-', '/')}〜${has ? '　●' : ''}</option>`; }).join('');
  main.innerHTML = `
    <h2>週間記録を出力</h2>
    <div class="card">
      <div class="row"><select id="wf" class="grow" style="width:auto">${opt(pre.from)}</select><span>〜</span><select id="wt" class="grow" style="width:auto">${opt(pre.to)}</select></div>
      <p class="hint">● は記録がある週です。1週が1ページ（A4横）になります。</p>
      <div class="lbl">形式</div>
      <div class="chips"><button class="chip on" data-f="docx">Word</button><button class="chip" data-f="pdf">PDF</button></div>
      <label class="row" style="margin:12px 0 4px"><input type="checkbox" id="ws"> 最後に集計ページ（この期間）を付ける</label>
      <div class="acts"><button class="btn pri" id="go">出力する</button></div>
    </div>
    <h2>Wordから取り込む</h2>
    <div class="card"><p class="hint">今まで使っていた週間表のWord（.docx）や、このアプリで出力したWordを読み込みます。同じ日・同じ校時の記録は上書きされます。</p>
      <label class="btn" style="display:inline-block">Wordファイルを選ぶ<input type="file" id="imp" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden></label></div>
    <h2>バックアップ</h2>
    <div class="card"><p class="hint">全部の記録を1つのファイルに保存したり、そのファイルから戻したりできます。</p>
      <div class="row"><button class="btn" id="bk">バックアップを保存</button><label class="btn">バックアップから戻す<input type="file" id="rs" accept=".json,application/json" hidden></label></div></div>`;
  let fmt = 'docx';
  $$('[data-f]', main).forEach(b => b.onclick = () => { fmt = b.dataset.f; $$('[data-f]', main).forEach(x => x.classList.toggle('on', x === b)); });
  $('#go').onclick = () => {
    let a = +$('#wf').value, b = +$('#wt').value; if (a > b) [a, b] = [b, a];
    if (b - a > 60) return toast('一度に出力できるのは60週までです');
    const weeks = []; for (let i = a; i <= b; i++) weeks.push(i);
    const R = $('#ws').checked ? computeStats(addDays(weekMonday(a), -2), addDays(weekMonday(b), 4)) : null;
    runExport(fmt, weeks, R);
  };
  $('#imp').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) importWord(f); };
  $('#bk').onclick = () => deliver(new Blob([JSON.stringify({ app: 'irikomi', v: 1, saved: new Date().toISOString(), ...S }, null, 1)], { type: 'application/json' }), `入り込み記録_バックアップ_${todayS()}.json`);
  $('#rs').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (j.app !== 'irikomi' || !j.days) throw new Error('このアプリのバックアップではありません');
      if (!await confirmBox(`バックアップ（${Object.keys(j.days).length}日分）で、今の記録を全部置き換えます。よろしいですか？`, '置き換える', true)) return;
      S = { settings: fixSettings(j.settings), days: j.days }; save(); render(); toast('バックアップから戻しました');
    } catch (err) { toast('読み込めませんでした：' + err.message); }
  };
}

// ------------------------------------------------------------ 設定
function listEditor(key, label, note) {
  const arr = ST()[key];
  return `<div class="card"><div class="lbl" style="margin-top:0">${label}</div>
    <div class="listedit">${arr.map((x, i) => `<span class="it">${esc(x)}<button data-k="${key}" data-mv="${i}" ${i ? '' : 'disabled'} aria-label="前へ">←</button><button data-k="${key}" data-rm="${i}" aria-label="削除">×</button></span>`).join('')}</div>
    <div class="row"><input type="text" class="grow" id="add-${key}" placeholder="追加する名前" style="width:auto"><button class="btn" data-add="${key}">追加</button></div>
    ${note ? `<p class="hint">${note}</p>` : ''}</div>`;
}
function viewSettings(main) {
  const s = ST();
  main.innerHTML = `
    <h2>表紙・見出し</h2>
    <div class="card">
      <label class="f"><span>学年</span><input type="text" id="grade" value="${esc(s.grade)}"></label>
      <label class="f"><span>表題</span><input type="text" id="title" value="${esc(s.title)}"></label>
      <label class="f"><span>記録者</span><input type="text" id="recorder" value="${esc(s.recorder)}"></label>
      <label class="f"><span>第1週の月曜日（週の番号の数え始め）</span><input type="date" id="start" value="${s.start}"></label>
      <label class="f"><span>校時の数</span><input type="number" id="periods" min="1" max="8" value="${s.periods}"></label>
    </div>
    <h2>入力の候補</h2>
    ${listEditor('subjects', '教科', '「←」で並び順を前に移せます。')}
    ${listEditor('types', '支援の形', '名前を変えると、変える前に記録したコマは前の名前のまま残ります。')}
    <h2>アカウント</h2>
    <div class="card">${CLOUD ? `<p>${esc(fb.user && fb.user.email)} でログイン中。記録はクラウドに保存され、別の端末でも同じ内容を見られます。</p><button class="btn" id="logout">ログアウト</button>` : '<p class="hint">この端末の中だけに保存しています（クラウド未設定）。消えないよう、ときどき「出力 → バックアップを保存」をしてください。</p>'}</div>
    <p class="hint" style="text-align:center">入り込み記録 v1.0.0</p>`;
  for (const k of ['grade', 'title', 'recorder']) $('#' + k).onchange = e => { s[k] = trimJ(e.target.value); save(); toast('保存しました'); };
  $('#start').onchange = e => { if (isDate(e.target.value)) { s.start = mondayOf(e.target.value); save(); toast('保存しました（月曜日に合わせました）'); render(); } };
  $('#periods').onchange = e => { s.periods = Math.min(8, Math.max(1, +e.target.value || 6)); save(); toast('保存しました'); };
  $$('[data-rm]', main).forEach(b => b.onclick = () => { const a = s[b.dataset.k]; a.splice(+b.dataset.rm, 1); save(); render(); });
  $$('[data-mv]', main).forEach(b => b.onclick = () => { const a = s[b.dataset.k], i = +b.dataset.mv; [a[i - 1], a[i]] = [a[i], a[i - 1]]; save(); render(); });
  $$('[data-add]', main).forEach(b => b.onclick = () => { const k = b.dataset.add, v = trimJ($('#add-' + k).value); if (!v) return; if (s[k].includes(v)) return toast('すでにあります'); s[k].push(v); save(); render(); });
  const lo = $('#logout'); lo && (lo.onclick = async () => { if (await confirmBox('ログアウトしますか？')) { await FB.signOut(fb.auth); location.reload(); } });
}

// ============================================================ 出力（Word・PDF）共通
// 1週分の表の中身を作る
function weekModel(no) {
  const mon = weekMonday(no);
  const cols = weekCols(mon).map(d => ({ date: d, head: md(d) + (dayLabel(d) ? ' ' + dayLabel(d) : ''), off: dayOff(d), memo: (S.days[d] && S.days[d].memo) || '' }));
  const rows = [];
  for (let i = 1; i <= ST().periods; i++) rows.push(cols.map(c => { const p = S.days[c.date] && S.days[c.date].p && S.days[c.date].p[i]; return pEmpty(p) ? { s: '', t: [], c: '' } : p; }));
  return { no, mon, cols, rows, head: `${ST().grade} ${ST().title}`, sub: `　第${no}週　${pd(mon).getFullYear()}年${md(mon)}〜${md(addDays(mon, 4))}`, rec: ST().recorder };
}
const typesLine = t => { const all = [...ST().types, ...(t || []).filter(x => !ST().types.includes(x))]; return all.map(x => ((t || []).includes(x) ? '☑' : '□') + x).join(' '); };
function statsTables(R) {
  const T = [];
  T.push({ title: '概要', head: ['項目', '値'], rows: [['期間', fmtRange(R.from, R.to)], ['入り込み日数', R.days + '日'], ['入り込みコマ数', R.koma + 'コマ'], ['1日あたり', (R.days ? (R.koma / R.days).toFixed(1) : '0') + 'コマ']] });
  T.push({ title: '支援の形別（1コマで複数選んだ場合はそれぞれに数える）', head: ['支援の形', 'コマ', '割合'], rows: R.types.filter(t => ST().types.includes(t) || R.typ[t]).map(t => [t, R.typ[t] || 0, R.koma ? Math.round((R.typ[t] || 0) / R.koma * 100) + '%' : '']) });
  T.push({ title: '教科別', head: ['教科', 'コマ', ...R.usedTypes], rows: R.subj.map(([k, v]) => [k, v, ...R.usedTypes.map(t => R.cross[k].t[t] || 0)]) });
  const ms = Object.keys(R.months).sort();
  T.push({ title: '月別', head: ['月', '日数', 'コマ', ...R.usedTypes], rows: [...ms.map(m => [`${+m.slice(0, 4)}年${+m.slice(5)}月`, R.months[m].days, R.months[m].koma, ...R.usedTypes.map(t => R.months[m].t[t] || 0)]), ['合計', R.days, R.koma, ...R.usedTypes.map(t => R.typ[t] || 0)]] });
  return T;
}
async function runExport(fmt, weeks, R) {
  if (!weeks.length && !R) return;
  toast('作成中…');
  try {
    const models = weeks.map(weekModel);
    const name = `${ST().grade}入り込み授業支援記録_${weeks.length ? (weeks.length > 1 ? `第${weeks[0]}-${weeks[weeks.length - 1]}週` : `第${weeks[0]}週`) : '集計'}${weeks.length && R ? '_集計付き' : ''}`;
    const blob = fmt === 'pdf' ? await buildPdf(models, R) : buildDocx(models, R);
    deliver(blob, name + (fmt === 'pdf' ? '.pdf' : '.docx'));
  } catch (e) { console.error(e); toast('作成できませんでした：' + e.message); }
}
// できたファイルを保存・共有する（スマホでは共有メニューから「ファイルに保存」など）
function deliver(blob, name) {
  const url = URL.createObjectURL(blob);
  const file = new File([blob], name, { type: blob.type });
  const canShare = navigator.canShare && navigator.canShare({ files: [file] });
  const el = openModal(`<h3>ファイルができました</h3><p style="word-break:break-all">${esc(name)}</p>
    <div class="acts">${canShare ? '<button class="btn pri" id="sh">共有・保存</button>' : ''}<a class="btn ${canShare ? '' : 'pri'}" id="dl" href="${url}" download="${esc(name)}" style="text-align:center;text-decoration:none;line-height:24px">ダウンロード</a></div>
    <div class="acts"><button class="btn" id="cl">閉じる</button></div>`);
  const sh = $('#sh', el); sh && (sh.onclick = () => navigator.share({ files: [file], title: name }).catch(() => {}));
  $('#cl', el).onclick = () => { closeModal(); setTimeout(() => URL.revokeObjectURL(url), 60000); };
}

// ------------------------------------------------------------ Word（.docx）を作る
const xe = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
const FONT_B = 'UDデジタル 教科書体 NK-B';
function wr(text, o = {}) {
  let p = '';
  if (o.font) p += `<w:rFonts w:ascii="${o.font}" w:eastAsia="${o.font}" w:hAnsi="${o.font}" w:cs="${o.font}"/>`;
  if (o.b) p += '<w:b/><w:bCs/>';
  if (o.color) p += `<w:color w:val="${o.color}"/>`;
  if (o.sz) p += `<w:sz w:val="${o.sz}"/><w:szCs w:val="${o.sz}"/>`;
  return String(text).split('\n').map((t, i) => `<w:r>${p ? `<w:rPr>${p}</w:rPr>` : ''}${i ? '<w:br/>' : ''}<w:t xml:space="preserve">${xe(t)}</w:t></w:r>`).join('');
}
function wp(runs, o = {}) {
  let p = '';
  if (o.pageBreak) p += '<w:pageBreakBefore/>';
  if (o.after != null || o.line) p += `<w:spacing w:before="0" w:after="${o.after || 0}"${o.line ? ` w:line="${o.line}" w:lineRule="auto"` : ''}/>`;
  if (o.jc) p += `<w:jc w:val="${o.jc}"/>`;
  return `<w:p>${p ? `<w:pPr>${p}</w:pPr>` : ''}${runs}</w:p>`;
}
const BORDER = ['top', 'left', 'bottom', 'right'].map(s => `<w:${s} w:val="single" w:sz="4" w:space="0" w:color="808080"/>`).join('');
function wc(w, paras, o = {}) {
  return `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/><w:tcBorders>${BORDER}</w:tcBorders>${o.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.fill}"/>` : ''}<w:tcMar><w:top w:w="50" w:type="dxa"/><w:left w:w="90" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/><w:right w:w="90" w:type="dxa"/></w:tcMar>${o.center ? '<w:vAlign w:val="center"/>' : ''}</w:tcPr>${paras || '<w:p/>'}</w:tc>`;
}
const wtr = (cells, o = {}) => `<w:tr><w:trPr>${o.cant ? '<w:cantSplit/>' : ''}${o.h ? `<w:trHeight w:hRule="${o.rule || 'atLeast'}" w:val="${o.h}"/>` : ''}${o.header ? '<w:tblHeader/>' : ''}</w:trPr>${cells.join('')}</w:tr>`;
const wtbl = (widths, rows) => `<w:tbl><w:tblPr><w:tblW w:w="${widths.reduce((a, b) => a + b, 0)}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="10" w:type="dxa"/><w:right w:w="10" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${widths.map(w => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${rows.join('')}</w:tbl>`;
function docxWeek(m, first) {
  const total = 15360, c0 = 840, cw = Math.floor((total - c0) / m.cols.length), widths = [c0, ...m.cols.map(() => cw)];
  let out = wp(wr(m.head, { font: FONT_B, b: 1, sz: 30 }) + wr(m.sub, { sz: 24 }) + wr('　　記録者：' + m.rec, { color: '595959' }), { after: 100, pageBreak: !first });
  const rows = [];
  rows.push(wtr([wc(c0, wp(wr('校時', { font: FONT_B, b: 1, color: 'FFFFFF' }), { jc: 'center' }), { fill: '2F5597', center: 1 }),
    ...m.cols.map(c => wc(cw, wp(wr(c.head, { font: FONT_B, b: 1, color: c.off ? 'BFBFBF' : 'FFFFFF', sz: 22 }), { jc: 'center' }), { fill: '2F5597', center: 1 }))], { h: 420, header: 1 }));
  m.rows.forEach((r, i) => {
    rows.push(wtr([wc(c0, wp(wr(String(i + 1), { font: FONT_B, b: 1, sz: 32 }), { jc: 'center' }) + wp(wr('校時', { sz: 16 }), { jc: 'center' }), { fill: 'DDEBF7', center: 1 }),
      ...r.map((p, j) => wc(cw,
        wp(wr('教科：', { color: '595959', sz: 17 }) + wr(p.s || '', { color: '000000', sz: 17 }), { after: 20 }) +
        wp(wr(typesLine(p.t), { color: '7F7F7F', sz: 14 }), { after: 20 }) +
        wp(wr('内容：', { color: '595959', sz: 17 }) + wr(p.c || '', { color: '000000', sz: 17 })),
        m.cols[j].off ? { fill: 'F2F2F2' } : {}))], { h: 1400, cant: 1 }));
  });
  rows.push(wtr([wc(c0, wp(wr('メモ', { font: FONT_B, b: 1, sz: 18 }), { jc: 'center' }), { fill: 'DDEBF7', center: 1 }),
    ...m.cols.map(c => wc(cw, wp(wr(c.memo, { sz: 17 }))))], { h: 900, cant: 1 }));
  return out + wtbl(widths, rows);
}
function docxStats(R, first) {
  let out = wp(wr(`${ST().grade} ${ST().title}　集計`, { font: FONT_B, b: 1, sz: 30 }) + wr(`　${fmtRange(R.from, R.to)}`, { sz: 24 }) + wr('　　記録者：' + ST().recorder, { color: '595959' }), { after: 160, pageBreak: !first });
  for (const t of statsTables(R)) {
    out += wp(wr(t.title, { font: FONT_B, b: 1, sz: 22 }), { after: 60 });
    const first = t.head.length > 4 ? 2600 : 3600, rest = t.head.length === 2 ? 3600 : Math.min(1600, Math.floor((15360 - first) / (t.head.length - 1)));
    const widths = [first, ...t.head.slice(1).map(() => rest)];
    const rows = [wtr(t.head.map((h, i) => wc(widths[i], wp(wr(h, { b: 1, color: 'FFFFFF', sz: 18 }), { jc: i ? 'center' : 'left' }), { fill: '2F5597', center: 1 })), { header: 1 })];
    for (const r of t.rows) rows.push(wtr(r.map((v, i) => wc(widths[i], wp(wr(v, { sz: 18 }), { jc: i ? 'right' : 'left' }))), { cant: 1 }));
    out += wtbl(widths, rows) + wp('', { after: 160 });
  }
  return out;
}
function buildDocx(models, R) {
  let body = models.map((m, i) => docxWeek(m, i === 0)).join('');
  if (R) body += docxStats(R, !models.length);
  const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${body}<w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="600" w:right="739" w:bottom="500" w:left="739" w:header="708" w:footer="708" w:gutter="0"/><w:cols w:space="720"/></w:sectPr></w:body></w:document>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="UDデジタル 教科書体 NK-R" w:eastAsia="UDデジタル 教科書体 NK-R" w:hAnsi="UDデジタル 教科書体 NK-R" w:cs="UDデジタル 教科書体 NK-R"/><w:sz w:val="21"/><w:szCs w:val="21"/><w:lang w:val="en-US" w:eastAsia="ja-JP" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="a"><w:name w:val="Normal"/><w:pPr><w:widowControl w:val="0"/><w:jc w:val="both"/></w:pPr></w:style><w:style w:type="table" w:default="1" w:styleId="a1"><w:name w:val="Normal Table"/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style></w:styles>`;
  const files = {
    '[Content_Types].xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`,
    '_rels/.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
    'word/_rels/document.xml.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    'word/document.xml': doc,
    'word/styles.xml': styles
  };
  return new Blob([zipStore(files)], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}
// 無圧縮ZIP
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = b => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC_T[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function zipStore(files) {
  const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
  const d = new Date(), dt = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)), dd = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate());
  for (const [name, content] of Object.entries(files)) {
    const nb = enc.encode(name), data = typeof content === 'string' ? enc.encode(content) : content, crc = crc32(data);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true); lh.setUint16(10, dt, true); lh.setUint16(12, dd, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, nb.length, true); lh.setUint16(28, 0, true);
    parts.push(new Uint8Array(lh.buffer), nb, data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true); ch.setUint16(12, dt, true); ch.setUint16(14, dd, true);
    ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, nb.length, true); ch.setUint32(42, off, true);
    cen.push(new Uint8Array(ch.buffer), nb);
    off += 30 + nb.length + data.length;
  }
  const cenLen = cen.reduce((a, b) => a + b.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, Object.keys(files).length, true); end.setUint16(10, Object.keys(files).length, true); end.setUint32(12, cenLen, true); end.setUint32(16, off, true);
  return new Blob([...parts, ...cen, new Uint8Array(end.buffer)]);
}

// ------------------------------------------------------------ PDF を作る（A4横、画像として描いて埋め込む）
const PDF_FONT = '"Hiragino Kaku Gothic ProN","Hiragino Sans","Yu Gothic","Meiryo","Noto Sans JP","Noto Sans CJK JP","IPAGothic",sans-serif';
const TW = 16838, TH = 11906, KPX = 2339 / TW; // 約200dpi
function canvasPage() { const c = document.createElement('canvas'); c.width = Math.round(TW * KPX); c.height = Math.round(TH * KPX); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.scale(KPX, KPX); g.textBaseline = 'top'; return [c, g]; }
const font = (g, pt, b) => { g.font = `${b ? '700 ' : ''}${pt * 20}px ${PDF_FONT}`; };
function wrapText(g, text, w) {
  const lines = [];
  for (const para of String(text || '').split('\n')) {
    let cur = '';
    for (const ch of para) { if (g.measureText(cur + ch).width > w && cur) { lines.push(cur); cur = ch; } else cur += ch; }
    lines.push(cur);
  }
  return lines;
}
// 枠に入らない分は最後の行を「…」にする
function drawLines(g, lines, x, y, lh, maxY) {
  for (let i = 0; i < lines.length; i++) {
    if (y + lh > maxY) return y;
    const more = i < lines.length - 1 && y + lh * 2 > maxY;
    g.fillText(more ? lines[i].slice(0, -1) + '…' : lines[i], x, y); y += lh;
  }
  return y;
}
function rect(g, x, y, w, h, fill) { if (fill) { g.fillStyle = fill; g.fillRect(x, y, w, h); } g.strokeStyle = '#808080'; g.lineWidth = 10; g.strokeRect(x, y, w, h); }
function pdfTitle(g, head, sub, rec) {
  let x = 739, y = 600;
  font(g, 15, 1); g.fillStyle = '#000'; g.fillText(head, x, y); x += g.measureText(head).width;
  font(g, 12); g.fillText(sub, x, y + 50); x += g.measureText(sub).width;
  font(g, 10.5); g.fillStyle = '#595959'; g.fillText('　　記録者：' + rec, x, y + 80);
  return y + 420;
}
function drawWeek(m) {
  const [c, g] = canvasPage();
  let y = pdfTitle(g, m.head, m.sub, m.rec);
  const x0 = 739, c0 = 840, cw = (15360 - c0) / m.cols.length, PAD = 90;
  // 見出し
  rect(g, x0, y, c0, 420, '#2F5597'); font(g, 10.5, 1); g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText('校時', x0 + c0 / 2, y + 100);
  m.cols.forEach((col, j) => { const x = x0 + c0 + j * cw; rect(g, x, y, cw, 420, '#2F5597'); font(g, 11, 1); g.fillStyle = col.off ? '#BFBFBF' : '#fff'; g.fillText(col.head, x + cw / 2, y + 95, cw - 40); });
  g.textAlign = 'left'; y += 420;
  // 各校時（文字が多いときは行を高くする。ただし1ページに収める）
  const bodiesAll = m.rows.map(r => r.map(p => { font(g, 8.5); const l1 = wrapText(g, '教科：' + (p.s || ''), cw - PAD * 2); font(g, 7); const l2 = wrapText(g, typesLine(p.t), cw - PAD * 2); font(g, 8.5); const l3 = wrapText(g, '内容：' + (p.c || ''), cw - PAD * 2); return [l1, l2, l3]; }));
  const hs = bodiesAll.map(bs => Math.max(1400, Math.min(2200, ...bs.map(([a, b, d]) => 90 + a.length * 210 + 20 + b.length * 175 + 20 + d.length * 210))));
  const avail = TH - 500 - y - 900;
  let over = hs.reduce((a, b) => a + b, 0) - avail;
  while (over > 0) { const i = hs.indexOf(Math.max(...hs)); if (hs[i] <= 1400) break; const cut = Math.min(over, hs[i] - 1400, 100); hs[i] -= cut; over -= cut; }
  m.rows.forEach((r, i) => {
    const h = hs[i], bodies = bodiesAll[i];
    rect(g, x0, y, c0, h, '#DDEBF7'); g.fillStyle = '#000'; g.textAlign = 'center'; font(g, 16, 1); g.fillText(String(i + 1), x0 + c0 / 2, y + h / 2 - 260); font(g, 8); g.fillText('校時', x0 + c0 / 2, y + h / 2 + 90); g.textAlign = 'left';
    r.forEach((p, j) => {
      const x = x0 + c0 + j * cw; rect(g, x, y, cw, h, m.cols[j].off ? '#F2F2F2' : null);
      const [a, b, d] = bodies[j]; let yy = y + 50; const lim = y + h - 30;
      font(g, 8.5); g.fillStyle = '#000'; yy = drawLines(g, a, x + PAD, yy, 210, lim) + 20;
      font(g, 7); g.fillStyle = '#7F7F7F'; yy = drawLines(g, b, x + PAD, yy, 175, lim) + 20;
      font(g, 8.5); g.fillStyle = '#000'; drawLines(g, d, x + PAD, yy, 210, lim);
    });
    y += h;
  });
  // メモ
  const mh = Math.max(900, Math.min(TH - 500 - y, 1600));
  rect(g, x0, y, c0, mh, '#DDEBF7'); font(g, 9, 1); g.fillStyle = '#000'; g.textAlign = 'center'; g.fillText('メモ', x0 + c0 / 2, y + mh / 2 - 90); g.textAlign = 'left';
  m.cols.forEach((col, j) => { const x = x0 + c0 + j * cw; rect(g, x, y, cw, mh); font(g, 8.5); g.fillStyle = '#000'; drawLines(g, wrapText(g, col.memo, cw - PAD * 2), x + PAD, y + 50, 210, y + mh - 40); });
  return c;
}
function drawStats(R) {
  const pages = []; let [c, g] = canvasPage(); pages.push(c);
  let y = pdfTitle(g, `${ST().grade} ${ST().title}　集計`, `　${fmtRange(R.from, R.to)}`, ST().recorder);
  const x0 = 739, RH = 330;
  for (const t of statsTables(R)) {
    const first = t.head.length > 4 ? 2600 : 3600, rest = t.head.length === 2 ? 3600 : Math.min(1600, (15360 - first) / (t.head.length - 1));
    const ws = [first, ...t.head.slice(1).map(() => rest)];
    if (y + 300 + RH * 2 > TH - 500) { [c, g] = canvasPage(); pages.push(c); y = 600; }
    font(g, 11, 1); g.fillStyle = '#000'; g.fillText(t.title, x0, y); y += 300;
    const row = (cells, head) => {
      if (y + RH > TH - 500) { [c, g] = canvasPage(); pages.push(c); y = 600; }
      let x = x0;
      cells.forEach((v, i) => { rect(g, x, y, ws[i], RH, head ? '#2F5597' : null); font(g, 9, head); g.fillStyle = head ? '#fff' : '#000'; g.textAlign = i ? 'right' : 'left'; g.fillText(String(v), i ? x + ws[i] - 90 : x + 90, y + 75, ws[i] - 180); x += ws[i]; });
      g.textAlign = 'left'; y += RH;
    };
    row(t.head, true); t.rows.forEach(r => row(r)); y += 250;
  }
  return pages;
}
async function buildPdf(models, R) {
  const canvases = models.map(drawWeek);
  if (R) canvases.push(...drawStats(R));
  const imgs = [];
  for (const c of canvases) {
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.9));
    imgs.push({ w: c.width, h: c.height, data: new Uint8Array(await blob.arrayBuffer()) });
  }
  return makePdf(imgs);
}
function makePdf(imgs) {
  const enc = new TextEncoder(), chunks = [], offs = []; let len = 0;
  const push = x => { const b = typeof x === 'string' ? enc.encode(x) : x; chunks.push(b); len += b.length; };
  const obj = (n, body) => { offs[n] = len; push(`${n} 0 obj\n`); (Array.isArray(body) ? body : [body]).forEach(push); push('\nendobj\n'); };
  const W = 841.89, H = 595.28, N = imgs.length;
  push('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Count ${N} /Kids [${imgs.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`);
  imgs.forEach((im, i) => {
    const p = 3 + i * 3, ct = `q ${W} 0 0 ${H} 0 0 cm /I0 Do Q`;
    obj(p, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /I0 ${p + 2} 0 R >> >> /Contents ${p + 1} 0 R >>`);
    obj(p + 1, `<< /Length ${ct.length} >>\nstream\n${ct}\nendstream`);
    obj(p + 2, [`<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.data.length} >>\nstream\n`, im.data, '\nendstream']);
  });
  const total = 3 + N * 3, xref = len;
  push(`xref\n0 ${total}\n0000000000 65535 f \n`);
  for (let i = 1; i < total; i++) push(String(offs[i]).padStart(10, '0') + ' 00000 n \n');
  push(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(chunks, { type: 'application/pdf' });
}

// ============================================================ Word の取り込み
async function unzipEntry(buf, want) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf);
  let e = buf.byteLength - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('Wordファイルではないようです');
  let p = dv.getUint32(e + 16, true); const cnt = dv.getUint16(e + 10, true), dec = new TextDecoder();
  for (let i = 0; i < cnt; i++) {
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nl));
    if (name === want) {
      const start = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true), raw = u8.slice(start, start + csize);
      if (method === 0) return dec.decode(raw);
      const ds = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return await new Response(ds).text();
    }
    p += 46 + nl + xl + cl;
  }
  throw new Error(want + ' が見つかりません');
}
const kids = (el, name) => [...el.childNodes].filter(n => n.localName === name);
function ptext(p) { let s = ''; p.querySelectorAll('*').forEach(n => { if (n.localName === 't') s += n.textContent; else if (n.localName === 'br' || n.localName === 'cr') s += '\n'; else if (n.localName === 'tab') s += ' '; }); return s; }
const cellText = tc => kids(tc, 'p').map(ptext).join('\n');
const MARKS = '□☑■☒✓✔☐';
function parseWordXml(xml) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const body = [...doc.getElementsByTagName('*')].find(n => n.localName === 'body');
  if (!body) throw new Error('本文が読めません');
  const days = {}; let mon = null, weeks = 0, koma = 0;
  for (const el of body.childNodes) {
    if (el.localName === 'p') {
      const m = ptext(el).match(/第\s*(\d+)\s*週[\s\u3000]*(\d{4})年\s*(\d{1,2})\/(\d{1,2})/);
      if (m) mon = ymd(new Date(+m[2], +m[3] - 1, +m[4]));
    } else if (el.localName === 'tbl' && mon) {
      const trs = kids(el, 'tr'); if (trs.length < 2) continue;
      const head = kids(trs[0], 'tc').slice(1);
      const cols = head.map(tc => {
        const t = cellText(tc).replace(/\n/g, ''), m = t.match(/(\d{1,2})\s*\/\s*(\d{1,2})\s*[（(](.)[）)]\s*(.*)/);
        if (!m) return null;
        const y0 = +mon.slice(0, 4); let best = null;
        for (const y of [y0 - 1, y0, y0 + 1]) { const d = ymd(new Date(y, +m[1] - 1, +m[2])); if (!best || Math.abs(daysBetween(mon, d)) < Math.abs(daysBetween(mon, best))) best = d; }
        const grey = [...tc.getElementsByTagName('*')].some(n => n.localName === 'color' && /^(BFBFBF|A6A6A6|D9D9D9|C0C0C0)$/i.test(n.getAttribute('w:val') || ''));
        return { date: best, label: trimJ(m[4]), grey };
      });
      weeks++;
      for (const tr of trs.slice(1)) {
        const tcs = kids(tr, 'tc'); const lead = cellText(tcs[0]);
        const isMemo = /メモ/.test(lead), pn = parseInt(lead.replace(/[^\d]/g, ''), 10);
        tcs.slice(1).forEach((tc, j) => {
          const col = cols[j]; if (!col) return;
          const t = cellText(tc);
          const D = days[col.date] || (days[col.date] = { p: {}, label: col.label, grey: col.grey });
          if (isMemo) { if (trimJ(t)) D.memo = trimJ(t); return; }
          if (!pn) return;
          const sm = t.match(new RegExp(`教科[：:]([^${MARKS}\\n]*)`)), cm = t.match(/内容[：:]([\s\S]*)/);
          const types = []; const re = new RegExp(`([${MARKS}])\\s*([^\\s${MARKS}\\u3000]+)`, 'g'); let mm;
          const typePart = cm ? t.slice(0, cm.index) : t;
          while ((mm = re.exec(typePart))) if (mm[1] !== '□' && mm[1] !== '☐') types.push(mm[2]);
          const p = { s: trimJ(sm ? sm[1] : ''), t: types, c: trimJ(cm ? cm[1] : '') };
          if (!pEmpty(p)) { D.p[pn] = p; koma++; }
        });
      }
      mon = null;
    }
  }
  return { days, weeks, koma };
}
async function importWord(file) {
  try {
    const xml = await unzipEntry(await file.arrayBuffer(), 'word/document.xml');
    const R = parseWordXml(xml);
    if (!R.weeks) throw new Error('週間表（「第◯週　2026年11/23…」の見出しと表）が見つかりません');
    const ds = Object.keys(R.days).filter(d => { const x = R.days[d]; return Object.keys(x.p).length || x.memo || x.label; });
    if (!await confirmBox(`${R.weeks}週分の表から、${ds.length}日・${R.koma}コマの記録を取り込みます。\n同じ日・同じ校時の記録は上書きされます。`, '取り込む')) return;
    const before = clone(S.days);
    for (const [d, x] of Object.entries(R.days)) {
      setDay(d, y => {
        y.p = y.p || {}; Object.assign(y.p, x.p);
        if (x.memo) y.memo = x.memo;
        if (x.label && !holiday(d)) y.label = x.label;
        if (x.grey && !holiday(d)) y.off = true;
        if ((dow(d) === 0 || dow(d) === 6) && (Object.keys(x.p).length || x.label)) y.extra = true;
      });
    }
    render(); toast(`${R.koma}コマを取り込みました`, () => { S.days = before; save(); render(); });
  } catch (e) { console.error(e); toast('取り込めませんでした：' + e.message); }
}

// ============================================================ クラウド同期
const CFG = window.IRIKOMI_CONFIG || {};
const CLOUD = !!(CFG.firebase && CFG.firebase.apiKey && window.FB);
const fb = { app: null, auth: null, db: null, user: null, ready: false };
const synced = {}; let syncedSet = '';
const userRef = () => FB.doc(fb.db, 'users', fb.user.uid);
const dayRef = id => FB.doc(fb.db, 'users', fb.user.uid, 'days', id);
function pushDiff() {
  if (!fb.ready) return;
  const ops = [];
  for (const [id, r] of Object.entries(S.days)) { const j = JSON.stringify(r); if (synced[id] !== j) { ops.push(b => b.set(dayRef(id), clone(r))); synced[id] = j; } }
  for (const id of Object.keys(synced)) if (!S.days[id]) { ops.push(b => b.delete(dayRef(id))); delete synced[id]; }
  const sj = JSON.stringify(S.settings);
  if (sj !== syncedSet) { const s = clone(S.settings); ops.push(b => b.set(userRef(), { settings: s }, { merge: true })); syncedSet = sj; }
  for (let i = 0; i < ops.length; i += 400) {
    const b = FB.writeBatch(fb.db); ops.slice(i, i + 400).forEach(f => f(b));
    b.commit().catch(e => toast('クラウドへの保存に失敗しました：' + (e.code === 'permission-denied' ? '権限がありません' : e.message)));
  }
}
let rerenderTimer = null;
function remoteChanged() {
  clearTimeout(rerenderTimer);
  rerenderTimer = setTimeout(() => { if (!$('#modal').hidden || document.activeElement?.matches?.('input,textarea,select')) return; const y = scrollY; render(); scrollTo(0, y); }, 300);
}
function startSync() {
  return new Promise(resolve => {
    let pending = 2; const done = () => { if (--pending === 0) { fb.ready = true; resolve(); } };
    let first = true;
    FB.onSnapshot(FB.collection(fb.db, 'users', fb.user.uid, 'days'), snap => {
      for (const ch of snap.docChanges()) {
        const id = ch.doc.id;
        if (ch.type === 'removed') { delete S.days[id]; delete synced[id]; }
        else { const r = ch.doc.data(); S.days[id] = r; synced[id] = JSON.stringify(r); }
      }
      if (first) { first = false; done(); } else remoteChanged();
    }, e => { toast('同期できません：' + e.message); if (first) { first = false; done(); } });
    let firstU = true;
    FB.onSnapshot(userRef(), d => {
      const m = d.data() || {};
      if (m.settings) { S.settings = fixSettings(m.settings); syncedSet = JSON.stringify(S.settings); }
      if (firstU) { firstU = false; done(); } else remoteChanged();
    }, e => { if (firstU) { firstU = false; done(); } });
  });
}
function authScreen(mode = 'login', msg = '') {
  const A = $('#auth'); A.hidden = false;
  const u = fb.auth.currentUser, brand = '<div class="brand"><span class="mark"></span>入り込み記録</div>';
  if (mode === 'verify') {
    A.innerHTML = `<div class="authbox">${brand}<p><b>${esc(u.email)}</b> に確認メールを送りました。メールのリンクを開いてから「確認しました」を押してください。</p><p class="aerr">${esc(msg)}</p>
      <div class="acts2"><button class="btn pri" id="vok">確認しました</button><button class="btn" id="vre">メールを再送</button><button class="btn" id="vout">ログアウト</button></div><p class="hint">見つからない場合は迷惑メールフォルダも確認してください。</p></div>`;
    $('#vok').onclick = async () => { await FB.reload(u); if (u.emailVerified) { await u.getIdToken(true); location.reload(); } else authScreen('verify', 'まだ確認が完了していません'); };
    $('#vre').onclick = async () => { try { await FB.sendEmailVerification(u); authScreen('verify', '再送しました'); } catch (e) { authScreen('verify', authErr(e)); } };
    $('#vout').onclick = () => FB.signOut(fb.auth).then(() => location.reload());
    return;
  }
  if (mode === 'denied') {
    A.innerHTML = `<div class="authbox">${brand}<p><b>${esc(u.email)}</b> はこのアプリを使えません。</p><p class="hint">Firebase のセキュリティルール（firestore.rules）に書いたメールアドレスと同じアドレスでログインしてください。</p><p class="aerr">${esc(msg)}</p>
      <div class="acts2"><button class="btn pri" id="dre">もう一度試す</button><button class="btn" id="dout">ログアウト</button></div></div>`;
    $('#dre').onclick = () => location.reload();
    $('#dout').onclick = () => FB.signOut(fb.auth).then(() => location.reload());
    return;
  }
  const reg = mode === 'register';
  A.innerHTML = `<form class="authbox" id="af" novalidate>${brand}<h2>${reg ? '新規登録（最初の1回だけ）' : 'ログイン'}</h2>
    <label class="f"><span>メールアドレス</span><input type="email" name="em" autocomplete="username" required></label>
    <label class="f"><span>パスワード${reg ? '（8文字以上）' : ''}</span><input type="password" name="pw" autocomplete="${reg ? 'new-password' : 'current-password'}" required></label>
    <p class="aerr">${esc(msg)}</p><button class="btn pri" type="submit" style="width:100%">${reg ? '登録する' : 'ログイン'}</button>
    <div class="acts2"><button class="btn" type="button" id="sw">${reg ? 'ログインに戻る' : '初めて使う（新規登録）'}</button>${reg ? '' : '<button class="btn" type="button" id="fg">パスワードを忘れた</button>'}</div></form>`;
  const f = $('#af');
  $('#sw').onclick = () => authScreen(reg ? 'login' : 'register');
  const fg = $('#fg'); fg && (fg.onclick = async () => { const em = f.em.value.trim(); if (!em) return authScreen('login', 'メールアドレスを入力してから押してください'); try { await FB.sendPasswordResetEmail(fb.auth, em); authScreen('login', 'パスワード再設定のメールを送りました'); } catch (e) { authScreen('login', authErr(e)); } });
  f.onsubmit = async e => {
    e.preventDefault(); const em = f.em.value.trim(), pw = f.pw.value;
    try {
      if (reg) { if (pw.length < 8) throw { code: 'short' }; const c = await FB.createUserWithEmailAndPassword(fb.auth, em, pw); await FB.sendEmailVerification(c.user); }
      else await FB.signInWithEmailAndPassword(fb.auth, em, pw);
    } catch (err) { authScreen(mode, authErr(err)); }
  };
}
function authErr(e) {
  const m = { 'auth/invalid-credential': 'メールアドレスかパスワードが違います', 'auth/wrong-password': 'パスワードが違います', 'auth/user-not-found': '登録されていないメールアドレスです', 'auth/email-already-in-use': 'このメールアドレスは登録済みです。ログインしてください', 'auth/invalid-email': 'メールアドレスの形式が正しくありません', 'auth/weak-password': 'パスワードが短すぎます', 'auth/too-many-requests': '試行回数が多すぎます。しばらく待ってください', 'auth/network-request-failed': 'インターネットに接続できません', short: 'パスワードは8文字以上にしてください' };
  return m[e.code] || ('エラー：' + (e.message || e.code));
}
async function bootCloud() {
  fb.app = FB.initializeApp(CFG.firebase);
  fb.auth = FB.getAuth(fb.app);
  fb.db = FB.initializeFirestore(fb.app, { localCache: FB.persistentLocalCache({ tabManager: FB.persistentMultipleTabManager() }) });
  return new Promise(resolve => {
    let started = false;
    FB.onAuthStateChanged(fb.auth, async u => {
      fb.user = u;
      if (!u) { $('#main').innerHTML = ''; authScreen('login'); return; }
      if (!u.emailVerified) { authScreen('verify'); return; }
      if (started) return; started = true;
      try { const t = await u.getIdTokenResult(); if (!t.claims.email_verified) await u.getIdToken(true); } catch (_) {}
      let snap = null;
      try { snap = await Promise.race([FB.getDoc(userRef()), new Promise(r => setTimeout(() => r(null), navigator.onLine ? 8000 : 1500))]); }
      catch (e) { if (e.code === 'permission-denied') { authScreen('denied'); started = false; return; } }
      // 初回：この端末に保存していた記録があればクラウドへ移す
      let local = null; try { local = JSON.parse(localStorage.getItem(LS) || 'null'); } catch (_) {}
      if (snap && !snap.exists()) {
        const base = local && local.days ? { settings: fixSettings(local.settings), days: local.days } : DEFAULT();
        try { await FB.setDoc(userRef(), { settings: clone(base.settings) }); } catch (e) { authScreen('denied', e.message); started = false; return; }
        S = { settings: base.settings, days: {} };
        await startSync();
        Object.assign(S.days, base.days);
        if (Object.keys(base.days).length) { pushDiff(); setTimeout(() => toast(`この端末の記録（${Object.keys(base.days).length}日分）をクラウドに移しました`), 800); }
      } else { S = DEFAULT(); await startSync(); }
      $('#auth').hidden = true; $('#auth').innerHTML = '';
      resolve();
    });
  });
}

// ============================================================ 起動
async function boot() {
  if (CLOUD) await bootCloud();
  else { try { const j = JSON.parse(localStorage.getItem(LS) || 'null'); if (j && j.days) S = { settings: fixSettings(j.settings), days: j.days }; } catch (_) {} }
  S.settings = fixSettings(S.settings);
  const off = $('#offline'); const upd = () => { off.hidden = navigator.onLine || !CLOUD; }; addEventListener('online', upd); addEventListener('offline', upd); upd();
  render();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
boot();
