// הממשק. כל הטקסט שהמשתמש מקליד נכנס ל-DOM רק דרך textContent / value.
import { buildDay } from './lib/schedule.js';
import { load, save, exportJSON, importJSON, reset } from './lib/store.js';
import { hooper, weekSummary, waLink, CHECK_ITEMS, RPE } from './lib/track.js';
import { QUESTIONS, getPath, setPath } from './lib/questions.js';
import { today, weekStart, addDays, dayIndex, DAY_NAMES, DAY_SHORT, durText, toMin } from './lib/time.js';

const LS = window.localStorage;
let S = load(LS);
const ui = { tab: 'today', date: today() };
const $ = s => document.querySelector(s);

function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
}
const persist = () => save(LS, S);
const toast = t => { const el = h('div', { class: 'toast' }, t); document.body.append(el); setTimeout(() => el.remove(), 1800); };
const dm = iso => iso.slice(8, 10) + '.' + iso.slice(5, 7);
const hours = min => (min / 60).toFixed(min % 60 ? 1 : 0).replace('.0', '');

function setTitle() {
  const t = $('#title'); t.textContent = '';
  if (S.profile.name) t.append('השגרה של ', h('b', {}, S.profile.name)); else t.append('השגרה שלי');
}

/* ---------- שדות טופס (שאלון + הגדרות) ---------- */
function fieldEl(obj, f, onChange) {
  const val = getPath(obj, f.path);
  const set = v => { setPath(obj, f.path, v); onChange(); };
  const wrap = h('div', { class: 'field' }, h('label', {}, f.label));
  if (f.kind === 'text') wrap.append(h('input', { type: 'text', value: val || '', placeholder: f.placeholder || '', maxlength: 60, oninput: e => { setPath(obj, f.path, e.target.value.trim()); onChange(true); } }));
  else if (f.kind === 'time') {
    const row = h('div', { class: 'row' }, h('input', { type: 'time', class: 'grow', value: val || '', onchange: e => { const had = !!getPath(obj, f.path); setPath(obj, f.path, e.target.value); onChange(!(f.optional && had !== !!e.target.value)); } }));
    if (f.optional && val) row.append(h('button', { class: 'btn small', onclick: () => set('') }, 'בלי שעה'));
    wrap.append(row);
  } else if (f.kind === 'days') {
    const cur = new Set(val || []);
    wrap.append(h('div', { class: 'chips' }, DAY_SHORT.map((d, i) => h('button', { class: cur.has(i) ? 'on' : '', onclick: () => { cur.has(i) ? cur.delete(i) : cur.add(i); set([...cur].sort()); } }, d))));
  } else if (f.kind === 'choice' || f.kind === 'number') {
    const opts = f.kind === 'choice' ? f.options : f.options.map(n => [n, String(n)]);
    const known = opts.some(([v]) => v === val);
    const chips = h('div', { class: 'chips' }, opts.map(([v, l]) => h('button', { class: v === val ? 'on' : '', onclick: () => set(v) }, l)));
    if (f.kind === 'number') {
      const other = h('input', { type: 'number', inputmode: 'decimal', min: 0, step: 'any', value: known ? '' : (val ?? ''), placeholder: 'אחר', class: 'grow' });
      other.addEventListener('change', e => { const n = parseFloat(e.target.value); if (isFinite(n) && n >= 0) set(n); });
      chips.append(h('span', { class: 'grow' }, other));
    }
    wrap.append(chips);
  }
  return wrap;
}

