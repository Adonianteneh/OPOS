/* Personal OS: vanilla JS, no build step, no backend. All data stays on this device (localStorage). */
(() => {
'use strict';

// ---------- helpers ----------
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => ymd(new Date());
const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const diffDays = (a, b) => Math.round((parseD(b) - parseD(a)) / 864e5);
const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return ymd(d); };
const shortDate = s => parseD(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const sum = a => a.reduce((t, x) => t + x, 0);
const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
const fmt = (n, whole) => {
  const v = whole ? Math.round(n) : n;
  return (v < 0 ? '-' : '') + new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(Math.abs(v)) ? 0 : 2, maximumFractionDigits: 2 }).format(Math.abs(v));
};
const hm = min => { min = Math.round(min); const h = Math.floor(min / 60), m = min % 60; return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m`; };
function isoWeek(dateStr) {
  const d = parseD(dateStr), t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = t.getUTCFullYear(), w = Math.ceil(((t - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7);
  return { y, w, key: `${y}-W${pad(w)}` };
}
const weekStart = s => { const d = parseD(s); return addDays(s, -((d.getDay() || 7) - 1)); };
const haptic = (p = 8) => { try { if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(p); } catch (e) {} };
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2200); }

const ICON = {
  home: '<path class="f" d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1Z"/>',
  uni: '<path class="f" d="M2 9 12 4l10 5-10 5Z"/><path d="M6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5"/>',
  money: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18"/>',
  growth: '<path d="M3 17 9 11l4 4 8-8M15 7h6v6"/>',
  habits: '<path d="M12 21c4-3 7-6.5 7-10.5A7 7 0 0 0 12 3.5 7 7 0 0 0 5 10.5C5 14.5 8 18 12 21Z"/><path d="M12 8v6M9 11h6"/>',
  company: '<circle cx="12" cy="12" r="2.5"/><circle cx="12" cy="12" r="6.5" opacity=".55"/><circle cx="12" cy="12" r="10" opacity=".3"/>',
  east: '<circle cx="12" cy="12" r="2.5"/><circle cx="12" cy="12" r="6.5" opacity=".55"/><circle cx="12" cy="12" r="10" opacity=".3"/>',
  more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  review: '<rect x="4" y="4" width="16" height="17" rx="3"/><path d="M8 2v4M16 2v4M8 12h8M8 16h5"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="3"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  check: '<path d="M2.5 6.2 5 8.5l4.5-5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
};
const svg = (name, size = 24, extra = '') => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" ${extra}>${ICON[name]}</svg>`;

// ---------- data ----------
const KEY = 'pos.v1', FKEY = 'pos.focus.v1';
const HABITS0 = () => [
  { id: 'prayer', label: 'Prayer', archived: false, traitId: null },
  { id: 'study', label: 'Study', archived: false, traitId: null },
  { id: 'exercise', label: 'Exercise', archived: false, traitId: null },
  { id: 'sleep', label: 'Sleep', archived: false, traitId: null },
  { id: 'reading', label: 'Reading', archived: false, traitId: null },
  { id: 'reflection', label: 'Reflection', archived: false, traitId: null }
];
const CHECKS = [
  { id: 'need', label: 'Real paid need' },
  { id: 'affordable', label: 'Affordable locally' },
  { id: 'jobs', label: 'Builds local jobs or skills' },
  { id: 'brand', label: 'Can stand alone under its own brand' },
  { id: 'grow', label: 'Room to grow' }
];
const STAGES = [
  { id: 'idea', label: 'Idea' },
  { id: 'researching', label: 'Researching' },
  { id: 'testing', label: 'Testing with buyers' },
  { id: 'decided', label: 'Decided' },
  { id: 'paused', label: 'Paused' }
];
const EG0 = () => ({
  testing: { name: '', launch: '', stage: '', detail: '' },
  weekActions: [],
  decisions: [],
  evidence: [],
  ideas: []
});
const ID0 = () => ({ statement: '', traits: [] });
const GOALS0 = () => [
  { id: 'degree', title: 'Degree progress', note: '' },
  { id: 'income', title: 'Stable income', note: '' },
  { id: 'business', title: 'Test real business', note: '' },
  { id: 'skills', title: 'Build skills', note: '' },
  { id: 'books', title: 'Reading', note: '' }
];
const AREAS0 = () => [
  { id: 'faith', title: 'Faith', note: '' },
  { id: 'body', title: 'Body & mind', note: '' },
  { id: 'uni', title: 'University', note: '' },
  { id: 'work', title: 'Work', note: '' },
  { id: 'eg', title: 'Company', note: '' },
  { id: 'money', title: 'Money', note: '' }
];
const DEF = () => ({
  v: 1,
  settings: { name: '', companyName: '', degreeName: '', cfuTotal: '', cfuBase: '', owners: [] },
  days: {},
  habits: HABITS0(),
  identity: ID0(),
  goals: GOALS0(),
  areas: AREAS0(),
  uni: { courses: [], exams: [], sessions: [], timer: null, lastCourse: null },
  money: { budget: null, essentials: { rent: null, food: null, transport: null, phone: null, university: null }, expenses: [], goal: null, bills: [], lastCat: 'food' },
  growth: { bookGoal: 15, stretch: 20, books: [], skills: [] },
  reviews: {},
  eg: EG0()
});
const FDEF = () => ({ pin: null, salt: null, cred: null, start: null, best: 0, totalGoodDays: 0, goodDates: [], notes: [], urges: [] });
const merge = (def, src) => {
  if (Array.isArray(def) || def === null || typeof def !== 'object') return src === undefined ? def : src;
  const out = { ...def };
  if (src && typeof src === 'object') for (const k in src) out[k] = (k in def) ? merge(def[k], src[k]) : src[k];
  return out;
};
const load = (k, d) => { try { const r = localStorage.getItem(k); return r ? merge(d(), JSON.parse(r)) : d(); } catch (e) { return d(); } };
let S = load(KEY, DEF);
let F = FDEF();
let focusEnv = null, focusKey = null, focusLegacy = false, legacySnap = null, prfOk = false, saveFChain = Promise.resolve();
function readFocusStore() {
  focusEnv = null; focusLegacy = false; legacySnap = null; F = FDEF();
  try {
    const raw = localStorage.getItem(FKEY);
    if (!raw) return;
    const o = JSON.parse(raw);
    if (o && o.v === 2 && o.data && o.iv) { focusEnv = o; return; }
    focusLegacy = true;
    legacySnap = merge(FDEF(), o);
  } catch (e) {}
}
readFocusStore();
function ensureShape() {
  if (!Array.isArray(S.habits) || !S.habits.length) S.habits = HABITS0();
  S.habits.forEach(h => { if (h.traitId === undefined) h.traitId = null; });
  S.identity = Object.assign(ID0(), S.identity || {});
  S.identity.traits = S.identity.traits || [];
  if (!Array.isArray(S.goals) || !S.goals.length) S.goals = GOALS0();
  if (!Array.isArray(S.areas) || !S.areas.length) S.areas = AREAS0();
  S.settings = Object.assign({ name: '', companyName: '', degreeName: '', cfuTotal: '', cfuBase: '', owners: [] }, S.settings || {});
  if (!Array.isArray(S.settings.owners)) S.settings.owners = [];
  const prev = S.eg || {};
  S.eg = Object.assign(EG0(), prev);
  const t = prev.testing || {};
  // Keep any saved current test as-is. The run-once flag is set so older
  // builds that rewrote a default test will not do so again.
  S.eg.testing = {
    name: t.name || '',
    launch: t.launch || '',
    stage: t.stage || '',
    detail: t.detail == null ? '' : t.detail
  };
  S.migratedStageV1 = true;
  if (!Array.isArray(S.eg.weekActions) || !S.eg.weekActions.length) {
    S.eg.weekActions = prev.weekActions || [];
    if (prev.weekAction && prev.weekAction.text) S.eg.weekActions = S.eg.weekActions.concat([Object.assign({ owner: 'Me', due: '', id: 'wa-old' }, prev.weekAction)]);
  }
  S.eg.decisions = S.eg.decisions || [];
  S.eg.evidence = S.eg.evidence || [];
  if (!Array.isArray(S.eg.ideas)) S.eg.ideas = [];
  F.totalGoodDays = F.totalGoodDays || 0;
  F.goodDates = F.goodDates || [];
  F.urges = F.urges || [];
  if (F.start && F.start < today()) commitFocusDays(addDays(today(), -1));
}
ensureShape();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Could not save: storage is full or blocked'); } };
save();
function focusPayload() {
  return { start: F.start, best: F.best || 0, totalGoodDays: F.totalGoodDays || 0, goodDates: F.goodDates || [], notes: F.notes || [], urges: F.urges || [] };
}
function applyFocusPayload(p) {
  F = merge(FDEF(), p || {});
  F.totalGoodDays = F.totalGoodDays || 0;
  F.goodDates = F.goodDates || [];
  F.urges = F.urges || [];
  F.notes = F.notes || [];
}
function saveF() {
  saveFChain = saveFChain.then(() => persistFocus()).catch(() => toast('Could not save'));
}
try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}

// ---------- constants ----------
const EV_TYPES = [
  { id: 'buyer', label: 'Buyer conversation' },
  { id: 'supplier', label: 'Supplier quote' },
  { id: 'demo', label: 'Live demo' },
  { id: 'price', label: 'Price check' }
];
const CURRENCIES = ['EUR', 'USD', 'GBP', 'ETB'];
const URGE_TRIGGERS = [
  { id: 'bored', label: 'Bored' }, { id: 'tired', label: 'Tired' }, { id: 'alone', label: 'Alone' },
  { id: 'stressed', label: 'Stressed' }, { id: 'late', label: 'Late night' }, { id: 'other', label: 'Other' }
];
const HICON = { prayer: '✝︎', study: '✎', exercise: '↗', sleep: '☾', reading: '❐', reflection: '◎' };
const ME = 'Me';
const ADD_PERSON = '__add';
function ownerList() {
  const extra = (S.settings.owners || []).filter(o => o && o !== ME);
  return [ME].concat(extra);
}
function addOwner(name) {
  const n = String(name || '').trim();
  if (!n || n === ME || n === ADD_PERSON || n === 'Both') return n && n !== ADD_PERSON ? n : '';
  S.settings.owners = S.settings.owners || [];
  if (!S.settings.owners.includes(n)) S.settings.owners.push(n);
  return n;
}
function ownerOptions(current, withBoth) {
  const list = ownerList();
  if (current && current !== ADD_PERSON && current !== 'Both' && !list.includes(current)) list.push(current);
  const opts = list.map(o => [o, o]);
  if (withBoth) opts.push(['Both', 'Both']);
  opts.push([ADD_PERSON, 'Add person']);
  return opts;
}
function resolvePerson(v, field) {
  let name = v[field];
  if (name === ADD_PERSON) name = addOwner(v['newPerson_' + field]);
  if (!name || name === ADD_PERSON) return '';
  if (name !== 'Both') addOwner(name);
  return name;
}
function bindAddPerson(wrap, field) {
  const sel = wrap.querySelector(`[name="${field}"]`);
  if (!sel) return;
  const fld = document.createElement('div');
  fld.className = 'fld';
  fld.hidden = sel.value !== ADD_PERSON;
  fld.innerHTML = `<label class="l" for="f_newPerson_${field}">New person</label><input id="f_newPerson_${field}" type="text" name="newPerson_${field}" placeholder="Name" maxlength="40" autocomplete="off">`;
  sel.closest('.fld').after(fld);
  sel.addEventListener('change', () => {
    fld.hidden = sel.value !== ADD_PERSON;
    if (!fld.hidden) { const inp = fld.querySelector('input'); if (inp) inp.focus(); }
  });
}
const evLabel = id => (EV_TYPES.find(t => t.id === id) || { label: 'Evidence' }).label;
const activeHabits = () => (S.habits || []).filter(h => !h.archived);
const habitById = id => (S.habits || []).find(h => h.id === id);
const ESS = [
  { id: 'rent', label: 'Rent' }, { id: 'food', label: 'Food' }, { id: 'transport', label: 'Transport' },
  { id: 'phone', label: 'Phone' }, { id: 'university', label: 'University fees' }
];
const OTHER = [{ id: 'fun', label: 'Going out' }, { id: 'health', label: 'Health' }, { id: 'shopping', label: 'Shopping' }, { id: 'other', label: 'Other' }];
const catLabel = id => (ESS.concat(OTHER).find(c => c.id === id) || { label: 'Other' }).label;
const isEss = id => ESS.some(c => c.id === id);

// ---------- derived ----------
const dayCount = d => activeHabits().filter(h => (S.days[d] || {})[h.id]).length;
function bestStreak(id) {
  const keys = Object.keys(S.days).filter(d => (S.days[d] || {})[id]).sort();
  if (!keys.length) return 0;
  let best = 1, run = 1;
  for (let i = 1; i < keys.length; i++) {
    if (diffDays(keys[i - 1], keys[i]) === 1) { run++; if (run > best) best = run; }
    else run = 1;
  }
  return best;
}
function consistency(id, n = 30) {
  let c = 0;
  for (let i = 0; i < n; i++) if ((S.days[addDays(today(), -i)] || {})[id]) c++;
  return Math.round(c / n * 100);
}
function goodDays(id) {
  return Object.keys(S.days).filter(d => (S.days[d] || {})[id]).length;
}
function recOf(d) { return S.days[d] || (S.days[d] = {}); }
function refreshF() {
  /* Encrypted Focus lives in memory while unlocked. Reloading from localStorage would lose the key or leak plaintext. */
  if (focusKey) return;
  if (focusLegacy && legacySnap) return;
  readFocusStore();
}
function commitFocusDays(end) { refreshF();
  if (!F.start) return;
  F.goodDates = F.goodDates || [];
  let d = F.start;
  const last = end < F.start ? F.start : end;
  while (d <= last) {
    if (!F.goodDates.includes(d)) F.goodDates.push(d);
    d = addDays(d, 1);
  }
  F.totalGoodDays = F.goodDates.length;
  F.best = Math.max(F.best || 0, streakFocus());
}
function streakFocus() { return F.start ? Math.max(0, diffDays(F.start, today())) : 0; }
function focusTotals() {
  if (F.start && F.start < today()) commitFocusDays(addDays(today(), -1));
  const cur = streakFocus();
  return { current: cur, best: Math.max(F.best || 0, cur), total: (F.goodDates || []).length || (F.totalGoodDays || 0) };
}
function ideaQuote(id) {
  return (S.eg.evidence || []).filter(e => e.type === 'supplier' && e.ideaId === id && e.amount != null)
    .sort((a, b) => b.date.localeCompare(a.date) || (b.ts || 0) - (a.ts || 0))[0] || null;
}
function allLessons() {
  return Object.keys(S.days).sort().reverse().flatMap(d => {
    const r = (S.days[d] || {})._ref;
    if (!r || !(r.slip || r.lesson)) return [];
    return [{ date: d, slip: r.slip || '', lesson: r.lesson || '', trigger: r.trigger || '', win: r.win || '' }];
  });
}
function traitVotes(traitId, from, to) {
  const hs = activeHabits().filter(h => h.traitId === traitId);
  let n = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) hs.forEach(h => { if ((S.days[d] || {})[h.id]) n++; });
  return n;
}
function streak(pred) {
  let n = 0, d = today();
  if (!pred(d)) d = addDays(d, -1);
  while (pred(d) && n < 3650) { n++; d = addDays(d, -1); }
  return n;
}
const studyMinutes = (from, to) => sum(S.uni.sessions.filter(x => x.date >= from && x.date <= to).map(x => x.min));
const cfuDone = () => (S.settings.cfuBase || 0) + sum(S.uni.courses.filter(c => c.passed).map(c => c.cfu || 0));
const upcomingExams = () => S.uni.exams.filter(e => e.date >= today()).sort((a, b) => a.date.localeCompare(b.date));
const dueLabel = d => {
  const n = diffDays(today(), d);
  if (n < 0) return { t: 'Overdue', hot: true };
  if (n === 0) return { t: 'Today', hot: true };
  if (n === 1) return { t: 'Tomorrow', hot: true };
  if (n <= 14) return { t: `${n} days`, hot: true };
  return { t: shortDate(d), hot: false };
};
function moneyCalc() {
  const m = S.money, mk = today().slice(0, 7);
  const ex = m.expenses.filter(e => e.date.startsWith(mk));
  const ess = ESS.map(c => {
    const planned = m.essentials[c.id] || 0, spent = sum(ex.filter(e => e.cat === c.id).map(e => e.amount));
    return { ...c, planned, spent, over: Math.max(spent - planned, 0) };
  });
  const planned = sum(ess.map(e => e.planned));
  const over = sum(ess.map(e => e.over));
  const other = sum(ex.filter(e => !isEss(e.cat)).map(e => e.amount));
  const goalMonth = m.goal ? sum(m.goal.entries.filter(e => e.date.startsWith(mk)).map(e => e.amount)) : 0;
  // Left = expected income - all essentials (reserved in full, paid or not)
  //        - savings this month - extra (non-essential) spending
  //        - any overage in essential categories (spend above the reserved amount).
  // Spend within an essential's reserve is not subtracted again.
  const income = m.budget || 0;
  const left = income - planned - goalMonth - other - over;
  const now = new Date(), dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysLeft = dim - now.getDate() + 1;
  const perDay = daysLeft ? left / daysLeft : left;
  return { ess, planned, over, other, goalMonth, income, left, perDay, daysLeft, ex };
}
const goalSaved = () => S.money.goal ? sum(S.money.goal.entries.map(e => e.amount)) : 0;

