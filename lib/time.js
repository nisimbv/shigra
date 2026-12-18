// זמנים: דקות מחצות, תאריכים בפורמט YYYY-MM-DD לפי שעון מקומי
export const toMin = hm => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(hm || '')); return m ? (+m[1]) * 60 + (+m[2]) : NaN; };
export const toHM = min => { const x = ((Math.round(min) % 1440) + 1440) % 1440; return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0'); };
const parse = iso => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const fmt = dt => dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
export const dayIndex = iso => parse(iso).getDay();
export const addDays = (iso, n) => { const dt = parse(iso); dt.setDate(dt.getDate() + n); return fmt(dt); };
export const weekStart = iso => addDays(iso, -dayIndex(iso));
export const today = () => fmt(new Date());
export const dayOfMonth = iso => parse(iso).getDate();
export const daysInMonth = iso => { const dt = parse(iso); return new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate(); };
export const DAY_NAMES = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
export const DAY_SHORT = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
export const durText = min => { const h = Math.floor(min / 60), m = min % 60; return (h ? h + ' ש׳' : '') + (h && m ? ' ' : '') + (m ? m + ' ד׳' : '') || '0 ד׳'; };
