// מעקב: צ'ק-אין בוקר (Hooper) ודירוג מאמץ, וסיכום 7 ימים. הסיכום לא כולל שם או פרטים אישיים.
import { addDays } from './time.js';
export const CHECK_ITEMS = [
  { key: 'sleep', q: 'איך ישנת?', lo: 'מצוין', hi: 'גרוע' },
  { key: 'stress', q: 'כמה לחץ יש עכשיו?', lo: 'נמוך', hi: 'גבוה' },
  { key: 'fatigue', q: 'כמה עייפות?', lo: 'נמוכה', hi: 'גבוהה' },
  { key: 'soreness', q: 'כמה כאבי שרירים?', lo: 'אין', hi: 'חזקים' },
];
export const RPE = ['מנוחה', 'קל מאוד', 'קל', 'בינוני', 'קצת קשה', 'קשה', 'קשה', 'קשה מאוד', 'קשה מאוד', 'כמעט מקסימלי', 'מקסימלי'];
export const hooper = c => (c ? CHECK_ITEMS.reduce((t, i) => t + (+c[i.key] || 0), 0) : null);
const dm = iso => iso.slice(8, 10) + '/' + iso.slice(5, 7);

export function weekSummary(state, endIso) {
  const lines = [], scores = [], rpes = [];
  for (let i = 6; i >= 0; i--) {
    const d = addDays(endIso, -i), c = state.checkins[d], e = state.efforts[d] || {};
    const parts = [];
    if (c) { const h = hooper(c); scores.push(h); parts.push(`בוקר ${h}/28 (שינה ${c.sleep}, לחץ ${c.stress}, עייפות ${c.fatigue}, שרירים ${c.soreness})`); if (c.pain) parts.push(`כאב: ${c.pain}`); }
    for (const [t, x] of Object.entries(e)) { rpes.push(+x.rpe); parts.push(`${x.title || t} ${x.rpe}/10` + (x.min ? `, ${x.min} ד׳` : '')); }
    if (parts.length) lines.push(`${dm(d)}: ${parts.join('; ')}`);
  }
  if (!lines.length) return 'אין עדיין צ׳ק-אינים או דירוגי מאמץ ב-7 הימים האחרונים.';
  const avg = a => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1);
  const tail = [scores.length ? `ממוצע בוקר ${avg(scores)}/28` : '', rpes.length ? `ממוצע מאמץ ${avg(rpes)}/10` : ''].filter(Boolean).join(', ');
  return `סיכום 7 ימים עד ${dm(endIso)}\n${lines.join('\n')}\n${tail}`;
}
export const waLink = text => 'https://wa.me/?text=' + encodeURIComponent(text);