// ---------- sheets ----------
const layer = () => $('#layer');
function closeSheet(instant) {
  const w = $('.sheetwrap', layer()); if (!w) return;
  if (instant) { w.remove(); return; }
  w.querySelector('.sheet').classList.add('out'); w.querySelector('.scrim').classList.add('out');
  setTimeout(() => w.remove(), 190);
}
function fieldHTML(f) {
  const id = 'f_' + f.name, v = f.value ?? '';
  let inner = '';
  if (f.type === 'textarea') inner = `<textarea id="${id}" name="${f.name}" placeholder="${esc(f.placeholder || '')}" maxlength="${f.max || 600}">${esc(v)}</textarea>`;
  else if (f.type === 'select') inner = `<select id="${id}" name="${f.name}">${f.options.map(([val, lab]) => `<option value="${esc(val)}"${String(val) === String(v) ? ' selected' : ''}>${esc(lab)}</option>`).join('')}</select>`;
  else if (f.type === 'chips') inner = `<div class="chipsx">${f.options.map(([val, lab]) => `<label><input type="radio" name="${f.name}" value="${esc(val)}"${val === v ? ' checked' : ''}><span>${esc(lab)}</span></label>`).join('')}</div>`;
  else if (f.type === 'date') inner = `<input id="${id}" type="date" name="${f.name}" value="${esc(v)}">`;
  else if (f.type === 'money' || f.type === 'number') inner = `<input id="${id}" type="text" inputmode="${f.type === 'number' ? 'numeric' : 'decimal'}" name="${f.name}" value="${esc(v)}" placeholder="${esc(f.placeholder || '')}" autocomplete="off">`;
  else inner = `<input id="${id}" type="text" name="${f.name}" value="${esc(v)}" placeholder="${esc(f.placeholder || '')}" maxlength="${f.max || 120}" autocomplete="off">`;
  return `<div class="fld${f.big ? ' big' : ''}">${f.label ? `<label class="l" for="${id}">${esc(f.label)}</label>` : ''}${inner}${f.hint ? `<div class="hint">${esc(f.hint)}</div>` : ''}</div>`;
}
let sheetDelete = null;
function openSheet(o) {
  closeSheet(true);
  sheetDelete = o.onDelete || null;
  const w = document.createElement('div'); w.className = 'sheetwrap';
  w.innerHTML = `<div class="scrim" data-act="close"></div><form class="sheet" novalidate><div class="grab"></div>
    <h2>${esc(o.title)}</h2>${o.sub ? `<div class="sub">${esc(o.sub)}</div>` : ''}${o.html || ''}${(o.fields || []).map(fieldHTML).join('')}
    ${o.noSave ? '' : `<button class="btn" type="submit">${esc(o.saveLabel || 'Save')}</button>`}
    ${o.onDelete ? `<button class="btn danger" type="button" data-act="sheetDelete">${esc(o.deleteLabel || 'Delete')}</button>` : ''}
    <button class="btn plain" type="button" data-act="close">${o.noSave ? 'Close' : 'Cancel'}</button></form>`;
  layer().appendChild(w);
  const form = $('form', w);
  form.addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(form), vals = {};
    for (const [k, v] of fd.entries()) vals[k] = typeof v === 'string' ? v.trim() : v;
    for (const f of o.fields || []) if (f.required && !String(vals[f.name] ?? '').trim()) { toast(`${f.label || 'This field'} is needed`); return; }
    const ret = o.onSave && o.onSave(vals);
    if (ret === false) return;
    Promise.resolve(ret).then(r => { if (r !== false) closeSheet(); }).catch(() => closeSheet());
  });
  if (o.onOpen) o.onOpen(w);
  if (!o.noFocus) { const first = $('input[type=text],textarea', form); if (first) first.focus({ preventScroll: true }); }
}
const confirmSheet = (title, sub, label, fn) => openSheet({ title, sub, saveLabel: label, onSave: () => { fn(); }, noFocus: true });

// ---------- router ----------
const TABS = [['today', 'Today', 'home'], ['habits', 'Habits', 'habits'], ['uni', 'Uni', 'uni'], ['company', 'Company', 'company'], ['review', 'Review', 'review']];
let route = 'today', uniTab = 'overview', reviewTab = 'week', flash = false, focusReturn = 'today', lessonQ = '';
let unlocked = false;
let L = { mode: 'enter', buf: '', pending: '', changing: false };
let fpCache = false;
const FOCUS_ITER = 600000;
const PIN_MAX = 16;
const te = new TextEncoder();
const td = new TextDecoder();

function bufToB64(buf) {
  return btoa(String.fromCharCode(...new Uint8Array(buf)));
}
function b64ToBuf(b64) {
  const bin = atob(b64);
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u.buffer;
}
function randBytes(n) { return crypto.getRandomValues(new Uint8Array(n)); }
async function sha256bytes(buf) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', buf));
}
async function pinHash(pin, salt) {
  const buf = await crypto.subtle.digest('SHA-256', te.encode(String(salt) + ':' + String(pin)));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}
async function pinMatchesLegacy(pin, snap) {
  if (!snap || !snap.pin || !snap.salt || !pin) return false;
  return (await pinHash(pin, snap.salt)) === snap.pin;
}
async function deriveFocusKey(pin, saltBuf, iter) {
  const base = await crypto.subtle.importKey('raw', te.encode(String(pin)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: saltBuf, iterations: iter || FOCUS_ITER, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}
async function encryptPayload(key, obj) {
  const iv = randBytes(12);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, te.encode(JSON.stringify(obj)));
  return { iv: bufToB64(iv), data: bufToB64(ct) };
}
async function decryptPayload(key, iv, data) {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(b64ToBuf(iv)) }, key, b64ToBuf(data));
  return JSON.parse(td.decode(pt));
}
async function aesFromSecret(secret) {
  const raw = secret instanceof ArrayBuffer ? new Uint8Array(secret) : secret;
  const keyBytes = raw.byteLength === 32 ? raw : await sha256bytes(raw);
  return crypto.subtle.importKey('raw', keyBytes, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}
async function wrapKeyWithSecret(key, secret) {
  const raw = await crypto.subtle.exportKey('raw', key);
  const wk = await aesFromSecret(secret);
  const iv = randBytes(12);
  const wrapped = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, wk, raw);
  return { iv: bufToB64(iv), data: bufToB64(wrapped) };
}
async function unwrapKeyWithSecret(secret, prf) {
  const wk = await aesFromSecret(secret);
  const raw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(b64ToBuf(prf.iv)) }, wk, b64ToBuf(prf.wrapped));
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, true, ['encrypt', 'decrypt']);
}
async function persistFocus() {
  if (!focusKey) return;
  const encd = await encryptPayload(focusKey, focusPayload());
  const env = {
    v: 2,
    salt: focusEnv && focusEnv.salt,
    iter: (focusEnv && focusEnv.iter) || FOCUS_ITER,
    iv: encd.iv,
    data: encd.data,
    fails: (focusEnv && focusEnv.fails) || 0,
    until: (focusEnv && focusEnv.until) || 0
  };
  if (focusEnv && focusEnv.prf) env.prf = focusEnv.prf;
  focusEnv = env;
  localStorage.setItem(FKEY, JSON.stringify(env));
}
function hasFocusPin() { return !!(focusEnv || (focusLegacy && legacySnap && legacySnap.pin)); }
function lockFocusMem() {
  unlocked = false;
  focusKey = null;
  F = FDEF();
}
function lockWaitMs() {
  const until = focusEnv && focusEnv.until;
  return until ? Math.max(0, until - Date.now()) : 0;
}
function bumpPinFail() {
  const fails = ((focusEnv && focusEnv.fails) || 0) + 1;
  const wait = Math.min(30000, 1000 * Math.pow(2, Math.max(0, fails - 1)));
  if (!focusEnv) focusEnv = { v: 2 };
  focusEnv.fails = fails;
  focusEnv.until = Date.now() + wait;
  try {
    const raw = localStorage.getItem(FKEY);
    if (raw) {
      const o = JSON.parse(raw);
      o.fails = focusEnv.fails;
      o.until = focusEnv.until;
      localStorage.setItem(FKEY, JSON.stringify(o));
      if (o.v === 2) focusEnv = Object.assign(focusEnv, o);
    }
  } catch (e) {}
  return wait;
}
function clearPinFails() {
  if (!focusEnv) return;
  focusEnv.fails = 0;
  focusEnv.until = 0;
}
async function fpAvail() {
  prfOk = false;
  fpCache = false;
  try {
    fpCache = !!(window.PublicKeyCredential && PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
    if (fpCache && typeof PublicKeyCredential.getClientCapabilities === 'function') {
      const c = await PublicKeyCredential.getClientCapabilities();
      const flag = c && (c['extension:prf'] ?? (c.extensions && c.extensions.prf));
      if (flag === false) fpCache = false;
      if (flag === true) prfOk = true;
    }
  } catch (e) { fpCache = false; }
  return fpCache;
}
function fpUsable() { return !!(focusEnv && focusEnv.prf && (fpCache || prfOk)); }
async function fpRegister() {
  if (!focusKey) throw new Error('locked');
  const ev = randBytes(32);
  const cred = await navigator.credentials.create({
    publicKey: {
      challenge: randBytes(32),
      rp: { name: 'Personal OS' },
      user: { id: randBytes(16), name: 'focus', displayName: 'Focus' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'preferred', userVerification: 'required' },
      extensions: { prf: { eval: { first: ev } } },
      timeout: 15000
    }
  });
  if (!cred) throw new Error('no credential');
  const ext = cred.getClientExtensionResults && cred.getClientExtensionResults();
  const secret = ext && ext.prf && ext.prf.results && ext.prf.results.first;
  if (!secret) throw new Error('no-prf');
  const wrapped = await wrapKeyWithSecret(focusKey, secret);
  focusEnv = focusEnv || {};
  focusEnv.prf = { cred: bufToB64(cred.rawId), ev: bufToB64(ev), iv: wrapped.iv, wrapped: wrapped.data };
  prfOk = true;
  await persistFocus();
  return true;
}
async function fpAssert() {
  if (!focusEnv || !focusEnv.prf) return false;
  const assertion = await navigator.credentials.get({
    publicKey: {
      challenge: randBytes(32),
      allowCredentials: [{ type: 'public-key', id: b64ToBuf(focusEnv.prf.cred) }],
      userVerification: 'required',
      extensions: { prf: { eval: { first: new Uint8Array(b64ToBuf(focusEnv.prf.ev)) } } },
      timeout: 15000
    }
  });
  const ext = assertion.getClientExtensionResults && assertion.getClientExtensionResults();
  const secret = ext && ext.prf && ext.prf.results && ext.prf.results.first;
  if (!secret) return false;
  const key = await unwrapKeyWithSecret(secret, focusEnv.prf);
  const payload = await decryptPayload(key, focusEnv.iv, focusEnv.data);
  focusKey = key;
  applyFocusPayload(payload);
  clearPinFails();
  return true;
}
function afterUnlock() {
  unlocked = true;
  L.buf = '';
  L.pending = '';
  L.changing = false;
  hideLock();
  render(true);
}
function hideLock() {
  delete document.body.dataset.mode;
  const el = $('#lockLayer');
  if (el) el.remove();
}
function showLock() {
  document.body.dataset.mode = 'lock';
  let el = $('#lockLayer');
  const fresh = !el;
  if (!el) {
    el = document.createElement('div');
    el.id = 'lockLayer';
    el.className = 'lock';
    layer().prepend(el);
    if (!L.changing) {
      L.mode = hasFocusPin() ? 'enter' : 'setup1';
      L.buf = '';
      L.pending = '';
    }
  }
  paintLock();
  if (fresh) fpAvail().then(() => { if ($('#lockLayer')) paintLock(); });
}
function paintLock() {
  const el = $('#lockLayer'); if (!el) return;
  const titles = { setup1: 'Choose a PIN', setup2: 'Confirm your PIN', enter: 'Enter your PIN' };
  const hint = {
    setup1: 'Four or more digits. A forgotten PIN means your Focus notes cannot be recovered.',
    setup2: 'Type the same PIN once more. If you forget it, these notes cannot be recovered.',
    enter: 'Locked and encrypted with your PIN. A longer PIN is stronger.'
  }[L.mode];
  const nDots = Math.max(4, Math.min(PIN_MAX, L.buf.length || 4));
  const dots = Array.from({ length: nDots }, (_, i) => `<i class="${i < L.buf.length ? 'f' : ''}"></i>`).join('');
  const letters = { 2: 'ABC', 3: 'DEF', 4: 'GHI', 5: 'JKL', 6: 'MNO', 7: 'PQRS', 8: 'TUV', 9: 'WXYZ' };
  const waiting = lockWaitMs();
  const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9, 'bk', 0, 'bs'].map(k => {
    if (k === 'bk') return '<button class="e" tabindex="-1" aria-hidden="true"></button>';
    if (k === 'bs') return `<button class="e bk" data-act="keyBack" aria-label="Delete"${waiting ? ' disabled' : ''}><svg width="28" height="22" viewBox="0 0 28 22" fill="none" stroke="#F7F5F1" stroke-width="2" stroke-linejoin="round"><path d="M9 2h16a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H9l-8-9Z"/><path d="m14 8 6 6M20 8l-6 6" stroke-linecap="round"/></svg></button>`;
    return `<button data-act="key" data-v="${k}" aria-label="${k}"${waiting ? ' disabled' : ''}>${k}${letters[k] ? `<small>${letters[k]}</small>` : ''}</button>`;
  }).join('');
  const canGo = L.buf.length >= 4 && !waiting;
  const fpBtn = (L.mode === 'enter' && fpUsable() && !waiting) ? `<button class="face" data-act="fpUnlock">Use fingerprint</button>` : '';
  const forgot = (L.mode === 'enter' && hasFocusPin()) ? `<button class="face" style="color:#8A8478;font-weight:500" data-act="forgotPin">Forgot PIN?</button>` : '';
  const waitLine = waiting ? `<div class="muted" style="color:#D38E6E;margin-top:10px;text-align:center">Try again in ${Math.ceil(waiting / 1000)}s</div>` : '';
  el.innerHTML = `<button class="back" data-act="lockClose" aria-label="Close"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#A8A296" stroke-width="2" stroke-linecap="round"><path d="M15 5 8 12l7 7"/></svg></button>
    <div class="lockc" id="lockc">
      <div class="lic"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#B5562F" stroke-width="2" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="3"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></div>
      <div style="font-size:21px;font-weight:700">Focus</div>
      <div style="font-size:14px;color:#8A8478;margin-top:6px">${titles[L.mode] || 'Enter your PIN'}</div>
      <div class="muted" style="color:#A8A296;margin-top:8px;text-align:center;max-width:280px;line-height:1.4">${hint}</div>
      <div class="dots">${dots}</div>
      <div class="keys">${keys}</div>
      <button class="go" data-act="keyGo" ${canGo ? '' : 'disabled'}>Continue</button>
      ${waitLine}${fpBtn}${forgot}
    </div>`;
  if (waiting) setTimeout(() => { if ($('#lockLayer')) paintLock(); }, Math.min(waiting, 1000));
}
async function migrateLegacyToEncrypted(pin, snap) {
  const salt = randBytes(16);
  const key = await deriveFocusKey(pin, salt, FOCUS_ITER);
  applyFocusPayload({
    start: snap.start, best: snap.best, totalGoodDays: snap.totalGoodDays,
    goodDates: snap.goodDates, notes: snap.notes, urges: snap.urges
  });
  focusKey = key;
  focusEnv = { v: 2, salt: bufToB64(salt), iter: FOCUS_ITER, fails: 0, until: 0 };
  focusLegacy = false;
  legacySnap = null;
  await persistFocus();
}
async function setupNewPin(pin) {
  const salt = randBytes(16);
  const key = await deriveFocusKey(pin, salt, FOCUS_ITER);
  if (!L.changing) applyFocusPayload(FDEF());
  focusKey = key;
  focusEnv = { v: 2, salt: bufToB64(salt), iter: FOCUS_ITER, fails: 0, until: 0 };
  if (L.changing && focusEnv) { /* payload already in F */ }
  focusLegacy = false;
  legacySnap = null;
  await persistFocus();
}
async function unlockWithPin(pin) {
  if (focusEnv && focusEnv.data) {
    const key = await deriveFocusKey(pin, new Uint8Array(b64ToBuf(focusEnv.salt)), focusEnv.iter || FOCUS_ITER);
    const payload = await decryptPayload(key, focusEnv.iv, focusEnv.data);
    focusKey = key;
    applyFocusPayload(payload);
    clearPinFails();
    await persistFocus();
    return true;
  }
  if (focusLegacy && legacySnap && await pinMatchesLegacy(pin, legacySnap)) {
    await migrateLegacyToEncrypted(pin, legacySnap);
    return true;
  }
  return false;
}
async function checkPin(auto) {
  if (auto) return;
  if (lockWaitMs()) { paintLock(); return; }
  if (L.mode === 'setup1') {
    if (L.buf.length < 4) return;
    L.pending = L.buf; L.buf = ''; L.mode = 'setup2'; paintLock(); return;
  }
  if (L.mode === 'setup2') {
    if (L.buf.length < 4) return;
    if (L.buf !== L.pending) {
      toast('PINs did not match. Try again.');
      L.buf = ''; L.pending = ''; L.mode = 'setup1'; paintLock(); return;
    }
    const changing = L.changing;
    await setupNewPin(L.buf);
    L.changing = false;
    afterUnlock();
    if (!changing) {
      await fpAvail();
      if (fpCache) {
        openSheet({
          title: 'Use fingerprint next time?',
          sub: 'Optional, and only if this device can wrap the key with a fingerprint secret. Your PIN still works. If this device cannot do that, fingerprint will stay off.',
          saveLabel: 'Use fingerprint',
          noFocus: true,
          onSave: () => fpRegister().then(() => toast('Fingerprint ready')).catch(err => {
            if (String(err && err.message) === 'no-prf') toast('This device cannot protect the key with a fingerprint. Use your PIN.');
            else toast('Could not set up fingerprint');
          })
        });
      }
    }
    return;
  }
  if (L.mode === 'enter') {
    try {
      if (await unlockWithPin(L.buf)) { afterUnlock(); return; }
    } catch (e) { /* wrong key / bad data */ }
    const wait = bumpPinFail();
    const dots = $('#lockLayer .dots');
    if (dots) { dots.classList.add('shake'); setTimeout(() => dots.classList.remove('shake'), 400); }
    L.buf = '';
    paintLock();
    if (wait) setTimeout(() => { if ($('#lockLayer')) paintLock(); }, wait);
  }
}

