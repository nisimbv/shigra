// מנוע השיבוץ: פרופיל + תאריך + שינויי שבוע → בלוקים מסודרים ואזהרות. בלי DOM ובלי אחסון.
import { toMin, toHM, dayIndex, addDays, dayOfMonth, daysInMonth } from './time.js';

export const DEFAULT_PROFILE = Object.freeze({
  name: '',
  wake: { week: '07:00', weekend: '08:00' },
  bed: { week: '23:00', weekend: '23:30' },
  weekendDays: [5, 6],
  work: { days: [0, 1, 2, 3, 4], start: '09:00', end: '17:00', where: 'office', commuteMin: 20 },
  trainings: [], errands: [], tasks: [],
  meals: [{ title: 'ארוחת בוקר', time: '08:00', durMin: 20 }, { title: 'ארוחת צהריים', time: '13:00', durMin: 30 }, { title: 'ארוחת ערב', time: '19:30', durMin: 30 }],
  sleep: { goalH: 7.5, minH: 6 },
  winddownMin: 20,
});

const clone = o => JSON.parse(JSON.stringify(o));
const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
const okTime = t => Number.isFinite(toMin(t));
const days = a => (Array.isArray(a) ? [...new Set(a.map(Number).filter(n => Number.isInteger(n) && n >= 0 && n <= 6))].sort() : []);
const num = (v, d) => (Number.isFinite(+v) && v !== '' && v !== null ? +v : d);
const str = v => (typeof v === 'string' ? v : v == null ? '' : String(v));
let idSeq = 0;
const newId = () => 't' + Date.now().toString(36) + (idSeq++).toString(36);

export function normalize(p) {
  const d = clone(DEFAULT_PROFILE), src = isObj(p) ? p : {};
  for (const k of Object.keys(d)) {
    const v = src[k];
    if (v === undefined || v === null) continue;
    if (Array.isArray(d[k])) { if (Array.isArray(v)) d[k] = k === 'weekendDays' ? clone(v) : clone(v).filter(isObj); }
    else if (isObj(d[k])) { if (isObj(v)) d[k] = Object.assign(d[k], clone(v)); }
    else d[k] = v;
  }
  const D = DEFAULT_PROFILE;
  for (const g of ['wake', 'bed']) for (const w of ['week', 'weekend']) if (!okTime(d[g][w])) d[g][w] = D[g][w];
  if (!okTime(d.work.start)) d.work.start = D.work.start;
  if (!okTime(d.work.end)) d.work.end = D.work.end;
  d.work.days = days(d.work.days); d.work.commuteMin = num(d.work.commuteMin, 0); d.work.where = d.work.where === 'home' ? 'home' : 'office';
  d.weekendDays = days(d.weekendDays); d.name = str(d.name);
  d.trainings = d.trainings.map(t => ({ ...t, id: str(t.id) || newId(), title: str(t.title), place: str(t.place), days: days(t.days), travelMin: num(t.travelMin, 0) }));
  d.errands = d.errands.map(r => ({ ...r, title: str(r.title), place: str(r.place), days: days(r.days), durMin: num(r.durMin, 30) }));
  d.tasks = d.tasks.map(t => ({ ...t, title: str(t.title), freq: ['daily', 'weekly', 'monthly'].includes(t.freq) ? t.freq : 'daily', day: Math.round(num(t.day, 0)), date: Math.min(31, Math.max(1, Math.round(num(t.date, 1)))), time: okTime(t.time) ? t.time : '', durMin: num(t.durMin, 15) }));
  d.meals = d.meals.map(m => ({ ...m, title: str(m.title) || 'ארוחה', durMin: num(m.durMin, 20) }));
  d.sleep = { goalH: num(d.sleep.goalH, D.sleep.goalH), minH: num(d.sleep.minH, D.sleep.minH) };
  d.winddownMin = num(d.winddownMin, D.winddownMin);
  return d;
}