function questionBody(q, onChange) {
  const box = h('div', {});
  if (!q.list) { for (const f of q.fields) if (!f.when || f.when(S.profile)) box.append(fieldEl(S.profile, f, onChange)); return box; }
  const items = S.profile[q.list];
  items.forEach((it, i) => {
    const card = h('div', { class: 'item' });
    for (const f of q.fields) if (!f.when || f.when(it)) card.append(fieldEl(it, f, onChange));
    card.append(h('button', { class: 'btn small', onclick: () => { items.splice(i, 1); onChange(); } }, 'מחיקה'));
    box.append(card);
  });
  if (!items.length) box.append(h('p', { class: 'mut' }, 'אין עדיין.'));
  box.append(h('button', { class: 'btn', onclick: () => { items.push(JSON.parse(JSON.stringify(q.item))); onChange(); } }, '＋ ' + q.add));
  return box;
}

/* ---------- שאלון פתיחה ---------- */
function openOnboarding(start = 0) {
  let i = start;
  const draw = () => {
    const q = QUESTIONS[i], m = $('#modal'); m.textContent = ''; m.hidden = false;
    const body = h('div', {});
    const refresh = soft => { persist(); setTitle(); if (!soft) { body.textContent = ''; body.append(questionBody(q, refresh)); } };
    body.append(questionBody(q, refresh));
    m.append(h('div', { class: 'sheet' },
      h('div', { class: 'row' }, h('span', { class: 'mut grow' }, `שאלה ${i + 1} מתוך ${QUESTIONS.length}`), h('button', { class: 'btn link', onclick: finish }, 'סגירה')),
      h('div', { class: 'bar' }, h('i', { })),
      i === 0 && !(matchMedia('(display-mode: standalone)').matches || navigator.standalone) ? h('div', { class: 'warn' }, 'כדאי להתקין קודם למסך הבית ורק אחר כך למלא. באייפון: שיתוף ואז הוספה למסך הבית. באנדרואיד: תפריט ואז התקנת אפליקציה. מה שממלאים בדפדפן לא עובר לאפליקציה המותקנת.') : null,
      h('h2', {}, q.title), h('p', { class: 'mut' }, q.hint || ''), body,
      h('div', { class: 'foot' },
        i > 0 ? h('button', { class: 'btn', onclick: () => { i--; draw(); } }, 'חזרה') : null,
        h('button', { class: 'btn gold', onclick: () => { if (i < QUESTIONS.length - 1) { i++; draw(); } else finish(); } }, i < QUESTIONS.length - 1 ? 'הבא' : 'סיום'))));
    const bar = m.querySelector('.bar i'); bar.style.width = ((i + 1) / QUESTIONS.length * 100) + '%';
  };
  const finish = () => { S.onboarded = true; persist(); closeModal(); render(); };
  draw();
}
const closeModal = () => { const m = $('#modal'); m.hidden = true; m.textContent = ''; };

/* ---------- היום ---------- */
function weekNav() {
  const ws = weekStart(ui.date), cur = weekStart(today());
  const diff = Math.round((new Date(ws) - new Date(cur)) / (7 * 864e5));
  const lbl = diff === 0 ? 'השבוע' : diff === 1 ? 'שבוע הבא' : diff === -1 ? 'שבוע שעבר' : (diff > 0 ? `בעוד ${diff} שבועות` : `לפני ${-diff} שבועות`);
  const go = n => { ui.date = addDays(ui.date, n); render(); };
  return [
    h('div', { class: 'weeknav' }, h('button', { class: 'btn', onclick: () => go(-7) }, 'שבוע קודם'), h('div', { class: 'lbl' }, `${dm(ws)} – ${dm(addDays(ws, 6))}`, h('small', {}, lbl)), h('button', { class: 'btn', onclick: () => go(7) }, 'שבוע הבא')),
    h('div', { class: 'row', }, h('span', { class: 'mut' }, 'מעבר לתאריך'), h('input', { type: 'date', class: 'grow btn', value: ui.date, onchange: e => { if (e.target.value) { ui.date = e.target.value; render(); } } })),
    h('div', { class: 'days' }, Array.from({ length: 7 }, (_, k) => { const d = addDays(ws, k); return h('button', { class: (d === ui.date ? 'on ' : '') + (d === today() ? 'today' : ''), onclick: () => { ui.date = d; ui.tab = 'today'; render(); } }, DAY_SHORT[k], h('small', {}, dm(d))); })),
  ];
}