const tabOf = r => r === 'focus' ? (focusReturn || 'today') : (r === 'money' ? 'today' : (r === 'east' ? 'company' : r));
function go(r, anim = true) {
  if (r === 'growth') r = 'habits';
  if (r === 'east' || r === 'more') r = r === 'east' ? 'company' : 'review';
  if (route === 'focus' && r !== 'focus') lockFocusMem();
  route = r; render(anim);
  history.replaceState(null, '', '#' + (r === 'focus' ? focusReturn : r));
  $('#view').scrollTop = 0;
}
function renderTabs() {
  const cur = tabOf(route);
  $('#tabs').innerHTML = TABS.map(([id, label, ic]) => `<button class="ti${cur === id ? ' a' : ''}" data-act="nav" data-v="${id}" aria-label="${label}"${cur === id ? ' aria-current="page"' : ''}>${svg(ic)}${label}</button>`).join('');
  $('#fab').hidden = !(route === 'today' || route === 'habits' || route === 'company' || route === 'money' || route === 'review');
}
function $$autosize() { document.querySelectorAll('textarea.ans').forEach(t => { t.style.height = 'auto'; t.style.height = Math.max(44, t.scrollHeight + 2) + 'px'; }); }
function render(anim) {
  const v = $('#view');
  const views = { today: vToday, habits: vHabits, uni: vUni, company: vCompany, east: vCompany, money: vMoney, review: vReview, focus: () => unlocked ? vFocus() : (focusReturn === 'habits' ? vHabits() : vToday()) };
  v.innerHTML = (views[route] || vToday)();
  if (anim) { v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter'); }
  renderTabs();
  if ((route === 'review' || route === 'today') && typeof $$autosize === 'function') $$autosize();
  if (route === 'focus' && !unlocked) showLock(); else if (route !== 'focus') hideLock();
}
const hdr = (eyebrow, title, right) => `<div class="hdr"><div><div class="eyebrow">${eyebrow}</div><h1>${title}</h1></div>${right === undefined ? `<button class="av" data-act="settings" aria-label="Settings">${esc((S.settings.name || 'A').trim()[0] || 'A').toUpperCase()}</button>` : right}</div>`;
const emptyCard = (icon, title, text, btn, act) => `<div class="card empty"><div class="ei">${svg(icon, 24, 'fill="none" stroke="#8A8478" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"')}</div><div class="et">${title}</div><div class="muted">${text}</div>${btn ? `<button class="btn" data-act="${act}">${btn}</button>` : ''}</div>`;

// ---------- Today ----------
function vToday() {
  const now = new Date(), h = now.getHours();
  const greet = h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  const d = today(), rec = S.days[d] || {}, habits = activeHabits();
  const done = habits.filter(i => rec[i.id]).length, total = habits.length, pct = total ? done / total : 0;
  const next = habits.find(i => !rec[i.id]);
  const st = streak(x => dayCount(x) >= Math.max(3, Math.ceil((total || 6) / 2)));
  const idn = S.identity || ID0();
  const ref = rec._ref || {};
  const mc = S.money.budget != null ? moneyCalc() : null;
  const moneyLine = mc
    ? `<button class="card line-money${mc.left < 0 ? ' over' : ''}" data-act="nav" data-v="money"><span class="muted" style="font-weight:600">Left this month</span><span class="amt${mc.left < 0 ? ' neg-amt' : ''}">${fmt(mc.left)}${mc.daysLeft && mc.left >= 0 ? ` · ${fmt(mc.perDay, true)}/day` : ''} ›</span>${mc.left < 0 ? `<span class="over-line" style="flex-basis:100%">Over by ${fmt(Math.abs(mc.left))}</span>` : ''}</button>`
    : `<button class="card line-money" data-act="nav" data-v="money"><span class="muted" style="font-weight:600">Left this month</span><span class="muted">Set money ›</span></button>`;
  const goodDayTotal = Object.keys(S.days).filter(d => activeHabits().some(h => (S.days[d] || {})[h.id])).length;
  const right = st >= 2 ? `<div class="pill" style="margin-top:22px;white-space:nowrap">${st}-day streak</div>` : undefined;
  const identInner = idn.statement
    ? `<div class="ch" style="margin:0"><div class="ident-kicker">Who I’m becoming</div><button class="see" data-act="editIdentity">Edit</button></div>
        <div class="stmt">${esc(idn.statement)}</div>
        ${idn.traits.length ? `<div class="traits">${idn.traits.map(t => `<span class="trait">${esc(t.name)}</span>`).join('')}</div>` : '<div class="muted">Add 3 to 5 traits you want to be known for.</div>'}`
    : `<div class="ident-kicker">Who I’m becoming</div>
        <div class="stmt ph">I am a man who…</div>
        <div class="muted" style="margin-top:8px;line-height:1.4">Write this in your own words. It will open every day.</div>
        <button class="btn" data-act="editIdentity" style="margin-top:14px">Write my statement</button>`;
  return `${hdr(now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }), `${greet},<br>${esc(S.settings.name || 'there')}`, right)}
  <div class="card ident">${identInner}</div>
  <div class="card"><div class="ch"><div class="ct">Today’s votes</div><div class="see" style="pointer-events:none">${done} of ${total || 0}</div></div>
    ${habits.length ? `<div class="habits">${habits.map(i => `<button class="hb${rec[i.id] ? ' on' : ''}" data-act="tick" data-v="${i.id}" aria-pressed="${!!rec[i.id]}"><div class="hc">${HICON[i.id] || esc((i.label || '?')[0])}</div>${esc(i.label)}</button>`).join('')}</div><div class="bar"><i style="width:${Math.round(pct * 100)}%"></i></div>
      <div class="muted" style="margin-top:10px">${goodDayTotal} good day${goodDayTotal === 1 ? '' : 's'} so far. A slip never resets this.</div>` : '<div class="muted">Add a habit in Habits to start the day.</div>'}</div>
  <div class="card" style="padding:14px 16px"><div class="muted" style="font-weight:600">Morning intention</div>
    <textarea class="ans dayfield" data-field="intention" rows="1" placeholder="One thing that matters today…" style="margin:8px 0 0">${esc(rec._int || '')}</textarea></div>
  <div class="card"><div class="ch"><div class="ct">Evening reflection</div><span class="muted">About a minute</span></div>
    <textarea class="ans dayfield" data-field="win" rows="1" placeholder="One win">${esc(ref.win || '')}</textarea>
    <textarea class="ans dayfield" data-field="slip" rows="1" placeholder="A slip or miss (optional)">${esc(ref.slip || '')}</textarea>
    <textarea class="ans dayfield" data-field="lesson" rows="1" placeholder="The lesson">${esc(ref.lesson || '')}</textarea>
    <textarea class="ans dayfield" data-field="trigger" rows="1" placeholder="What triggered me (optional)">${esc(ref.trigger || '')}</textarea>
    <textarea class="ans dayfield" data-field="tomorrow" rows="1" placeholder="Tomorrow’s one most important thing">${esc(ref.tomorrow || '')}</textarea>
    <div class="q">Energy / mood</div>
    <div class="score">${[1,2,3,4,5].map(n => `<button data-act="mood" data-v="${n}" class="${ref.energy === n ? 'on' : ''}">${n}</button>`).join('')}</div>
    <div class="savedtag" id="daysaved"></div>
    <button class="btn plain" data-act="nav" data-v="review">Lessons log in Review</button></div>
  <button class="card lr" style="width:100%;margin-bottom:12px" data-act="openFocus"><span class="hcirc" style="background:#1C1B19;color:#F7F5F1">◎</span><span><span class="hn">Focus</span><span class="hs">Private · tap to unlock</span></span><span class="sp muted" style="font-size:22px">›</span></button>
  ${moneyLine}`;
}

// ---------- University ----------
const courseById = id => S.uni.courses.find(c => c.id === id);
function resumeCourse() {
  return courseById(S.uni.lastCourse) || S.uni.courses.find(c => !c.passed) || S.uni.courses[0] || null;
}
function vUni() {
  const done = cfuDone(), tot = num(S.settings.cfuTotal), pct = tot ? Math.min(100, Math.round(done / tot * 100)) : 0;
  const added = sum(S.uni.courses.filter(c => c.passed).map(c => c.cfu || 0));
  const base = num(S.settings.cfuBase) || 0;
  let body = '';
  if (uniTab === 'overview') {
    const c = resumeCourse(), ex = upcomingExams().slice(0, 3);
    body = `<div class="card"><div class="ch" style="margin:0"><div class="muted" style="font-weight:600">Degree progress</div><button class="see" data-act="editCfu">Edit</button></div>
      <div style="display:flex;align-items:baseline;gap:6px;margin-top:4px"><div class="big">${done}</div><div class="muted" style="font-size:16px">/ ${tot || '—'} CFU</div>${tot ? `<div class="pill n">${pct}%</div>` : '<div class="pill n">Set total</div>'}</div>
      <div class="bar"><i style="width:${pct}%"></i></div>
      <div class="muted" style="margin-top:10px">${base} CFU as your starting point${added ? ` + ${added} passed here` : ''}.</div></div>
    ${c ? `<div class="card resume"><div class="ch" style="margin:0"><div class="muted" style="font-weight:600">Pick up where you stopped</div><button class="see" data-act="pickCourse">Change</button></div>
      <button style="display:block;width:100%" data-act="editCourse" data-id="${c.id}"><div style="font-size:17px;font-weight:700;margin-top:6px">${esc(c.name)}</div>
      <div class="muted" style="margin-top:3px">${c.stopped ? esc(c.stopped) : 'No note yet. Tap to add where you stopped.'}${c.lastMin ? ` · last session ${hm(c.lastMin)}` : ''}</div></button>
      <button class="btn" data-act="startSession">Start 25-min session</button></div>`
      : emptyCard('uni', 'Add your first course', 'Courses hold your CFU and a note on where you stopped, so you can pick up in one tap.', 'Add a course', 'addCourse')}
    <div class="card"><div class="ch"><div class="ct">Next exams</div>${S.uni.exams.length ? '<button class="see" data-act="uniTab" data-v="exams">All</button>' : ''}</div>
      ${ex.length ? ex.map(examRow).join('') : '<div class="muted" style="padding:4px 0 6px">No exam dates yet.</div><button class="link" data-act="addExam" style="padding:6px 0">Add an exam date</button>'}</div>`;
  } else if (uniTab === 'exams') {
    const all = S.uni.exams.slice().sort((a, b) => a.date.localeCompare(b.date)), up = all.filter(e => e.date >= today()), past = all.filter(e => e.date < today()).reverse();
    body = `<div class="card"><div class="ch"><div class="ct">Upcoming</div><button class="see" data-act="addExam">Add</button></div>${up.length ? up.map(examRow).join('') : '<div class="muted">No upcoming exams. Add one when you know the date.</div>'}</div>
      ${past.length ? `<div class="card"><div class="ct" style="margin-bottom:6px">Past</div>${past.map(e => examRow(e, true)).join('')}</div>` : ''}`;
  } else {
    body = S.uni.courses.length ? `<div class="card"><div class="ch"><div class="ct">Courses</div><button class="see" data-act="addCourse">Add</button></div>
      ${S.uni.courses.map(c => `<button class="exam" data-act="editCourse" data-id="${c.id}"><div class="dt"><b>${c.cfu || 0}</b><s>CFU</s></div><div style="min-width:0"><div class="nm">${esc(c.name)}</div><div class="sm">${c.stopped ? esc(c.stopped) : 'No note yet'}</div></div>${c.passed ? '<span class="pill ok">Passed</span>' : ''}</button>`).join('')}</div>`
      : emptyCard('uni', 'No courses yet', 'Add the courses you are working on. Each one keeps its CFU and a “where I stopped” note.', 'Add a course', 'addCourse');
  }
  const degreeEyebrow = (S.settings.degreeName || '').trim() ? esc(S.settings.degreeName) : 'Your degree';
  return `${hdr(degreeEyebrow, 'University')}
  <div class="seg">${[['overview', 'Overview'], ['exams', 'Exams'], ['courses', 'Courses']].map(([id, l]) => `<button class="${uniTab === id ? 'on' : ''}" data-act="uniTab" data-v="${id}">${l}</button>`).join('')}</div>${body}`;
}
function examRow(e, past) {
  const d = parseD(e.date), dl = dueLabel(e.date), c = e.courseId ? courseById(e.courseId) : null;
  return `<button class="exam${past ? ' past' : ''}" data-act="editExam" data-id="${e.id}"><div class="dt"><s>${d.toLocaleDateString('en-GB', { month: 'short' })}</s><b>${d.getDate()}</b></div><div style="min-width:0"><div class="nm">${esc(e.name)}</div><div class="sm">${[c && c.cfu ? c.cfu + ' CFU' : '', e.note].filter(Boolean).map(esc).join(' · ') || '&nbsp;'}</div></div>${past ? '' : `<span class="pill${dl.hot ? '' : ' n'}">${dl.t}</span>`}</button>`;
}
function courseSheet(id) {
  const c = id ? courseById(id) : null;
  openSheet({
    title: c ? 'Edit course' : 'New course',
    fields: [
      { name: 'name', label: 'Course', value: c?.name, placeholder: 'e.g. Econometrics', required: true },
      { name: 'cfu', label: 'CFU', type: 'number', value: c?.cfu ?? '', placeholder: 'e.g. 9' },
      { name: 'stopped', label: 'Where I stopped', type: 'textarea', value: c?.stopped, placeholder: 'e.g. Chapter 6, heteroskedasticity' },
      { name: 'passed', label: 'Exam passed?', type: 'select', value: c?.passed ? '1' : '0', options: [['0', 'Not yet'], ['1', 'Yes, passed (adds its CFU to your total)']] }
    ],
    onDelete: c ? () => { S.uni.courses = S.uni.courses.filter(x => x.id !== id); S.uni.exams.forEach(e => { if (e.courseId === id) e.courseId = null; }); save(); closeSheet(); render(); } : null,
    onSave: v => {
      const o = c || { id: uid() };
      Object.assign(o, { name: v.name, cfu: num(v.cfu) || 0, stopped: v.stopped, passed: v.passed === '1' });
      if (!c) { S.uni.courses.push(o); }
      save(); render();
    }
  });
}
function examSheet(id) {
  const e = id ? S.uni.exams.find(x => x.id === id) : null;
  openSheet({
    title: e ? 'Edit exam' : 'New exam',
    fields: [
      { name: 'courseId', label: 'Course', type: 'select', value: e?.courseId || '', options: [['', 'Other (type a name below)']].concat(S.uni.courses.map(c => [c.id, c.name])) },
      { name: 'name', label: 'Name (if not a course)', value: e && !e.courseId ? e.name : '', placeholder: 'e.g. Statistics' },
      { name: 'date', label: 'Date', type: 'date', value: e?.date || '', required: true },
      { name: 'note', label: 'Note', value: e?.note, placeholder: 'e.g. Written, room, time' }
    ],
    onDelete: e ? () => { S.uni.exams = S.uni.exams.filter(x => x.id !== id); save(); closeSheet(); render(); } : null,
    onSave: v => {
      const c = v.courseId ? courseById(v.courseId) : null, name = c ? c.name : v.name;
      if (!name) { toast('Pick a course or type a name'); return false; }
      const o = e || { id: uid() };
      Object.assign(o, { courseId: v.courseId || null, name, date: v.date, note: v.note });
      if (!e) S.uni.exams.push(o);
      save(); render();
    }
  });
}

// ---------- Money ----------
const addMonth = s => { const d = parseD(s), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + 1); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return ymd(d); };
let moneyAll = false;
function billStatus() {
  const b = S.money.bills, un = b.filter(x => !x.paid).sort((a, c) => a.due.localeCompare(c.due));
  if (!b.length) return { v: '—', s: 'No bills added', cls: '' };
  const od = un.filter(x => x.due < today());
  if (od.length) return { v: 'Overdue', s: `${od.length} to catch up`, cls: 'warn' };
  if (un.length) return { v: `${un.length} to pay`, s: `Next: ${dueLabel(un[0].due).t}`, cls: '' };
  return { v: 'Paid', s: 'On track', cls: 'ok' };
}
function vMoney() {
  const m = S.money, c = moneyCalc(), month = new Date().toLocaleDateString('en-GB', { month: 'long' });
  let hero;
  if (m.budget == null) hero = emptyCard('money', 'Set expected income', 'Add the lowest amount you are likely to receive this month, then your fixed essentials. Rent and the other essentials are reserved in full from day one, paid or not. Personal money only, in euros, entered by hand.', 'Set expected income', 'editBudget');
  else {
    const denom = Math.max(c.income - c.planned, 0);
    const used = Math.max(0, denom - c.left);
    const pct = denom > 0 ? Math.min(100, Math.max(0, Math.round(used / denom * 100))) : (c.left < 0 ? 100 : 0);
    const neg = c.left < 0;
    const dayLine = `About ${fmt(c.perDay, true)} a day for ${c.daysLeft} day${c.daysLeft === 1 ? '' : 's'}`;
    hero = `<div class="card${neg ? ' over' : ''}"><div class="ch" style="margin:0"><div class="muted" style="font-weight:600">Left to spend this month</div><button class="see" data-act="editBudget">Edit</button></div>
      <div style="display:flex;align-items:baseline;gap:6px;margin-top:4px"><div class="big">${fmt(c.left)}</div><div class="muted" style="font-size:16px">of ${fmt(Math.max(c.income - c.planned, 0))}</div></div>
      ${neg ? `<div class="over-line">Over by ${fmt(Math.abs(c.left))}</div>` : ''}
      <div class="bar"><i style="width:${pct}%"></i></div>
      <div class="muted${neg ? ' neg-amt' : ''}" style="margin-top:10px">${dayLine}</div></div>`;
  }
  const bs = billStatus(), g = m.goal, saved = goalSaved();
  const grid = `<div class="grid"><button class="card" data-act="toBills"><div class="k">Rent &amp; bills</div><div class="v">${esc(bs.v)}</div><div class="muted ${bs.cls}" style="margin-top:2px">${esc(bs.s)}</div></button>
    <button class="card" data-act="${g ? 'setAside' : 'editGoal'}"><div class="k">Savings</div><div class="v">${g ? fmt(saved) : '—'}</div><div class="muted" style="margin-top:2px">${g ? `goal ${fmt(g.target)}` : 'Set a goal'}</div>${g ? `<div class="bar" style="margin-top:8px"><i style="width:${g.target ? Math.min(100, Math.round(saved / g.target * 100)) : 0}%"></i></div>` : ''}</button></div>`;
  const ess = m.budget == null ? '' : `<div class="card"><div class="ch"><div class="ct">Essentials first</div><button class="see" data-act="editBudget">Edit</button></div>
    ${c.ess.map(e => `<button class="kv" data-act="editBudget"><span>${e.label}</span><span><span class="v">${e.planned ? fmt(e.planned) : '—'}</span>${e.over ? `<span class="s neg-amt">${fmt(e.over)} over</span>` : e.planned && e.spent >= e.planned ? '<span class="s ok">Paid</span>' : e.spent ? `<span class="s">${fmt(e.spent)} spent</span>` : ''}</span></button>`).join('')}
    <div class="kv"><span class="muted">Reserved for essentials</span><span class="v">${fmt(c.planned)}</span></div></div>`;
  const bills = S.money.bills.slice().sort((a, b) => (a.paid - b.paid) || a.due.localeCompare(b.due));
  const billsCard = `<div class="card" id="bills"><div class="ch"><div class="ct">Bills &amp; deadlines</div><button class="see" data-act="addBill">Add</button></div>
    ${bills.length ? bills.map(b => { const dl = dueLabel(b.due); return `<div class="task${b.paid ? ' done' : ''}"><button class="ck" data-act="billTick" data-id="${b.id}" role="checkbox" aria-checked="${!!b.paid}" aria-label="Paid">${svg('check', 12, '')}</button><button class="l" style="flex:1;justify-content:space-between;gap:8px" data-act="editBill" data-id="${b.id}"><div><div class="tx">${esc(b.name)}</div><div class="sm" style="font-size:12px;color:#8A8478">${b.amount != null ? fmt(b.amount) : 'No amount'}${b.repeat === 'monthly' ? ' · monthly' : ''}</div></div>${b.paid ? '<span class="pill ok">Paid</span>' : `<span class="pill${dl.hot ? '' : ' n'}">${dl.t}</span>`}</button></div>`; }).join('') : '<div class="muted">No bills yet. Add rent, phone or a university deadline to see what is due and tick it off when paid.</div>'}</div>`;
  const recent = m.expenses.slice().sort((a, b) => b.date.localeCompare(a.date) || b.ts - a.ts);
  const recentCard = `<div class="card"><div class="ch"><div class="ct">Recent</div>${recent.length > 4 ? `<button class="see" data-act="moneyAll">${moneyAll ? 'Less' : 'All'}</button>` : ''}</div>
    ${recent.length ? recent.slice(0, moneyAll ? 40 : 4).map(e => `<button class="row2" data-act="editExpense" data-id="${e.id}"><div class="l"><div class="ico">${esc(catLabel(e.cat)[0])}</div><div><div>${esc(e.note || catLabel(e.cat))}</div><div class="sm">${e.note ? esc(catLabel(e.cat)) + ' · ' : ''}${shortDate(e.date)}</div></div></div><div class="amt neg">−${fmt(e.amount)}</div></button>`).join('')
    : '<div class="muted">Nothing logged yet. Tap + to add your first expense: amount, category, done.</div>'}</div>`;
  return `${hdr('Today · ' + month + ' · EUR', 'Money')}${hero}${grid}${ess}${billsCard}${recentCard}`;
}
function expenseSheet(id) {
  const e = id ? S.money.expenses.find(x => x.id === id) : null;
  const f = [
    { name: 'amount', label: 'Amount (€)', type: 'money', big: true, value: e?.amount ?? '', placeholder: '0', required: true },
    { name: 'cat', label: 'Category', type: 'chips', value: e?.cat || S.money.lastCat, options: ESS.concat(OTHER).map(c => [c.id, c.label]) },
    { name: 'note', label: 'Note (optional)', value: e?.note, placeholder: 'e.g. Groceries' }
  ];
  if (e) f.push({ name: 'date', label: 'Date', type: 'date', value: e.date });
  openSheet({
    title: e ? 'Edit expense' : 'New expense', fields: f, saveLabel: e ? 'Save' : 'Add expense',
    onDelete: e ? () => { S.money.expenses = S.money.expenses.filter(x => x.id !== id); save(); closeSheet(); render(); } : null,
    onSave: v => {
      const a = num(v.amount); if (!a || a <= 0) { toast('Enter an amount'); return false; }
      const o = e || { id: uid(), ts: Date.now(), date: today() };
      Object.assign(o, { amount: Math.round(a * 100) / 100, cat: v.cat || 'other', note: v.note });
      if (v.date) o.date = v.date;
      if (!e) S.money.expenses.push(o);
      S.money.lastCat = o.cat; save(); render(); toast(`${e ? 'Saved' : 'Added'} ${fmt(o.amount)} · ${catLabel(o.cat)}`);
    }
  });
}
function budgetSheet() {
  const m = S.money, ph = { rent: '450', food: '200', transport: '35', phone: '10', university: '100' };
  openSheet({
    title: 'Expected monthly income', sub: 'Use the lowest amount you are likely to receive this month, then your fixed essentials. All essentials are reserved in full from day one, paid or not. Spend within an essential reserve is not counted twice; anything over the reserved amount comes off left to spend. Personal money only. The grey numbers are examples, not your data.',
    fields: [{ name: 'budget', label: 'Expected monthly income (€)', type: 'money', value: m.budget ?? '', placeholder: 'e.g. 900', required: true, hint: 'Use the lowest likely amount, not a best case.' }]
      .concat(ESS.map(c => ({ name: c.id, label: c.label + ' (€)', type: 'money', value: m.essentials[c.id] ?? '', placeholder: 'e.g. ' + ph[c.id] }))),
    onSave: v => {
      const b = num(v.budget); if (b == null || b < 0) { toast('Enter your expected monthly income'); return false; }
      m.budget = b; ESS.forEach(c => { m.essentials[c.id] = num(v[c.id]); }); save(); render();
    }
  });
}
function goalSheet() {
  const g = S.money.goal;
  openSheet({
    title: g ? 'Savings goal' : 'New savings goal',
    fields: [{ name: 'name', label: 'Goal', value: g?.name, placeholder: 'e.g. Emergency fund', required: true }, { name: 'target', label: 'Target (€)', type: 'money', value: g?.target ?? '', placeholder: 'e.g. 500', required: true }],
    onDelete: g ? () => { S.money.goal = null; save(); closeSheet(); render(); } : null,
    onSave: v => { const t = num(v.target); if (!t || t <= 0) { toast('Enter a target'); return false; } S.money.goal = { name: v.name, target: t, entries: g ? g.entries : [] }; save(); render(); }
  });
}
function setAsideSheet() {
  const g = S.money.goal;
  openSheet({
    title: g.name, sub: `${fmt(goalSaved())} of ${fmt(g.target)} saved. Money set aside this month also comes out of “left to spend”.`, saveLabel: 'Set aside',
    html: '<button class="btn ghost" type="button" data-act="editGoal" style="margin:0 0 14px">Edit goal</button>',
    fields: [{ name: 'amount', label: 'Amount to set aside (€)', type: 'money', big: true, placeholder: '0', required: true }],
    onSave: v => { const a = num(v.amount); if (!a) { toast('Enter an amount'); return false; } g.entries.push({ id: uid(), date: today(), amount: a }); save(); render(); toast(`${fmt(a)} set aside`); }
  });
}
function billSheet(id) {
  const b = id ? S.money.bills.find(x => x.id === id) : null;
  openSheet({
    title: b ? 'Edit bill' : 'New bill or deadline',
    fields: [
      { name: 'name', label: 'What', value: b?.name, placeholder: 'e.g. Rent', required: true },
      { name: 'amount', label: 'Amount (€, optional)', type: 'money', value: b?.amount ?? '', placeholder: 'e.g. 450' },
      { name: 'due', label: 'Due date', type: 'date', value: b?.due || today(), required: true },
      { name: 'repeat', label: 'Repeats', type: 'select', value: b?.repeat || 'none', options: [['none', 'Once'], ['monthly', 'Every month']] }
    ],
    onDelete: b ? () => { S.money.bills = S.money.bills.filter(x => x.id !== id); save(); closeSheet(); render(); } : null,
    onSave: v => { const o = b || { id: uid(), paid: false }; Object.assign(o, { name: v.name, amount: num(v.amount), due: v.due, repeat: v.repeat }); if (!b) S.money.bills.push(o); save(); render(); }
  });
}

