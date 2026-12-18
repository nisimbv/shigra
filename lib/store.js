// אחסון במכשיר בלבד (localStorage). שום דבר לא נשלח החוצה.
import { normalize } from './schedule.js';
export const KEY = 'shigra.v1';
const fresh = () => ({ v: 1, profile: normalize({}), onboarded: false, overrides: {}, checkins: {}, efforts: {} });
const shape = o => ({ v: 1, profile: normalize(o.profile), onboarded: !!o.onboarded, overrides: obj(o.overrides), checkins: obj(o.checkins), efforts: obj(o.efforts) });
const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});

export function load(storage) {
  try { const raw = storage.getItem(KEY); if (!raw) return fresh(); const o = JSON.parse(raw); return o && o.v === 1 ? shape(o) : fresh(); }
  catch { return fresh(); }
}
export const save = (storage, state) => storage.setItem(KEY, JSON.stringify(state));
export const reset = storage => storage.removeItem(KEY);
export const exportJSON = state => JSON.stringify({ app: 'shigra', ...state }, null, 1);
export function importJSON(text) {
  let o; try { o = JSON.parse(text); } catch { return { ok: false, error: 'הקובץ פגום ואי אפשר לקרוא אותו.' }; }
  if (!o || o.app !== 'shigra') return { ok: false, error: 'זה לא קובץ גיבוי של השגרה.' };
  if (o.v !== 1) return { ok: false, error: 'הגיבוי מגרסה אחרת של האפליקציה.' };
  return { ok: true, state: shape(o) };
}