function viewToday() {
  const d = buildDay(S.profile, ui.date, S.overrides), out = [...weekNav()];
  out.push(h('div', { class: 'stats' },
    h('div', { class: 'stat' }, h('div', { class: 'k' }, 'קימה'), h('div', { class: 'v' }, d.wake)),
    h('div', { class: 'stat' }, h('div', { class: 'k' }, 'שינה'), h('div', { class: 'v' }, d.bed), h('div', { class: 's' }, durText(d.sleepMin))),
    h('div', { class: 'stat' }, h('div', { class: 'k' }, d.workMin ? 'עבודה' : 'אימונים'), h('div', { class: 'v' }, durText(d.workMin || d.trainMin)), h('div', { class: 's' }, d.workMin && d.trainMin ? 'ועוד אימון ' + durText(d.trainMin) : ''))));
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (!S.onboarded && !standalone) out.push(h('div', { class: 'warn' }, 'כדאי להתקין קודם למסך הבית ורק אחר כך למלא: באייפון שיתוף ואז הוספה למסך הבית, באנדרואיד תפריט ואז התקנת אפליקציה. מה שממלאים בדפדפן לא עובר לאפליקציה המותקנת.'));
  if (!S.onboarded) out.push(h('div', { class: 'cta' }, h('span', {}, 'כמה שאלות קצרות, והשגרה תתאים בדיוק אליך.'), h('button', { class: 'btn gold', onclick: () => openOnboarding() }, 'למילוי השאלון')));
  if (d.warnings.length) out.push(h('div', { class: 'warn' }, d.warnings.map(w => h('div', {}, w))));
  if (ui.date === today()) {
    const c = S.checkins[ui.date];
    out.push(h('div', { class: 'cta' }, c ? h('span', {}, `צ׳ק-אין בוקר נשמר (${hooper(c)}/28)`) : h('span', {}, 'צ׳ק-אין בוקר, כ־2 דקות'), h('button', { class: 'btn ' + (c ? '' : 'gold'), onclick: openCheckin }, c ? 'עריכה' : 'למילוי')));
  }
  const canRate = ui.date <= today();
  out.push(h('ul', { class: 'tl' }, d.blocks.map(b => {
    const notes = [];
    if (b.place) notes.push(b.place);
    if (b.note) notes.push(b.note);
    if (b.kind === 'free') notes.push(durText(b.e - b.s));
    if (b.kind === 'sleep') notes.push(durText(b.e - b.s) + ', עד ' + b.end);
    const li = h('li', { class: 'k-' + b.kind }, h('div', { class: 't' }, b.start, h('small', {}, b.kind === 'sleep' ? '' : b.end)),
      h('div', {}, h('div', { class: 'ti' }, b.title), notes.length ? h('div', { class: 'nt' }, notes.join(', ')) : null));
    if (b.kind === 'train' && canRate) {
      const e = (S.efforts[ui.date] || {})[b.tid] || (S.efforts[ui.date] || {})[b.title];
      li.lastChild.append(e ? h('div', { class: 'done' }, `מאמץ ${e.rpe}/10, `, h('button', { class: 'btn link', onclick: () => openRpe(b) }, 'עריכה')) : h('button', { class: 'btn link', onclick: () => openRpe(b) }, 'דרג את רמת המאמץ'));
    }
    return li;
  })));
  return out;
}