// ---------- Growth ----------
const monthMin = s => sum((s.log || []).filter(x => x.date.startsWith(today().slice(0, 7))).map(x => x.min));
function focusRow() {
  return `<button class="card lr" style="width:100%;margin-bottom:12px" data-act="openFocus"><span class="ic" style="background:#26241F">${svg('lock', 20, 'fill="none" stroke="#B5562F" stroke-width="2" stroke-linecap="round"')}</span><span><span style="font-weight:700;display:block">Focus</span><span class="muted">Private · opens with its own PIN</span></span><span class="sp muted">›</span></button>`;
}
function vHabits() {
  const G = S.growth, read = G.books.filter(b => b.status === 'read').length, cur = G.books.find(b => b.status === 'reading');
  const wk = weekStart(today()), days = Array.from({ length: 7 }, (_, i) => addDays(wk, i));
  const pagePct = cur && cur.pages ? Math.min(100, Math.round((cur.page || 0) / cur.pages * 100)) : 0;
  const list = activeHabits();
  const archived = (S.habits || []).filter(h => h.archived);
  const idn = S.identity || ID0();
  const heat = (() => {
    const cells = [];
    for (let i = 27; i >= 0; i--) {
      const d = addDays(today(), -i), n = dayCount(d), cls = n >= 5 ? 'c' : n >= 3 ? 'b' : n >= 1 ? 'a' : '';
      cells.push(`<i class="${cls}"></i>`);
    }
    return cells.join('');
  })();
  const totDays = 28, onTrack = Array.from({ length: 28 }, (_, i) => dayCount(addDays(today(), -(27 - i))) >= 3).filter(Boolean).length;
  const heatPct = Math.round(onTrack / totDays * 100);
  const traitBlock = idn.traits.length ? `<div class="card"><div class="ch"><div class="ct">Votes this week</div><span class="muted">Habits that served a trait</span></div>
    ${idn.traits.map(t => `<div class="row2"><span>${esc(t.name)}</span><span class="v" style="font-size:18px;margin:0">${traitVotes(t.id, wk, addDays(wk, 6))}</span></div>`).join('')}</div>`
    : `<div class="card"><div class="ct">Votes this week</div><div class="muted" style="margin-top:6px">Votes appear once you add traits to who you are becoming, then link a habit to a trait.</div></div>`;
  const rows = list.map((h, i) => {
    const curS = streak(d => !!(S.days[d] || {})[h.id]), best = Math.max(bestStreak(h.id), curS), tot = goodDays(h.id);
    const tr = idn.traits.find(t => t.id === h.traitId);
    return `<div class="hrow"><button class="hrow-main" data-act="editHabit" data-id="${h.id}"><div class="hcirc">${HICON[h.id] || esc((h.label || '?')[0])}</div>
      <div style="min-width:0;text-align:left"><div class="hn">${esc(h.label)}</div><div class="hs">${curS}-day streak · best ${best} · ${tot} good days${tr ? ' · ' + esc(tr.name) : ''}</div></div></button>
      <div class="dots7">${days.map(d => `<i class="${(S.days[d] || {})[h.id] ? 'on' : ''}"></i>`).join('')}</div>
      <div class="reorder">${i > 0 ? `<button data-act="habitUp" data-id="${h.id}" aria-label="Move up">▲</button>` : '<span></span>'}${i < list.length - 1 ? `<button data-act="habitDown" data-id="${h.id}" aria-label="Move down">▼</button>` : '<span></span>'}</div></div>`;
  }).join('');
  return `${hdr('Daily practice', 'Habits')}
  <div class="card"><div class="ch"><div class="ct">Last 4 weeks</div><div class="see" style="pointer-events:none">${heatPct}%</div></div><div class="heat">${heat}</div></div>
  <div class="card"><div class="ch"><div class="ct">Daily</div><button class="see" data-act="addHabit">Add</button></div>
    ${list.length ? rows : '<div class="muted">No active habits yet.</div>'}
    ${archived.length ? `<div class="hline"></div><div class="muted" style="margin:8px 0">Archived</div>${archived.map(h => `<button class="row2" data-act="editHabit" data-id="${h.id}"><span>${esc(h.label)}</span><span class="muted">Archived · ${goodDays(h.id)} good days kept</span></button>`).join('')}` : ''}</div>
  ${traitBlock}
  <div class="card"><div class="ch"><div class="ct">Reading</div><button class="see" data-act="addBook">${read} / ${G.bookGoal} books</button></div>
    ${cur ? `<button style="display:block;width:100%" data-act="editBook" data-id="${cur.id}"><div style="font-weight:600">${esc(cur.title)}</div>${cur.pages ? `<div class="muted">p. ${cur.page || 0} of ${cur.pages}</div>` : '<div class="muted">Tap to add page progress</div>'}</button>${cur.pages ? `<div class="bar" style="margin-top:8px"><i style="width:${pagePct}%"></i></div>` : ''}`
      : '<div class="muted">Nothing in progress. Add the book you are reading now.</div>'}
    <div class="bar" style="margin-top:12px"><i style="width:${Math.min(100, Math.round(read / G.bookGoal * 100))}%"></i></div>
    <div class="muted" style="margin-top:8px">Goal ${G.bookGoal} books · stretch ${G.stretch}${read >= G.bookGoal ? ' · goal reached' : ''}</div>
    ${G.books.filter(b => b !== cur).length ? `<div class="hline" style="margin-top:10px"></div>${G.books.filter(b => b !== cur).slice().reverse().slice(0, 6).map(b => `<button class="row2" data-act="editBook" data-id="${b.id}"><span class="l"><span class="ico" style="margin-right:10px">${b.status === 'read' ? '✓' : b.status === 'reading' ? '…' : '+'}</span><span>${esc(b.title)}</span></span><span class="muted">${b.status === 'read' ? 'Read' : b.status === 'reading' ? 'Reading' : 'Next'}</span></button>`).join('')}` : ''}</div>
  <div class="card"><div class="ch"><div class="ct">Skills</div><button class="see" data-act="addSkill">Add</button></div>
    ${G.skills.length ? G.skills.map(sk => `<button class="row2" data-act="editSkill" data-id="${sk.id}"><div class="l"><div class="ico">${esc((sk.name || '?')[0].toUpperCase())}</div><div>${esc(sk.name)}</div></div><span class="muted">${hm(monthMin(sk))} this month</span></button>`).join('')
      : '<div class="muted">Add a skill you are building, like photography or data. Log time when you practise and it adds up per month.</div>'}</div>
  ${focusRow()}`;
}