const STEP = 5, FREE_MIN = 15, MEAL_SHIFT = 90, WAKE_PREP = 20;
const overlap = (a, b) => a.s < b.e && b.s < a.e;
const span = (a, b) => { const s = toMin(a); let e = toMin(b); if (!Number.isFinite(s) || !Number.isFinite(e)) return null; if (e <= s) e += 1440; return [s, e]; };
const mk = (s, e, kind, title, extra = {}) => ({ s, e, start: toHM(s), end: toHM(e), kind, title, ...extra });

function tasksFor(p, iso, workDay) {
  const di = dayIndex(iso), dom = dayOfMonth(iso), last = daysInMonth(iso);
  return (p.tasks || []).filter(t => {
    if (t.freq === 'daily') return workDay;
    if (t.freq === 'weekly') return +t.day === di;
    if (t.freq === 'monthly') { const want = Math.min(t.date, last); return want === dom; }
    return false;
  });
}

export function buildDay(profile, iso, overrides = {}) {
  const p = normalize(profile), ov = (isObj(overrides) && isObj(overrides[iso]) && overrides[iso]) || {}, di = dayIndex(iso);
  const weekend = d => p.weekendDays.includes(d);
  const wake = toMin(weekend(di) ? p.wake.weekend : p.wake.week);
  let bed = toMin(weekend(di) ? p.bed.weekend : p.bed.week);
  if (bed < 12 * 60) bed += 1440;                              // שינה אחרי חצות
  const nextDi = dayIndex(addDays(iso, 1));
  const wakeNext = toMin(weekend(nextDi) ? p.wake.weekend : p.wake.week) + 1440;
  const sleepMin = wakeNext - bed;

  const warnings = [], fixed = [];
  const workDay = !ov.off && p.work.days.includes(di);
  let work = null;
  if (workDay) {
    const [s, e] = span(p.work.start, p.work.end);
    work = mk(s, e, 'work', p.work.where === 'home' ? 'עבודה מהבית' : 'עבודה', { fixed: true });
    fixed.push(work);
    if (p.work.where !== 'home' && +p.work.commuteMin > 0) {
      fixed.push(mk(s - p.work.commuteMin, s, 'commute', 'דרך לעבודה', { fixed: true }), mk(e, e + +p.work.commuteMin, 'commute', 'דרך הביתה', { fixed: true }));
    }
  }
  const cancel = new Set(Array.isArray(ov.cancel) ? ov.cancel : []);
  let trainMin = 0;
  p.trainings.forEach((t, i) => {
    if (!t.days.includes(di) || cancel.has(t.id) || cancel.has(i)) return;
    const sp = span(t.start, t.end); if (!sp) return; const [s, e] = sp;
    trainMin += e - s;
    const tr = +t.travelMin || 0;
    if (tr) fixed.push(mk(s - tr, s, 'travel', 'דרך לאימון', { fixed: true }));
    fixed.push(mk(s, e, 'train', t.title || 'אימון', { place: t.place || '', fixed: true, ti: i, tid: t.id }));
    if (tr) fixed.push(mk(e, e + tr, 'travel', 'דרך הביתה', { fixed: true }));
  });
  for (const r of p.errands) {
    if (!r.days.includes(di) || !okTime(r.start)) continue;
    const s = toMin(r.start); fixed.push(mk(s, s + (+r.durMin || 30), 'errand', r.title || 'סידור', { place: r.place || '', fixed: true }));
  }
  for (const x of (Array.isArray(ov.extra) ? ov.extra : []).filter(isObj)) { const sp = span(x.start, x.end); if (sp) { const [s, e] = sp; fixed.push(mk(s, e, 'event', x.title || 'אירוע', { place: x.place || '', fixed: true })); } }

  const todays = tasksFor(p, iso, workDay), floating = [];
  for (const t of todays) {
    if (!workDay && t.freq !== 'daily') warnings.push(`המשימה "${t.title}" נופלת ביום בלי עבודה.`);
    if (okTime(t.time)) { const s = toMin(t.time); fixed.push(mk(s, s + (+t.durMin || 15), 'task', t.title, { fixed: true })); }
    else floating.push(t);
  }

  // חפיפות בין קבועים (משימה בתוך העבודה אינה חפיפה)
  for (let i = 0; i < fixed.length; i++) for (let j = i + 1; j < fixed.length; j++) {
    const a = fixed[i], b = fixed[j];
    if (!overlap(a, b)) continue;
    const pair = [a.kind, b.kind].sort().join('+');
    if (pair === 'task+work' || pair === 'commute+travel') continue;
    warnings.push(`יש חפיפה בין ${a.title} ל${b.title} בשעה ${toHM(Math.max(a.s, b.s))}.`);
  }
  // קימה מול היציאה הראשונה
  const leaves = fixed.filter(b => ['commute', 'travel', 'train', 'errand', 'event'].includes(b.kind) && b.s < wake + 12 * 60).map(b => b.s);
  if (leaves.length && Math.min(...leaves) < wake + WAKE_PREP) warnings.push(`הקימה מאוחרת מדי ליציאה של ${toHM(Math.min(...leaves))}.`);

  const blocks = [mk(wake, wake + 10, 'wake', 'קימה', { note: 'כוס מים והתארגנות' }), ...fixed];
  const busy = (ignoreWork) => blocks.filter(b => !(ignoreWork && b.kind === 'work'));
  const fits = (s, e, ignoreWork) => s >= wake && e <= bed && !busy(ignoreWork).some(b => overlap(b, { s, e }));

  for (const t of floating) {
    const dur = +t.durMin || 15; let placed = null;
    const ranges = work ? [[work.s, work.e], [work.e, bed]] : [[wake + 10, bed]];
    for (const [a, z] of ranges) { for (let s = a; s + dur <= z; s += STEP) if (fits(s, s + dur, true)) { placed = s; break; } if (placed !== null) break; }
    if (placed === null) warnings.push(`לא נמצא מקום למשימה "${t.title}".`);
    else blocks.push(mk(placed, placed + dur, 'task', t.title));
  }
  for (const m of p.meals) {
    if (!okTime(m.time)) continue;
    const want = toMin(m.time), dur = +m.durMin || 20; let placed = null;
    for (let d = 0; d <= MEAL_SHIFT && placed === null; d += STEP) for (const s of d ? [want + d, want - d] : [want]) if (fits(s, s + dur, true)) { placed = s; break; }
    if (placed === null) warnings.push(`לא נמצא מקום ל${m.title}.`);
    else blocks.push(mk(placed, placed + dur, 'meal', m.title));
  }
  const wd = +p.winddownMin || 0;
  if (wd) blocks.push(mk(bed - wd, bed, 'winddown', 'רגיעה לפני שינה'));
  if (sleepMin < p.sleep.minH * 60) warnings.push(`הלילה יוצאים לשינה של ${(sleepMin / 60).toFixed(1)} ש׳, פחות מהמינימום (${p.sleep.minH} ש׳).`);

  blocks.sort((a, b) => a.s - b.s || a.e - b.e);
  // זמן חופשי: פערים בין קימה לשינה
  const free = []; let cur = wake + 10;
  for (const b of blocks) { if (b.s - cur >= FREE_MIN) free.push(mk(cur, b.s, 'free', 'זמן חופשי')); cur = Math.max(cur, b.e); }
  if (bed - cur >= FREE_MIN) free.push(mk(cur, bed, 'free', 'זמן חופשי'));
  const all = [...blocks, ...free].sort((a, b) => a.s - b.s || a.e - b.e);
  all.push(mk(bed, wakeNext, 'sleep', 'שינה'));
  return { blocks: all, warnings, wake: toHM(wake), bed: toHM(bed), sleepMin, trainMin, workMin: work ? work.e - work.s : 0 };
}