/* ---------- מעקב: צ'ק-אין ומאמץ ---------- */
function scale(n, cur, pick, cls) { return h('div', { class: 'scale ' + (cls || '') }, Array.from({ length: n }, (_, k) => { const v = cls ? k : k + 1; return h('button', { class: v === cur ? 'on' : '', onclick: () => pick(v) }, String(v)); })); }
function openCheckin() {
  const c = Object.assign({}, S.checkins[ui.date] || {});
  const m = $('#modal');
  const draw = () => {
    m.textContent = ''; m.hidden = false;
    const ok = CHECK_ITEMS.every(i => c[i.key]);
    m.append(h('div', { class: 'sheet' }, h('h2', {}, 'צ׳ק-אין בוקר'), h('p', { class: 'mut' }, '1 עד 7, איך אתה מרגיש עכשיו.'),
      CHECK_ITEMS.map(i => h('div', { class: 'field' }, h('label', {}, i.q), scale(7, c[i.key], v => { c[i.key] = v; draw(); }), h('div', { class: 'ends' }, h('span', {}, '1 ' + i.lo), h('span', {}, '7 ' + i.hi)))),
      h('div', { class: 'field' }, h('label', {}, 'כאב חריג? (לא חובה)'), h('input', { type: 'text', value: c.pain || '', maxlength: 80, placeholder: 'איפה ומה בקצרה', oninput: e => { c.pain = e.target.value.trim(); } })),
      h('div', { class: 'foot' }, h('button', { class: 'btn', onclick: closeModal }, 'ביטול'), h('button', { class: 'btn gold', disabled: !ok, onclick: () => { if (!c.pain) delete c.pain; S.checkins[ui.date] = c; persist(); closeModal(); render(); } }, 'שמירה'))));
  };
  draw();
}
function openRpe(b) {
  const prev = (S.efforts[ui.date] || {})[b.tid] || {}, x = { rpe: prev.rpe, min: prev.min || (b.e - b.s), title: b.title };
  const m = $('#modal');
  const draw = () => {
    m.textContent = ''; m.hidden = false;
    m.append(h('div', { class: 'sheet' }, h('h2', {}, 'דירוג מאמץ'), h('p', { class: 'mut' }, `כמה קשה היה ${b.title}?`),
      scale(11, x.rpe, v => { x.rpe = v; draw(); }, 'r11'), h('div', { class: 'ends' }, h('span', {}, '0 מנוחה'), h('span', {}, '10 מקסימלי')),
      x.rpe != null ? h('p', { class: 'mut' }, RPE[x.rpe]) : null,
      h('div', { class: 'field' }, h('label', {}, 'כמה דקות בפועל'), h('input', { type: 'number', min: 0, value: x.min, onchange: e => { const n = parseInt(e.target.value, 10); if (n >= 0) x.min = n; } })),
      h('div', { class: 'foot' }, h('button', { class: 'btn', onclick: closeModal }, 'ביטול'), h('button', { class: 'btn gold', disabled: x.rpe == null, onclick: () => { (S.efforts[ui.date] ??= {})[b.tid] = x; persist(); closeModal(); render(); } }, 'שמירה'))));
  };
  draw();
}

function viewTrack() {
  const out = [h('h2', {}, 'מעקב'), h('p', { class: 'mut' }, 'ציון בוקר נמוך יותר אומר שהגוף במצב טוב יותר (4 הכי טוב, 28 הכי גבוה).')];
  const dates = Object.keys(S.checkins).sort().reverse().slice(0, 30);
  out.push(h('div', { class: 'card' }, dates.length ? h('ul', { class: 'hist' }, dates.map(d => { const c = S.checkins[d]; return h('li', {}, h('span', {}, DAY_NAMES[dayIndex(d)] + ' ' + dm(d)), h('span', {}, `${hooper(c)}/28` + (c.pain ? ', כאב' : ''))); })) : h('p', { class: 'mut' }, 'עוד אין צ׳ק-אינים. בלשונית היום יש כפתור לצ׳ק-אין בוקר.')));
  const sum = weekSummary(S, today());
  out.push(h('h2', {}, 'סיכום 7 ימים'), h('p', { class: 'mut' }, 'נשלח רק למי שאתה בוחר. השם שלך לא נכלל.'), h('pre', { class: 'sum' }, sum),
    h('div', { class: 'row' },
      h('button', { class: 'btn', onclick: async () => { try { await navigator.clipboard.writeText(sum); toast('הועתק'); } catch { toast('לא הצלחתי להעתיק'); } } }, 'העתקה'),
      h('a', { class: 'btn gold', href: waLink(sum), target: '_blank', rel: 'noopener noreferrer' }, 'שליחה בוואטסאפ')));
  return out;
}