function habitSheet(id) {
  const h = id ? habitById(id) : null;
  const traits = (S.identity.traits || []).map(t => [t.id, t.name]);
  openSheet({
    title: h ? 'Edit habit' : 'New habit',
    fields: [
      { name: 'label', label: 'Name', value: h ? h.label : '', placeholder: 'e.g. Prayer', required: true },
      { name: 'traitId', label: 'Identity trait it serves', type: 'select', value: (h && h.traitId) || '', options: [['', 'None yet']].concat(traits) }
    ].concat(h ? [{ name: 'archived', label: 'Status', type: 'select', value: h.archived ? '1' : '0', options: [['0', 'Active'], ['1', 'Archived (good days and best streak are kept)']] }] : []),
    onDelete: h ? () => { S.habits = S.habits.filter(x => x.id !== id); save(); closeSheet(); render(); } : null,
    deleteLabel: 'Remove habit',
    onSave: v => {
      if (h) { h.label = v.label; h.archived = v.archived === '1'; h.traitId = v.traitId || null; }
      else S.habits.push({ id: 'h-' + uid(), label: v.label, archived: false, traitId: v.traitId || null });
      save(); render();
    }
  });
}

function bookSheet(id) {
  const b = id ? S.growth.books.find(x => x.id === id) : null;
  openSheet({
    title: b ? 'Edit book' : 'New book',
    fields: [
      { name: 'title', label: 'Title', value: b?.title, placeholder: 'e.g. Atomic Habits', required: true },
      { name: 'status', label: 'Status', type: 'select', value: b?.status || 'reading', options: [['reading', 'Reading now'], ['read', 'Finished'], ['next', 'Up next']] },
      { name: 'pages', label: 'Total pages', type: 'number', value: b?.pages ?? '', placeholder: 'e.g. 320' },
      { name: 'page', label: 'Current page', type: 'number', value: b?.page ?? '', placeholder: 'e.g. 142' }
    ],
    onDelete: b ? () => { S.growth.books = S.growth.books.filter(x => x.id !== id); save(); closeSheet(); render(); } : null,
    onSave: v => {
      const o = b || { id: uid() };
      Object.assign(o, { title: v.title, status: v.status, pages: num(v.pages), page: num(v.page) });
      if (o.status === 'read') { o.finished = o.finished || today(); if (o.pages) o.page = o.pages; }
      if (!b) S.growth.books.push(o); save(); render();
    }
  });
}
function skillSheet(id) {
  const s = id ? S.growth.skills.find(x => x.id === id) : null;
  openSheet({
    title: s ? s.name : 'New skill', sub: s ? `${hm(monthMin(s))} logged this month` : '',
    fields: [{ name: 'name', label: 'Skill', value: s?.name, placeholder: 'e.g. Photography', required: true }]
      .concat(s ? [{ name: 'min', label: 'Log time today (minutes)', type: 'number', placeholder: 'e.g. 45' }] : []),
    onDelete: s ? () => { S.growth.skills = S.growth.skills.filter(x => x.id !== id); save(); closeSheet(); render(); } : null,
    onSave: v => {
      const o = s || { id: uid(), log: [] }; o.name = v.name;
      const m = num(v.min); if (m && m > 0) { o.log.push({ date: today(), min: Math.round(m) }); toast(`${hm(m)} logged`); }
      if (!s) S.growth.skills.push(o); save(); render();
    }
  });
}

// ---------- Review ----------
let revT, curWeek = () => isoWeek(today());
function reviewSet(q, val) {
  const k = curWeek().key;
  S.reviews[k] = S.reviews[k] || {};
  S.reviews[k][q] = val;
  save();
}
function vCompany() {
  const e = S.eg, t = e.testing || EG0().testing;
  const hasTest = !!(t && t.name);
  const stageI = (hasTest && t.stage) ? STAGES.findIndex(x => x.id === t.stage) : -1;
  const actions = e.weekActions || [];
  const doneN = actions.filter(a => a.done).length;
  const openDec = (e.decisions || []).filter(d => (d.status || 'open') !== 'decided');
  const ev = (e.evidence || []).slice().sort((a, b) => b.date.localeCompare(a.date) || (b.ts || 0) - (a.ts || 0));
  const counts = Object.fromEntries(EV_TYPES.map(ty => [ty.id, ev.filter(x => x.type === ty.id).length]));
  const companyTitle = esc((S.settings.companyName || '').trim() || 'Your company');
  const testCard = hasTest ? `<div class="card resume"><div class="muted" style="font-weight:600">Current test${t.launch ? ' · ' + esc(t.launch) : ''}</div>
    <div style="font-size:20px;font-weight:700;margin-top:6px">${esc(t.name)}</div>
    ${t.detail ? `<div class="muted" style="margin-top:4px">${esc(t.detail)}</div>` : ''}
    <div class="stage">${STAGES.map((st, i) => `<button type="button" class="${i === stageI ? 'n' : (stageI >= 0 && i < stageI ? 'd' : '')}" data-act="setStage" data-v="${st.id}"><i></i>${esc(st.label)}</button>`).join('')}</div>
    <button class="btn" data-act="editTesting">Edit</button></div>`
    : emptyCard('company', 'Add a current test', 'Name the idea you are testing, then move it through the stages. A new test starts at Idea.', 'Add a test', 'editTesting');
  return `${hdr('Company', companyTitle)}
  ${testCard}
  <div class="card"><div class="ch"><div class="ct">This week’s next action</div><button class="see" data-act="addAction">${actions.length ? doneN + ' / ' + actions.length : 'Add'}</button></div>
    ${actions.length ? actions.map(a => `<div class="task${a.done ? ' done' : ''}"><button class="ck" data-act="tickAction" data-id="${a.id}" role="checkbox" aria-checked="${!!a.done}">${svg('check', 12, '')}</button><button class="l" style="flex:1;justify-content:space-between;gap:8px" data-act="editAction" data-id="${a.id}"><div><div class="tx">${esc(a.text)}</div><div class="sm">${esc(a.owner || '')}${a.due ? ' · ' + shortDate(a.due) : ''}</div></div></button></div>`).join('') : '<div class="muted">Set the one next step, who owns it, and when it is due.</div>'}</div>
  <div class="card"><div class="ch"><div class="ct">Decisions waiting</div><button class="see" data-act="addDecision">Add</button></div>
    ${openDec.length ? openDec.map(d => `<button class="row2" data-act="editDecision" data-id="${d.id}"><div style="text-align:left"><div>${esc(d.question || d.text || '')}</div><div class="sm">Raised ${d.raised ? shortDate(d.raised) : '—'} · ${esc(d.who || 'both')}</div></div><span class="who">${esc(d.who || 'Both')}</span></button>`).join('') : '<div class="muted">Nothing open. Add a question that needs a decision.</div>'}
    ${(e.decisions || []).some(d => d.status === 'decided') ? `<div class="hline"></div><div class="muted" style="margin:8px 0">Decided</div>${e.decisions.filter(d => d.status === 'decided').slice().reverse().slice(0, 6).map(d => `<div class="row2"><div style="text-align:left"><div>${esc(d.question || d.text || '')}</div><div class="sm">${esc(d.decision || '')}${d.decidedOn ? ' · ' + shortDate(d.decidedOn) : ''}</div></div></div>`).join('')}` : ''}</div>
  <div class="card"><div class="ch"><div class="ct">Evidence collected</div><button class="see" data-act="addEvidence">Add</button></div>
    <div class="grid ev-counts" style="grid-template-columns:1fr 1fr;margin-bottom:10px">${EV_TYPES.map(ty => `<div class="stat"><b>${counts[ty.id] || 0}</b><span>${esc(ty.label)}</span></div>`).join('')}</div>
    ${ev.length ? ev.slice(0, 12).map(x => `<button class="row2" data-act="editEvidence" data-id="${x.id}" style="align-items:flex-start"><div style="text-align:left;min-width:0"><div>${esc(x.finding || x.summary || '')}</div><div class="sm">${esc(evLabel(x.type))} · ${esc(x.source || x.who || '')} · ${shortDate(x.date)}${x.amount != null ? ' · ' + x.currency + ' ' + x.amount : ''}</div></div></button>`).join('') : '<div class="muted">Log a buyer conversation, a supplier quote, a live demo or a price check. Company only — personal money stays in Money.</div>'}</div>
  <div class="card"><div class="ch"><div class="ct">Idea list</div><button class="see" data-act="addIdea">Add</button></div>
    ${(e.ideas || []).length ? e.ideas.map(i => {
      const q = ideaQuote(i.id);
      return `<button class="row2" style="align-items:flex-start" data-act="editIdea" data-id="${i.id}"><div style="text-align:left;min-width:0"><div>${esc(i.name)} ${i.unconfirmed ? '<span class="unconf">Unconfirmed</span>' : ''}</div><div class="sm">${esc(i.description || '')}</div><div class="sm" style="margin-top:4px">${q ? ('Quote ' + q.currency + ' ' + q.amount) : 'No quote yet'}</div></div></button>`;
    }).join('') : '<div class="muted">Park an idea here. Checks are yes, no or unknown. Cost appears only from a supplier quote.</div>'}</div>`;
}