/* ---------- שבוע ---------- */
function viewWeek() {
  const ws = weekStart(ui.date), out = [...weekNav().slice(0, 2), h('p', { class: 'mut' }, 'שינוי כאן חל רק על התאריך הזה, לא על השגרה הקבועה.')];
  for (let k = 0; k < 7; k++) {
    const d = addDays(ws, k), o = S.overrides[d] || {}, day = buildDay(S.profile, d, S.overrides);
    const ov = () => (S.overrides[d] ??= {});
    const clean = () => { const x = S.overrides[d]; if (x && !x.off && !(x.cancel || []).length && !(x.extra || []).length) delete S.overrides[d]; persist(); render(); };
    const trains = S.profile.trainings.map((t, i) => ({ t, i })).filter(({ t }) => (t.days || []).includes(k));
    const work = day.blocks.find(b => b.kind === 'work');
    const card = h('div', { class: 'card' },
      h('div', { class: 'row' }, h('b', { class: 'grow' }, 'יום ' + DAY_NAMES[k]), h('span', { class: 'mut' }, dm(d))),
      h('div', { class: 'kv' },
        h('span', {}, 'קימה'), h('span', {}, day.wake),
        h('span', {}, 'עבודה'), h('span', {}, work ? `${work.start}–${work.end}` : (o.off ? 'יום חופש' : 'אין')),
        h('span', {}, 'אימונים'), h('span', {}, day.blocks.filter(b => b.kind === 'train').map(b => `${b.title} ${b.start}`).join(', ') || 'אין'),
        h('span', {}, 'שינה'), h('span', {}, `${day.bed}, ${durText(day.sleepMin)}`)),
      day.warnings.length ? h('div', { class: 'warn' }, day.warnings.map(w => h('div', {}, w))) : null);
    const acts = h('div', { class: 'row wrap' });
    if (S.profile.work.days.includes(k)) acts.append(h('button', { class: 'btn small', onclick: () => { ov().off = !o.off; clean(); } }, o.off ? 'ביטול יום החופש' : 'יום חופש'));
    for (const { t } of trains) { const off = (o.cancel || []).includes(t.id); acts.append(h('button', { class: 'btn small', onclick: () => { const c = new Set(ov().cancel || []); off ? c.delete(t.id) : c.add(t.id); ov().cancel = [...c]; clean(); } }, (off ? 'החזרת ' : 'ביטול ') + (t.title || 'אימון'))); }
    acts.append(h('button', { class: 'btn small', onclick: () => openExtra(d) }, '＋ אירוע'), h('button', { class: 'btn small', onclick: () => { ui.date = d; ui.tab = 'today'; render(); } }, 'פתח את היום'));
    card.append(acts);
    for (const [j, x] of (o.extra || []).entries()) card.append(h('div', { class: 'row' }, h('span', { class: 'grow mut' }, `${x.title} ${x.start}–${x.end}`), h('button', { class: 'btn link', onclick: () => { o.extra.splice(j, 1); clean(); } }, 'מחיקה')));
    out.push(card);
  }
  return out;
}
function openExtra(d) {
  const x = { title: '', start: '18:00', end: '19:00', place: '' }, m = $('#modal'); m.textContent = ''; m.hidden = false;
  m.append(h('div', { class: 'sheet' }, h('h2', {}, `אירוע ב-${dm(d)}`),
    fieldEl(x, { path: 'title', kind: 'text', label: 'מה', placeholder: 'למשל הסעה, פגישה' }, () => {}),
    fieldEl(x, { path: 'start', kind: 'time', label: 'התחלה' }, () => {}),
    fieldEl(x, { path: 'end', kind: 'time', label: 'סיום' }, () => {}),
    h('div', { class: 'foot' }, h('button', { class: 'btn', onclick: closeModal }, 'ביטול'), h('button', { class: 'btn gold', onclick: () => {
      if (!x.title || !(toMin(x.end) > toMin(x.start))) { toast('צריך שם ושעת סיום אחרי ההתחלה'); return; }
      ((S.overrides[d] ??= {}).extra ??= []).push(x); persist(); closeModal(); render(); } }, 'הוספה'))));
}

/* ---------- הגדרות ---------- */
async function backup() {
  const name = `shigra-${today()}.json`, blob = new Blob([exportJSON(S)], { type: 'application/json' });
  try { const file = new File([blob], name, { type: 'application/json' }); if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'גיבוי השגרה' }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 60000);
}
function viewSettings() {
  const out = [h('h2', {}, 'הגדרות'), h('p', { class: 'mut' }, 'משנים כאן, והשגרה מסתדרת מחדש אוטומטית.'),
    h('div', { class: 'cta' }, h('span', {}, 'שאלון התאמה, שאלה אחרי שאלה'), h('button', { class: 'btn gold', onclick: () => openOnboarding() }, 'מילוי השאלון'))];
  for (const q of QUESTIONS) {
    const card = h('div', { class: 'card' }, h('b', {}, q.title));
    const body = h('div', {});
    const refresh = soft => { persist(); setTitle(); if (!soft) { body.textContent = ''; body.append(questionBody(q, refresh)); } };
    body.append(questionBody(q, refresh)); card.append(body); out.push(card);
  }
  const file = h('input', { type: 'file', hidden: true, onchange: async e => {
    const f = e.target.files[0]; if (!f) return;
    const r = importJSON(await f.text()); e.target.value = '';
    if (!r.ok) { toast(r.error); return; }
    S = r.state; persist(); setTitle(); toast('השחזור הצליח'); render(); } });
  out.push(h('div', { class: 'card' }, h('b', {}, 'גיבוי'),
    h('p', { class: 'mut' }, 'כל הנתונים נשמרים רק בטלפון הזה. הם לא נשלחים לשום מקום. מחיקת נתוני האתר בדפדפן מוחקת אותם, לכן כדאי לשמור גיבוי לקובץ מדי פעם.'),
    h('div', { class: 'row wrap' },
      h('button', { class: 'btn', onclick: backup }, 'שמירת גיבוי לקובץ'),
      h('button', { class: 'btn', onclick: () => file.click() }, 'שחזור מקובץ'), file)));
  out.push(h('div', { class: 'card' }, h('b', {}, 'איפוס'), h('p', { class: 'mut' }, 'מוחק את כל ההגדרות, הצ׳ק-אינים והדירוגים מהטלפון.'),
    h('button', { class: 'btn', onclick: () => { if (confirm('לאפס הכול? אי אפשר לבטל.')) { reset(LS); S = load(LS); setTitle(); render(); openOnboarding(); } } }, 'איפוס הכול')));
  return out;
}

/* ---------- ניווט ---------- */
function render() {
  const v = $('#view'); v.textContent = '';
  const views = { today: viewToday, week: viewWeek, track: viewTrack, settings: viewSettings };
  v.append(...views[ui.tab]());
  for (const b of document.querySelectorAll('#tabs button')) b.classList.toggle('on', b.dataset.tab === ui.tab);
}
document.querySelector('#tabs').addEventListener('click', e => { const t = e.target.closest('button'); if (!t) return; ui.tab = t.dataset.tab; window.scrollTo(0, 0); render(); });
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

persist(); setTitle(); render();
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
let lastToday = today();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && today() !== lastToday) { if (ui.date === lastToday) ui.date = today(); lastToday = today(); render(); } });
if (!S.onboarded) openOnboarding();
if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