function vReview() {
  const wk = curWeek(), start = weekStart(today()), end = addDays(start, 6);
  const rec = S.reviews[wk.key] || {};
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i)), track = days.filter(d => dayCount(d) >= 3).length;
  const range = `${parseD(start).getDate()}–${shortDate(end)}`;
  const past = Object.keys(S.reviews).filter(k => k !== wk.key && (S.reviews[k].well || S.reviews[k].block || S.reviews[k].next || S.reviews[k].score)).sort().reverse().slice(0, 8);
  const ta = (q, label, ph) => `<div class="q">${label}</div><textarea class="ans" rows="1" data-q="${q}" placeholder="${ph}" maxlength="500">${esc(rec[q] || '')}</textarea>`;
  const seg = `<div class="seg">${[['week', 'Week'], ['month', 'Month'], ['lessons', 'Lessons']].map(([id, l]) => `<button class="${reviewTab === id ? 'on' : ''}" data-act="reviewTab" data-v="${id}">${l}</button>`).join('')}</div>`;
  if (reviewTab === 'month') {
    const mk = today().slice(0, 7);
    const monthDays = Object.keys(S.days).filter(d => d.startsWith(mk)).sort();
    const moods = monthDays.map(d => ((S.days[d] || {})._ref || {}).energy).filter(Boolean);
    const lessons = allLessons().filter(x => x.date.startsWith(mk));
    const names = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const monthName = names[parseInt(mk.slice(5), 10) - 1] + ' ' + mk.slice(0, 4);
    const habitRows = activeHabits().map(h => {
      const inM = monthDays.filter(d => (S.days[d] || {})[h.id]).length;
      const dim = new Date(parseInt(mk.slice(0,4),10), parseInt(mk.slice(5),10), 0).getDate();
      const pct = Math.round(inM / dim * 100);
      return `<div class="row2"><span>${esc(h.label)}</span><span class="muted">${pct}% · ${inM} good days</span></div><div class="bar" style="margin:0 0 8px"><i style="width:${pct}%"></i></div>`;
    }).join('');
    const moodRow = (() => {
      const dim = new Date(parseInt(mk.slice(0,4),10), parseInt(mk.slice(5),10), 0).getDate();
      return `<div class="mood">${Array.from({ length: dim }, (_, i) => {
        const d = mk + '-' + String(i + 1).padStart(2, '0');
        const e = ((S.days[d] || {})._ref || {}).energy;
        return `<i title="${d}" style="height:${e ? (8 + e * 8) : 4}px" class="${e ? 'on' : ''}"></i>`;
      }).join('')}</div>`;
    })();
    return `${hdr(monthName, 'Monthly review')}${seg}
      <div class="card"><div class="ct">Habit consistency</div>${habitRows || '<div class="muted">Tick habits this month to see a trend.</div>'}</div>
      <div class="card"><div class="ct">Mood trend</div>${moods.length ? moodRow + `<div class="muted" style="margin-top:6px">Average ${ (moods.reduce((a,b)=>a+b,0)/moods.length).toFixed(1) } / 5 across ${moods.length} day${moods.length === 1 ? '' : 's'}</div>` : '<div class="muted">Log an evening mood to see this.</div>'}</div>
      <div class="card"><div class="ct">Lessons from this month</div>${lessons.length ? lessons.map(L => `<div class="row2" style="align-items:flex-start"><div style="text-align:left"><div class="sm">${shortDate(L.date)}</div><div>${esc(L.lesson || L.slip)}</div>${L.trigger ? `<div class="sm">Trigger: ${esc(L.trigger)}</div>` : ''}</div></div>`).join('') : '<div class="muted">Lessons from your evening reflections will land here.</div>'}</div>
      <div class="card"><div class="ch"><div class="ct">Yearly goals</div><span class="muted">Titles you can edit</span></div>
        ${S.goals.map(g => `<button class="row2" data-act="editGoalYear" data-id="${g.id}"><div style="text-align:left"><div>${esc(g.title)}</div>${g.note ? `<div class="sm">${esc(g.note)}</div>` : ''}</div><span class="muted">›</span></button>`).join('')}</div>
      <div class="card"><div class="ch"><div class="ct">Quarterly areas</div><span class="muted">This year</span></div>
        ${S.areas.map(a => `<button class="row2" data-act="editArea" data-id="${a.id}"><div style="text-align:left"><div>${esc(a.title)}</div>${a.note ? `<div class="sm">${esc(a.note)}</div>` : '<div class="sm">Tap to add a note</div>'}</div><span class="muted">›</span></button>`).join('')}</div>`;
  }
  if (reviewTab === 'lessons') {
    const q = (lessonQ || '').toLowerCase();
    const items = allLessons().filter(L => !q || [L.slip, L.lesson, L.trigger, L.win, L.date].join(' ').toLowerCase().includes(q));
    return `${hdr('Patterns over time', 'Lessons log')}${seg}
      <div class="card"><input class="search" id="lessonSearch" placeholder="Search lessons" value="${esc(lessonQ)}">
        ${items.length ? items.map(L => `<div class="row2" style="align-items:flex-start"><div style="text-align:left"><div class="sm">${shortDate(L.date)}${L.trigger ? ' · ' + esc(L.trigger) : ''}</div>${L.slip ? `<div>${esc(L.slip)}</div>` : ''}${L.lesson ? `<div>${esc(L.lesson)}</div>` : ''}</div></div>`).join('') : '<div class="muted">Evening reflections collect slips as lessons, never as failures. Search once a few have landed.</div>'}</div>`;
  }
  return `${hdr(`Week ${wk.w} · ${range}`, 'Weekly review')}${seg}
  <div class="grid"><div class="card"><div class="k">Study</div><div class="v">${hm(studyMinutes(start, end))}</div></div><div class="card"><div class="k">Days on track</div><div class="v">${track} / 7</div></div></div>
  <div class="card"><div class="muted" style="margin-bottom:12px">${new Date().getDay() === 0 ? 'Sunday check-in: two minutes.' : 'Two minutes: three lines and a score. Best on Sunday.'}</div>
    ${ta('well', 'What went well?', 'Write a line…')}${ta('block', 'What got in the way?', 'Write a line…')}${ta('next', 'One thing to do first next week', 'Write a line…')}
    <div class="q">How was the week?</div><div class="score">${[1, 2, 3, 4, 5].map(n => `<button data-act="score" data-v="${n}" class="${rec.score === n ? 'on' : ''}">${n}</button>`).join('')}</div>
    <div class="savedtag" id="saved"></div></div>
  ${past.length ? `<div class="card"><div class="ct" style="margin-bottom:6px">Past weeks</div>${past.map(k => { const r = S.reviews[k]; return `<details class="past"><summary><span>${k.replace('-W', ' · week ')}</span><span class="muted">${r.score ? r.score + ' / 5' : ''}</span></summary>${[['well', 'Went well'], ['block', 'In the way'], ['next', 'Next week']].filter(([q]) => r[q]).map(([q, l]) => `<p><b>${l}</b>${esc(r[q])}</p>`).join('')}</details>`; }).join('')}</div>` : ''}`;
}

function vFocus() {
  const t = focusTotals();
  const d = t.current;
  const streakCard = F.start
    ? `<div class="card streak"><div class="muted" style="font-weight:600">Current streak</div><div style="display:flex;align-items:baseline;gap:8px;margin-top:4px"><div class="big" style="font-size:44px">${d}</div><div class="muted" style="font-size:16px">day${d === 1 ? '' : 's'}</div></div>
       <div class="muted" style="margin-top:6px">Best ${t.best} · ${t.total} good days in total. A slip does not wipe the record.</div>
       <button class="btn ghost" style="background:#2C2A27;color:#F7F5F1" data-act="restartStreak">Restart from today</button><button class="btn plain" data-act="editStart">Change start date</button></div>`
    : `<div class="card streak empty"><div class="et">Start when you are ready</div><div class="muted" style="margin-top:4px">Your streak counts full days from the date you pick. A slip never wipes your best or your total good days. Nothing is judged here.</div><button class="btn" data-act="startStreak">Start from today</button></div>`;
  const notes = F.notes.slice().sort((a, b) => b.ts - a.ts);
  const urges = (F.urges || []).slice().sort((a, b) => (b.ts || 0) - (a.ts || 0));
  const trigCount = {};
  const bucketCount = { morning: 0, afternoon: 0, evening: 0, late: 0 };
  const bucket = hour => hour >= 21 || hour < 5 ? 'late' : hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
  urges.forEach(u => {
    const k = u.trigger || 'other';
    trigCount[k] = (trigCount[k] || 0) + 1;
    const hour = u.hour != null ? u.hour : (u.ts ? new Date(u.ts).getHours() : 12);
    bucketCount[bucket(hour)]++;
  });
  const topTrig = Object.entries(trigCount).sort((a, b) => b[1] - a[1]);
  const lab = { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening', late: 'Late night' };
  const heldN = urges.filter(u => u.held).length;
  return `${hdr('Private', 'Focus', `<button class="av" style="background:#1C1B19" data-act="lockNow" aria-label="Lock Focus">${svg('lock', 18, 'fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"')}</button>`)}${streakCard}
  <div class="card"><div class="ch"><div class="ct">Urge log</div><button class="see" data-act="addUrge">Add</button></div>
    ${urges.length ? `<div class="muted" style="margin-bottom:8px">${heldN} of ${urges.length} held</div>` + urges.slice(0, 8).map(u => `<button class="row2" style="align-items:flex-start" data-act="editUrge" data-id="${u.id}"><div style="text-align:left"><div>${esc((URGE_TRIGGERS.find(t => t.id === u.trigger) || { label: 'Other' }).label)}${u.held ? ' · held' : ' · did not hold this time'}</div><div class="sm">${esc(u.instead || '')} · ${u.date ? shortDate(u.date) : ''}</div></div></button>`).join('') : '<div class="muted">When an urge shows up, log the time, what triggered it, what you did instead, and whether it held. Shame-free, and only you can see it.</div>'}</div>
  <div class="card" id="focus-patterns"><div class="ct">Patterns</div>
    ${urges.length ? `<div class="muted" style="margin:8px 0 4px">Most common triggers</div>${topTrig.map(([k, n]) => `<div class="row2"><span>${esc((URGE_TRIGGERS.find(t => t.id === k) || { label: k }).label)}</span><span class="v" style="font-size:16px;margin:0">${n}</span></div>`).join('')}
      <div class="muted" style="margin:10px 0 4px">Times of day</div>${['morning','afternoon','evening','late'].map(k => `<div class="row2"><span>${lab[k]}</span><span class="muted">${bucketCount[k]}</span></div>`).join('')}` : '<div class="muted" style="margin-top:6px">Patterns appear after a few logs: common triggers and times of day.</div>'}</div>
  <div class="card"><div class="ch"><div class="ct">Private notes</div><button class="see" data-act="addNote">Add</button></div>
    ${notes.length ? notes.map(n => `<button class="row2" style="align-items:flex-start" data-act="editNote" data-id="${n.id}"><span style="font-size:14px;line-height:1.4;white-space:pre-wrap;text-align:left">${esc(n.text)}</span><span class="muted" style="white-space:nowrap">${shortDate(n.date)}</span></button>`).join('') : '<div class="muted">Short notes to yourself. They never leave this device.</div>'}</div>
  <div class="card"><div class="ct" style="margin-bottom:4px">Lock</div>
    <button class="kv" data-act="changePin"><span>Change PIN</span><span class="muted">›</span></button>
    ${(fpCache || (focusEnv && focusEnv.prf)) ? `<button class="kv" data-act="fpToggle"><span>Fingerprint unlock</span><span class="v" style="font-size:14px">${focusEnv && focusEnv.prf ? 'On' : 'Off'}</span></button>` : ''}
    <button class="kv" data-act="lockNow"><span>Lock now</span><span class="muted">›</span></button></div>`;
}

// ---------- 25-minute session timer ----------
const DUR = 25 * 60000, CIRC = 2 * Math.PI * 104;
let tickI = null, audioCtx = null, wake = null;
const timerSpent = t => t.elapsed + (t.start ? Date.now() - t.start : 0);
async function requestWake() { try { if (navigator.wakeLock && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) {} }
function releaseWake() { try { wake && wake.release(); } catch (e) {} wake = null; }
function beep() {
  try { if (!audioCtx) return; [0, 0.3, 0.6].forEach(t => { const o = audioCtx.createOscillator(), g = audioCtx.createGain(); o.frequency.value = 880; g.gain.value = 0.12; o.connect(g); g.connect(audioCtx.destination); o.start(audioCtx.currentTime + t); o.stop(audioCtx.currentTime + t + 0.18); }); } catch (e) {}
}
function startSession() {
  if (!S.uni.courses.length) { toast('Add a course first'); uniTab = 'courses'; go('uni'); courseSheet(); return; }
  if (S.uni.timer) { showTimer(); return; }
  const c = resumeCourse();
  S.uni.timer = { courseId: c.id, dur: DUR, elapsed: 0, start: Date.now() }; S.uni.lastCourse = c.id; save();
  try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); audioCtx.resume && audioCtx.resume(); } catch (e) {}
  showTimer(); requestWake();
}
function showTimer() {
  const t = S.uni.timer; if (!t) return;
  if (!$('#timerLayer')) {
    const el = document.createElement('div'); el.id = 'timerLayer'; el.className = 'full timer';
    const c = courseById(t.courseId);
    el.innerHTML = `<div class="muted" style="font-weight:600">Focus session</div><div style="font-size:19px;font-weight:700;margin:4px 0 22px;max-width:300px">${esc(c ? c.name : 'Study')}</div>
      <div style="position:relative;width:240px;height:240px"><svg width="240" height="240" viewBox="0 0 240 240" style="position:absolute;inset:0"><circle cx="120" cy="120" r="104" fill="none" stroke="#26241F" stroke-width="10"/><circle id="tring" cx="120" cy="120" r="104" fill="none" stroke="#B5562F" stroke-width="10" stroke-linecap="round" stroke-dasharray="${CIRC}" stroke-dashoffset="0" transform="rotate(-90 120 120)"/></svg>
      <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center"><div class="tn" id="tn">25:00</div><div class="muted" id="tstate"></div></div></div>
      ${c && c.stopped ? `<div class="muted" style="margin-top:20px;max-width:300px">Where you stopped: ${esc(c.stopped)}</div>` : ''}
      <div class="btns"><button class="btn ghost" id="tpause" data-act="timerPause" style="background:#26241F;color:#F7F5F1">Pause</button><button class="btn" data-act="timerFinish">Finish</button></div>
      <button class="btn plain" data-act="timerCancel" style="width:auto;color:#A8A296">Cancel session</button>`;
    layer().appendChild(el);
  }
  clearInterval(tickI); tickI = setInterval(paintTimer, 250); paintTimer();
}
function paintTimer() {
  const t = S.uni.timer; if (!t) { clearInterval(tickI); return; }
  const left = Math.max(0, t.dur - timerSpent(t));
  if (left <= 0) { finishSession(false); return; }
  const s = Math.ceil(left / 1000), txt = `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
  const tn = $('#tn'); if (tn) tn.textContent = txt;
  const r = $('#tring'); if (r) r.setAttribute('stroke-dashoffset', (CIRC * (timerSpent(t) / t.dur)).toFixed(1));
  const st = $('#tstate'); if (st) st.textContent = t.start ? 'Stay with it' : 'Paused';
  const pb = $('#tpause'); if (pb) pb.textContent = t.start ? 'Pause' : 'Resume';
  document.title = `${txt} · Personal OS`;
}
function finishSession(early) {
  const t = S.uni.timer; if (!t) return;
  const mins = early ? Math.floor(timerSpent(t) / 60000) : Math.round(t.dur / 60000);
  clearInterval(tickI); const el = $('#timerLayer'); if (el) el.remove(); releaseWake(); document.title = 'Personal OS';
  S.uni.timer = null;
  if (mins < 1) { save(); toast('Session cancelled (under a minute)'); return; }
  const c = courseById(t.courseId), d = today();
  S.uni.sessions.push({ id: uid(), date: d, min: mins, courseId: t.courseId });
  if (c) { c.lastMin = mins; c.lastDate = d; }
  S.days[d] = S.days[d] || {}; S.days[d].study = true; save();
  if (!early) { haptic([200, 100, 200, 100, 300]); beep(); }
  render();
  openSheet({
    title: early ? `${hm(mins)} logged` : 'Session complete', sub: `${c ? c.name + ' · ' : ''}${hm(mins)}. Study is ticked for today. Where did you stop?`, saveLabel: 'Save note', noFocus: false,
    fields: [{ name: 'stopped', type: 'textarea', value: c ? c.stopped : '', placeholder: 'e.g. Chapter 6, up to the exercises' }],
    onSave: v => { if (c) { c.stopped = v.stopped; save(); render(); } }
  });
}

// ---------- Settings, export / import ----------
let deferredInstall = null;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
function settingsSheet() {
  openSheet({
    title: 'Settings', saveLabel: 'Save',
    fields: [
      { name: 'name', label: 'Your name', value: S.settings.name, max: 30, placeholder: 'Your name' },
      { name: 'companyName', label: 'Company name', value: S.settings.companyName, max: 60, placeholder: 'Your company' },
      { name: 'addPerson', label: 'Add a person', value: '', max: 40, placeholder: 'Name', hint: ownerList().slice(1).length ? ('People: ' + ownerList().join(', ')) : 'Me is always on the list. Add anyone else you work with.' }
    ],
    html: `<div class="card" style="box-shadow:none;background:#fff;margin-bottom:12px">
      <div class="ct" style="margin-bottom:6px">Install</div>
      ${standalone() ? '<div class="muted ok">Installed. Opening full screen.</div>' : deferredInstall ? '<button class="btn" style="margin-top:0" type="button" data-act="install">Install app</button>' : '<div class="muted">In Chrome, open the ⋮ menu and choose “Install app” or “Add to Home screen”.</div>'}</div>
      <div class="card" style="box-shadow:none;background:#fff;margin-bottom:12px"><div class="ct" style="margin-bottom:4px">Your data</div>
      <div class="muted">Everything lives on this device only. Export a backup now and then.</div>
      <label class="chk"><input type="checkbox" id="exFocus"> Include Focus data in export</label>
      <button class="btn ghost" type="button" data-act="export" style="margin-top:4px">Export JSON</button>
      <button class="btn ghost" type="button" data-act="importPick" style="margin-top:8px">Import JSON</button>
      <input type="file" id="importFile" accept="application/json,.json" hidden></div>`,
    onSave: v => {
      S.settings.name = v.name || '';
      S.settings.companyName = v.companyName || '';
      if (v.addPerson) addOwner(v.addPerson);
      save(); render();
    },
    onDelete: () => confirmSheet('Erase everything?', 'This deletes all data on this device, including Focus. Export first if you want a copy.', 'Erase all data', () => { localStorage.removeItem(KEY); localStorage.removeItem(FKEY); S = DEF(); F = FDEF(); focusEnv = null; focusKey = null; focusLegacy = false; legacySnap = null; lockFocusMem(); render(); toast('All data erased'); }),
    deleteLabel: 'Erase all data', noFocus: true
  });
}
async function exportJSON() {
  try { await saveFChain; if (focusKey) await persistFocus(); } catch (e) {}
  const inc = $('#exFocus') && $('#exFocus').checked;
  const payload = { app: 'personal-os', version: 1, exported: new Date().toISOString(), data: S };
  if (inc) {
    if (focusEnv && focusEnv.v === 2 && focusEnv.data) payload.focus = { v: 2, salt: focusEnv.salt, iter: focusEnv.iter, iv: focusEnv.iv, data: focusEnv.data, prf: focusEnv.prf || undefined };
    else { toast('Unlock Focus once so it can be exported encrypted'); }
  }
  const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = `personal-os-${today()}.json`; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000); toast('Backup exported');
}
function importFile(file) {
  const r = new FileReader();
  r.onload = () => {
    let o; try { o = JSON.parse(r.result); } catch (e) { toast('That file is not valid JSON'); return; }
    if (!o || o.app !== 'personal-os' || !o.data) { toast('Not a Personal OS backup'); return; }
    confirmSheet('Replace your data?', `This replaces everything on this device with the backup${o.focus ? ' (including Focus)' : ''}. Exported ${String(o.exported || '').slice(0, 10)}.`, 'Replace with backup', () => {
      S = merge(DEF(), o.data); ensureShape();
      focusKey = null; unlocked = false; F = FDEF();
      if (o.focus && o.focus.v === 2 && o.focus.data) {
        focusEnv = o.focus; focusLegacy = false; legacySnap = null;
        localStorage.setItem(FKEY, JSON.stringify(focusEnv));
      } else if (o.focus) {
        focusEnv = null; focusLegacy = true; legacySnap = merge(FDEF(), o.focus);
        localStorage.setItem(FKEY, JSON.stringify(legacySnap));
      } else {
        focusEnv = null; focusLegacy = false; legacySnap = null; localStorage.removeItem(FKEY);
      }
      save(); route = 'today'; render(true); toast('Backup imported');
    });
  };
  r.readAsText(file);
}

// ---------- actions ----------
const A = {
  nav: el => go(el.dataset.v),
  toBills: () => { const b = $('#bills'); b && b.scrollIntoView({ behavior: 'smooth' }); },
  uniTab: el => { uniTab = el.dataset.v; render(); },
  tick: el => { const d = today(), id = el.dataset.v; S.days[d] = S.days[d] || {}; S.days[d][id] = !S.days[d][id]; save(); render(); },
  fab: () => { if (route === 'money') expenseSheet(); else quickAdd(); },
  settings: settingsSheet,
  close: () => closeSheet(),
  sheetDelete: () => { const fn = sheetDelete; confirmSheet('Delete this?', 'This cannot be undone.', 'Delete', fn); },
  editCfu: () => openSheet({
    title: 'Degree progress', sub: 'Your starting point is the CFU you had before using this app. Courses you mark as passed add to it.',
    fields: [
      { name: 'degree', label: 'Degree name', value: S.settings.degreeName, placeholder: 'e.g. Bachelor’s degree' },
      { name: 'base', label: 'CFU completed before this app', type: 'number', value: S.settings.cfuBase ?? '', placeholder: '0' },
      { name: 'total', label: 'CFU needed for the degree', type: 'number', value: S.settings.cfuTotal ?? '', placeholder: 'e.g. 180' }
    ],
    onSave: v => {
      S.settings.degreeName = v.degree || '';
      S.settings.cfuBase = num(v.base) || 0;
      S.settings.cfuTotal = num(v.total) || '';
      save(); render();
    }
  }),
  addCourse: () => courseSheet(), editCourse: el => courseSheet(el.dataset.id),
  addExam: () => examSheet(), editExam: el => examSheet(el.dataset.id),
  pickCourse: () => openSheet({
    title: 'Which course?', fields: [{ name: 'c', type: 'select', value: resumeCourse()?.id, options: S.uni.courses.map(c => [c.id, c.name]) }], noFocus: true,
    onSave: v => { S.uni.lastCourse = v.c; save(); render(); }
  }),
  startSession, timerPause: () => { const t = S.uni.timer; if (!t) return; if (t.start) { t.elapsed += Date.now() - t.start; t.start = null; releaseWake(); } else { t.start = Date.now(); requestWake(); } save(); paintTimer(); },
  timerFinish: () => finishSession(true),
  timerCancel: () => { const t = S.uni.timer; if (!t) return; S.uni.timer = null; save(); clearInterval(tickI); const el = $('#timerLayer'); el && el.remove(); releaseWake(); document.title = 'Personal OS'; toast('Session cancelled'); },
  editBudget: budgetSheet, editGoal: goalSheet, setAside: setAsideSheet,
  addBill: () => billSheet(), editBill: el => billSheet(el.dataset.id),
  billTick: el => {
    const b = S.money.bills.find(x => x.id === el.dataset.id); if (!b) return; b.paid = !b.paid;
    if (b.paid && b.repeat === 'monthly') { const n = { id: uid(), name: b.name, amount: b.amount, due: addMonth(b.due), repeat: 'monthly', paid: false }; S.money.bills.push(n); b.nextId = n.id; }
    else if (!b.paid && b.nextId) { S.money.bills = S.money.bills.filter(x => !(x.id === b.nextId && !x.paid)); b.nextId = null; }
    save(); render();
  },
  editExpense: el => expenseSheet(el.dataset.id), moneyAll: () => { moneyAll = !moneyAll; render(); },
  addBook: () => { closeSheet(true); bookSheet(); }, editBook: el => bookSheet(el.dataset.id), addSkill: () => { closeSheet(true); skillSheet(); }, editSkill: el => skillSheet(el.dataset.id),
  score: el => { reviewSet('score', Number(el.dataset.v)); render(); },
  openFocus: () => { focusReturn = route === 'habits' ? 'habits' : 'today'; unlocked = false; go('focus'); },
  lockClose: () => go(focusReturn || 'today'),
  lockNow: () => { unlocked = false; go('focus'); },
  addHabit: () => { closeSheet(true); habitSheet(); },
  editHabit: el => habitSheet(el.dataset.id),
  habitUp: el => moveHabit(el.dataset.id, -1),
  habitDown: el => moveHabit(el.dataset.id, 1),
  editTesting: () => { closeSheet(true); const t = S.eg.testing || EG0().testing; openSheet({ title: t.name ? 'Current test' : 'New test', fields: [{ name: 'name', label: 'Name', value: t.name, placeholder: 'What you are testing', required: true }, { name: 'launch', label: 'Target launch', value: t.launch || '', placeholder: 'e.g. 2027' }, { name: 'stage', label: 'Stage', type: 'select', value: t.stage || 'idea', options: STAGES.map(st => [st.id, st.label]) }, { name: 'detail', label: 'Note', value: t.detail, placeholder: 'A short note' }], onSave: v => { S.eg.testing = { name: v.name, launch: v.launch, stage: v.stage || 'idea', detail: v.detail }; save(); render(); } }); },
  addAction: () => { closeSheet(true); actionSheet(); },
  editAction: el => { closeSheet(true); actionSheet(el && el.dataset ? el.dataset.id : null); },
  tickAction: el => { const a = (S.eg.weekActions || []).find(x => x.id === el.dataset.id); if (!a) return; a.done = !a.done; save(); render(); },
  setStage: el => { S.eg.testing = S.eg.testing || EG0().testing; S.eg.testing.stage = el.dataset.v; save(); render(); },
  editIdentity: () => identitySheet(),
  mood: el => { const r = recOf(today()); r._ref = r._ref || {}; r._ref.energy = Number(el.dataset.v); save(); render(); },
  reviewTab: el => { reviewTab = el.dataset.v; render(); },
  editGoalYear: el => yearGoalSheet(el.dataset.id),
  editArea: el => areaSheet(el.dataset.id),
  addUrge: () => { closeSheet(true); urgeSheet(); },
  editUrge: el => urgeSheet(el.dataset.id),
  addDecision: () => { closeSheet(true); decisionSheet(); },
  editDecision: el => decisionSheet(el.dataset.id),
  addEvidence: () => { closeSheet(true); evidenceSheet(); },
  editEvidence: el => evidenceSheet(el.dataset.id),
  addIdea: () => { closeSheet(true); ideaSheet(); },
  editIdea: el => ideaSheet(el.dataset.id),
  addExpense: () => { closeSheet(true); expenseSheet(); },
  key: el => { if (lockWaitMs() || L.buf.length >= PIN_MAX) return; L.buf += el.dataset.v; paintLock(); haptic(6); },
  keyBack: () => { L.buf = L.buf.slice(0, -1); paintLock(); },
  keyGo: () => { if (L.buf.length >= 4) checkPin(false); },
  fpUnlock: async () => { try { if (await fpAssert()) afterUnlock(); } catch (e) { toast('Fingerprint not recognised. Use your PIN.'); } },
  forgotPin: () => confirmSheet('Reset Focus?', 'This erases your PIN and all Focus notes, because they cannot be recovered without it. Nothing else is touched.', 'Erase Focus and reset', () => { focusKey = null; focusEnv = null; focusLegacy = false; legacySnap = null; F = FDEF(); localStorage.removeItem(FKEY); L.mode = 'setup1'; L.buf = ''; paintLock(); }),
  changePin: () => { showLock(); L.mode = 'setup1'; L.buf = ''; L.changing = true; paintLock(); },
  fpToggle: async () => {
    if (focusEnv && focusEnv.prf) { delete focusEnv.prf; await persistFocus(); render(); toast('Fingerprint turned off'); return; }
    try { await fpRegister(); render(); toast('Fingerprint turned on'); } catch (e) {
      if (String(e && e.message) === 'no-prf') toast('This device cannot protect the key with a fingerprint. Use your PIN.');
      else toast('Could not turn on fingerprint');
    }
  },
  startStreak: () => { refreshF(); F.start = F.start || today(); saveF(); render(); },
  restartStreak: () => confirmSheet('Restart from today?', 'Your current count goes back to 0. Your best streak and total good days are kept. A slip never wipes the record.', 'Restart', () => { refreshF();
    if (F.start) {
      const y = addDays(today(), -1);
      if (y >= F.start) commitFocusDays(y);
      F.best = Math.max(F.best || 0, diffDays(F.start, today()));
    }
    F.start = today(); saveF(); render();
  }),
  editStart: () => openSheet({ title: 'Start date', fields: [{ name: 'd', type: 'date', value: F.start }], onSave: v => { if (v.d && v.d <= today()) { F.start = v.d; saveF(); render(); } else { toast('Pick today or an earlier date'); return false; } } }),
  addNote: () => noteSheet(), editNote: el => noteSheet(el.dataset.id),
  install: async () => { if (!deferredInstall) return; deferredInstall.prompt(); await deferredInstall.userChoice.catch(() => {}); deferredInstall = null; closeSheet(); },
  export: exportJSON, importPick: () => $('#importFile').click()
};

function moveHabit(id, dir) {
  const arr = S.habits, i = arr.findIndex(h => h.id === id);
  if (i < 0) return;
  const j = i + dir;
  if (j < 0 || j >= arr.length) return;
  [arr[i], arr[j]] = [arr[j], arr[i]];
  save(); render();
}
function quickAdd() {
  openSheet({
    title: 'Add', noSave: true, noFocus: true,
    html: `<button class="row2" data-act="addExpense"><span>Expense</span><span class="muted">Personal money</span></button>
      <button class="row2" data-act="addEvidence"><span>Evidence</span><span class="muted">Company</span></button>
      <button class="row2" data-act="editAction"><span>This week’s next action</span><span class="muted">Company</span></button>
      <button class="row2" data-act="addDecision"><span>Decision waiting</span><span class="muted">Company</span></button>
      <button class="row2" data-act="addHabit"><span>Habit</span></button>
      <button class="row2" data-act="addBook"><span>Book</span></button>`
  });
}

function saveDayField(field, val) {
  const r = recOf(today());
  if (field === 'intention') r._int = val;
  else { r._ref = r._ref || {}; r._ref[field] = val; }
  save();
  const el = document.getElementById('daysaved'); if (el) { el.textContent = 'Saved'; clearTimeout(window._dsT); window._dsT = setTimeout(() => { const x = document.getElementById('daysaved'); if (x) x.textContent = ''; }, 1400); }
}
function identitySheet() {
  const idn = S.identity || ID0();
  const traitFields = [0,1,2,3,4].map(i => ({ name: 't'+i, label: i === 0 ? 'Traits (3 to 5)' : '', value: (idn.traits[i] || {}).name || '', placeholder: 'Trait ' + (i+1) }));
  openSheet({
    title: 'Who I am becoming', sub: 'A short identity statement for who you are becoming, plus 3 to 5 traits. Habits can be linked to a trait.',
    fields: [{ name: 'statement', label: 'Statement', type: 'textarea', value: idn.statement, placeholder: 'I am a man who…' }].concat(traitFields),
    onSave: v => {
      const traits = [0,1,2,3,4].map(i => (v['t'+i] || '').trim()).filter(Boolean).map((name, i) => ({ id: (idn.traits[i] && idn.traits[i].id) || ('tr-' + uid()), name }));
      S.identity = { statement: v.statement || '', traits };
      // drop habit links to removed traits
      const ids = new Set(traits.map(t => t.id));
      S.habits.forEach(h => { if (h.traitId && !ids.has(h.traitId)) h.traitId = null; });
      save(); render();
    }
  });
}
function actionSheet(id) {
  const a = id ? (S.eg.weekActions || []).find(x => x.id === id) : null;
  openSheet({
    title: a ? 'Edit action' : 'This week’s next action',
    fields: [
      { name: 'text', label: 'Action', type: 'textarea', value: a && a.text, placeholder: 'The next step', required: true },
      { name: 'owner', label: 'Owner', type: 'select', value: (a && a.owner) || ME, options: ownerOptions(a && a.owner) },
      { name: 'due', label: 'Due date', type: 'date', value: (a && a.due) || '' }
    ],
    onOpen: w => bindAddPerson(w, 'owner'),
    onDelete: a ? () => { S.eg.weekActions = S.eg.weekActions.filter(x => x.id !== id); save(); closeSheet(); render(); } : null,
    onSave: v => {
      const owner = resolvePerson(v, 'owner');
      if (!owner) { toast('Pick an owner, or add a person'); return false; }
      const o = a || { id: uid(), done: false };
      Object.assign(o, { text: v.text, owner, due: v.due });
      if (!a) { S.eg.weekActions = S.eg.weekActions || []; S.eg.weekActions.push(o); }
      save(); render();
    }
  });
}
function yearGoalSheet(id) {
  const g = (S.goals || []).find(x => x.id === id); if (!g) return;
  openSheet({ title: 'Yearly goal', fields: [{ name: 'title', label: 'Title', value: g.title, required: true }, { name: 'note', label: 'Note', type: 'textarea', value: g.note, placeholder: 'Progress, a target, a date…' }], onSave: v => { g.title = v.title; g.note = v.note; save(); render(); } });
}
function areaSheet(id) {
  const a = (S.areas || []).find(x => x.id === id); if (!a) return;
  openSheet({ title: a.title, fields: [{ name: 'title', label: 'Area', value: a.title, required: true }, { name: 'note', label: 'Note for this season', type: 'textarea', value: a.note, placeholder: 'What matters this quarter' }], onSave: v => { a.title = v.title; a.note = v.note; save(); render(); } });
}
function urgeSheet(id) {
  const u = id ? (F.urges || []).find(x => x.id === id) : null;
  const now = new Date();
  openSheet({
    title: u ? 'Edit log' : 'Urge log',
    fields: [
      { name: 'trigger', label: 'What triggered it', type: 'select', value: (u && u.trigger) || 'other', options: URGE_TRIGGERS.map(t => [t.id, t.label]) },
      { name: 'instead', label: 'What I did instead', type: 'textarea', value: u && u.instead, placeholder: 'A walk, a prayer, a call…' },
      { name: 'held', label: 'Did it hold?', type: 'select', value: u ? (u.held ? '1' : '0') : '1', options: [['1', 'It held'], ['0', 'It did not hold this time']] },
      { name: 'date', label: 'Date', type: 'date', value: (u && u.date) || today() }
    ],
    onDelete: u ? () => { F.urges = F.urges.filter(x => x.id !== id); saveF(); closeSheet(); render(); } : null,
    onSave: v => {
      const o = u || { id: uid(), ts: Date.now(), hour: now.getHours() };
      Object.assign(o, { trigger: v.trigger, instead: v.instead, held: v.held === '1', date: v.date, hour: o.hour != null ? o.hour : now.getHours() });
      if (!u) { F.urges = F.urges || []; F.urges.push(o); }
      saveF(); render();
    }
  });
}
function decisionSheet(id) {
  const d = id ? S.eg.decisions.find(x => x.id === id) : null;
  openSheet({
    title: d ? 'Edit decision' : 'Decision waiting',
    fields: [
      { name: 'question', label: 'Question', type: 'textarea', value: d && (d.question || d.text), placeholder: 'What needs a call?', required: true },
      { name: 'who', label: 'Who decides', type: 'select', value: (d && d.who) || ME, options: ownerOptions(d && d.who, true) },
      { name: 'raised', label: 'Date raised', type: 'date', value: (d && d.raised) || today() },
      { name: 'status', label: 'Status', type: 'select', value: (d && d.status) || 'open', options: [['open', 'Open'], ['decided', 'Decided']] },
      { name: 'decision', label: 'The decision (when decided)', type: 'textarea', value: d && d.decision, placeholder: 'What was decided' },
      { name: 'decidedOn', label: 'Date decided', type: 'date', value: (d && d.decidedOn) || '' }
    ],
    onOpen: w => bindAddPerson(w, 'who'),
    onDelete: d ? () => { S.eg.decisions = S.eg.decisions.filter(x => x.id !== id); save(); closeSheet(); render(); } : null,
    onSave: v => {
      const who = resolvePerson(v, 'who');
      if (!who) { toast('Pick who decides, or add a person'); return false; }
      const o = d || { id: uid(), ts: Date.now() };
      Object.assign(o, { question: v.question, text: v.question, who, raised: v.raised, status: v.status, decision: v.decision, decidedOn: v.status === 'decided' ? (v.decidedOn || today()) : v.decidedOn });
      if (!d) S.eg.decisions.push(o);
      save(); render();
    }
  });
}
function evidenceSheet(id) {
  const e = id ? S.eg.evidence.find(x => x.id === id) : null;
  const ideaOpts = [['', 'No idea attached']].concat((S.eg.ideas || []).map(i => [i.id, i.name]));
  openSheet({
    title: e ? 'Edit evidence' : 'New evidence',
    fields: [
      { name: 'type', label: 'Type', type: 'select', value: (e && e.type) || 'buyer', options: EV_TYPES.map(t => [t.id, t.label]) },
      { name: 'source', label: 'Source', value: e && (e.source || e.who), placeholder: 'Who or where' },
      { name: 'finding', label: 'One-line finding', type: 'textarea', value: e && (e.finding || e.summary), placeholder: 'What did you learn?', required: true },
      { name: 'date', label: 'Date', type: 'date', value: (e && e.date) || today(), required: true },
      { name: 'amount', label: 'Amount (optional)', type: 'money', value: e && e.amount != null ? e.amount : '', placeholder: 'e.g. 200' },
      { name: 'currency', label: 'Currency', type: 'select', value: (e && e.currency) || 'EUR', options: CURRENCIES.map(c => [c, c]) },
      { name: 'ideaId', label: 'Attach to idea (for supplier quotes)', type: 'select', value: (e && e.ideaId) || '', options: ideaOpts }
    ],
    onDelete: e ? () => { S.eg.evidence = S.eg.evidence.filter(x => x.id !== id); save(); closeSheet(); render(); } : null,
    onSave: v => {
      const o = e || { id: uid(), ts: Date.now() };
      Object.assign(o, { type: v.type, source: v.source, who: v.source, finding: v.finding, summary: v.finding, date: v.date, amount: num(v.amount), currency: v.currency, ideaId: v.ideaId || null });
      if (!e) S.eg.evidence.push(o);
      save(); render();
    }
  });
}
function ideaSheet(id) {
  const i = id ? S.eg.ideas.find(x => x.id === id) : null;
  const checkFields = CHECKS.map(c => ({ name: c.id, label: c.label, type: 'select', value: (i && i.checks && i.checks[c.id]) || 'unknown', options: [['unknown', 'Unknown'], ['yes', 'Yes'], ['no', 'No']] }));
  openSheet({
    title: i ? 'Edit idea' : 'New idea',
    fields: [
      { name: 'name', label: 'Name', value: i && i.name, placeholder: 'A short name', required: true },
      { name: 'description', label: 'One-line description', value: i && i.description, placeholder: 'What it is' },
      { name: 'unconfirmed', label: 'Status', type: 'select', value: i && i.unconfirmed === false ? '0' : '1', options: [['1', 'Unconfirmed'], ['0', 'Confirmed']] }
    ].concat(checkFields),
    onDelete: i ? () => { S.eg.ideas = S.eg.ideas.filter(x => x.id !== id); save(); closeSheet(); render(); } : null,
    onSave: v => {
      const o = i || { id: uid() };
      o.name = v.name; o.description = v.description; o.unconfirmed = v.unconfirmed === '1';
      o.checks = Object.fromEntries(CHECKS.map(c => [c.id, v[c.id] || 'unknown']));
      if (!i) S.eg.ideas.push(o);
      save(); render();
    }
  });
}
function noteSheet(id) {
  const n = id ? F.notes.find(x => x.id === id) : null;
  openSheet({
    title: n ? 'Note' : 'New note', fields: [{ name: 'text', type: 'textarea', value: n?.text, placeholder: 'A short note to yourself', max: 400, required: true }],
    onDelete: n ? () => { F.notes = F.notes.filter(x => x.id !== id); saveF(); closeSheet(); render(); } : null,
    onSave: v => { if (n) n.text = v.text; else F.notes.push({ id: uid(), date: today(), ts: Date.now(), text: v.text }); saveF(); render(); }
  });
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const fn = A[el.dataset.act]; if (!fn) return;
  haptic(el.dataset.act === 'key' ? 6 : 10);
  fn(el);
});
document.addEventListener('change', e => { if (e.target.id === 'importFile' && e.target.files[0]) { importFile(e.target.files[0]); e.target.value = ''; } if (e.target.id === 'lessonSearch') { lessonQ = e.target.value; render(false); } });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.matches && t.matches('textarea.ans[data-q]')) { reviewSet(t.dataset.q, t.value); t.style.height = 'auto'; t.style.height = Math.max(44, t.scrollHeight + 2) + 'px'; }
  if (t.matches && t.matches('textarea.dayfield')) { saveDayField(t.dataset.field, t.value); t.style.height = 'auto'; t.style.height = Math.max(44, t.scrollHeight + 2) + 'px'; }
  if (t.id === 'lessonSearch') lessonQ = t.value;
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeSheet();
  if ($('#lockLayer') && !$('.sheetwrap')) {
    if (/^\d$/.test(e.key)) A.key({ dataset: { v: e.key } }); else if (e.key === 'Backspace') A.keyBack(); else if (e.key === 'Enter') A.keyGo();
  }
});
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; });
window.addEventListener('appinstalled', () => { deferredInstall = null; toast('Installed'); });

let lastDay = today();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (route === 'focus' && unlocked) lockFocusMem(); return; }
  if (route === 'focus' && !unlocked) render(false);
  else if (today() !== lastDay && !$('.sheetwrap')) { lastDay = today(); render(false); }
  if (S.uni.timer) { paintTimer(); requestWake(); }
});

// ---------- init ----------
(function init() {
  const h = location.hash.slice(1);
  const aliases = { growth: 'habits', east: 'company', more: 'review' };
  const known = ['today', 'habits', 'uni', 'company', 'review', 'money', 'east', 'more', 'growth'];
  route = known.includes(h) ? (aliases[h] || h) : 'today';
  render(true);
  fpAvail().then(() => { if (route === 'focus') render(false); });
  if (S.uni.timer) showTimer();
  if (h === 'add-expense') { route = 'money'; render(); expenseSheet(); }
  if (h === 'session' && !S.uni.timer) startSession();
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(err => console.error('SW registration failed:', err)));
  }
  const syncKb = () => {
    const vv = window.visualViewport;
    const kb = vv ? Math.max(0, window.innerHeight - vv.height - vv.offsetTop) : 0;
    document.documentElement.style.setProperty('--kb', kb + 'px');
    const app = document.getElementById('app');
    if (app) app.classList.toggle('kb-open', kb > 80);
  };
  syncKb();
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', syncKb);
    window.visualViewport.addEventListener('scroll', syncKb);
  }
  window.addEventListener('focusin', e => {
    if (e.target && e.target.matches && e.target.matches('textarea, input')) {
      setTimeout(() => e.target.scrollIntoView({ block: 'center', behavior: 'smooth' }), 150);
    }
  });
})();
})();
