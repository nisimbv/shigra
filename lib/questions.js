// שאלון הפתיחה. אותה הגדרה משמשת גם את ההגדרות, כך שכל תשובה ניתנת לשינוי.
// field.kind: text | time | days | choice | number. list = רשימה של פריטים עם שדות משלהם.
export const MINUTES = [0, 10, 15, 20, 30, 45, 60];
const DUR = [10, 15, 20, 30, 45, 60, 90];

export const QUESTIONS = [
  { id: 'name', title: 'איך קוראים לך?', hint: 'משמש רק לכותרת. נשמר רק בטלפון.',
    fields: [{ path: 'name', kind: 'text', label: 'שם', placeholder: 'שם פרטי' }] },
  { id: 'sleepTimes', title: 'מתי אתה קם ומתי הולך לישון?', hint: 'אם בסוף השבוע זה שונה, אפשר לקבוע בנפרד.',
    fields: [
      { path: 'wake.week', kind: 'time', label: 'קימה, ימי חול' },
      { path: 'bed.week', kind: 'time', label: 'שינה, ימי חול' },
      { path: 'wake.weekend', kind: 'time', label: 'קימה, סוף שבוע' },
      { path: 'bed.weekend', kind: 'time', label: 'שינה, סוף שבוע' },
      { path: 'weekendDays', kind: 'days', label: 'ימי סוף השבוע' },
    ] },
  { id: 'work', title: 'איך נראה יום העבודה?', hint: 'שעה שונה ביום מסוים או יום חופש מסמנים בלשונית שבוע.',
    fields: [
      { path: 'work.days', kind: 'days', label: 'ימי עבודה' },
      { path: 'work.start', kind: 'time', label: 'התחלה' },
      { path: 'work.end', kind: 'time', label: 'סיום' },
      { path: 'work.where', kind: 'choice', label: 'איפה', options: [['office', 'משרד'], ['home', 'בית']] },
      { path: 'work.commuteMin', kind: 'number', label: 'דרך לעבודה, בדקות לכל כיוון', options: MINUTES },
    ] },
  { id: 'trainings', title: 'אימונים', hint: 'אפשר להוסיף כמה. אין אימונים? אפשר לדלג.', list: 'trainings', add: 'הוספת אימון',
    item: { title: '', days: [], start: '18:00', end: '19:00', place: '', travelMin: 15 },
    fields: [
      { path: 'title', kind: 'text', label: 'סוג האימון', placeholder: 'למשל כושר, ריצה, שחייה' },
      { path: 'days', kind: 'days', label: 'ימים' },
      { path: 'start', kind: 'time', label: 'התחלה' },
      { path: 'end', kind: 'time', label: 'סיום' },
      { path: 'place', kind: 'text', label: 'מקום', placeholder: 'לא חובה' },
      { path: 'travelMin', kind: 'number', label: 'דרך, בדקות לכל כיוון', options: MINUTES },
    ] },
  { id: 'errands', title: 'הסעות וסידורים קבועים', hint: 'דברים שחוזרים בימים קבועים, למשל הסעה לאימון.', list: 'errands', add: 'הוספת סידור',
    item: { title: '', days: [], start: '17:00', durMin: 30, place: '' },
    fields: [
      { path: 'title', kind: 'text', label: 'מה', placeholder: 'למשל הסעה' },
      { path: 'days', kind: 'days', label: 'ימים' },
      { path: 'start', kind: 'time', label: 'שעה' },
      { path: 'durMin', kind: 'number', label: 'משך בדקות', options: DUR },
      { path: 'place', kind: 'text', label: 'מקום', placeholder: 'לא חובה' },
    ] },
  { id: 'tasks', title: 'משימות עבודה קבועות', hint: 'בלי שעה, המשימה תיכנס לחלון הפנוי הראשון בשעות העבודה.', list: 'tasks', add: 'הוספת משימה',
    item: { title: '', freq: 'daily', day: 0, date: 1, time: '', durMin: 30 },
    fields: [
      { path: 'title', kind: 'text', label: 'מה', placeholder: 'למשל מעבר על מיילים' },
      { path: 'freq', kind: 'choice', label: 'כל כמה זמן', options: [['daily', 'כל יום עבודה'], ['weekly', 'פעם בשבוע'], ['monthly', 'פעם בחודש']] },
      { path: 'day', kind: 'choice', label: 'באיזה יום', options: [[0, 'א׳'], [1, 'ב׳'], [2, 'ג׳'], [3, 'ד׳'], [4, 'ה׳'], [5, 'ו׳'], [6, 'ש׳']], when: it => it.freq === 'weekly' },
      { path: 'date', kind: 'number', label: 'באיזה תאריך בחודש', options: [1, 5, 10, 15, 20, 25, 28], when: it => it.freq === 'monthly' },
      { path: 'time', kind: 'time', label: 'שעה (לא חובה)', optional: true },
      { path: 'durMin', kind: 'number', label: 'משך בדקות', options: DUR },
    ] },
  { id: 'meals', title: 'ארוחות', hint: 'אם השעה תפוסה, הארוחה זזה לחלון הקרוב.', list: 'meals', add: 'הוספת ארוחה',
    item: { title: 'ארוחה', time: '16:00', durMin: 20 },
    fields: [
      { path: 'title', kind: 'text', label: 'שם', placeholder: 'למשל ארוחת צהריים' },
      { path: 'time', kind: 'time', label: 'שעה' },
      { path: 'durMin', kind: 'number', label: 'משך בדקות', options: [10, 15, 20, 30, 45] },
    ] },
  { id: 'sleepGoal', title: 'כמה שינה אתה רוצה?', hint: 'מתחת למינימום תופיע אזהרה.',
    fields: [
      { path: 'sleep.goalH', kind: 'number', label: 'יעד שעות שינה', options: [6, 6.5, 7, 7.5, 8, 8.5, 9] },
      { path: 'sleep.minH', kind: 'number', label: 'מינימום', options: [5, 5.5, 6, 6.5, 7] },
      { path: 'winddownMin', kind: 'number', label: 'רגיעה לפני שינה, בדקות', options: [0, 10, 15, 20, 30] },
    ] },
];

export const getPath = (o, path) => path.split('.').reduce((x, k) => (x == null ? x : x[k]), o);
export function setPath(o, path, v) {
  const ks = path.split('.'), last = ks.pop();
  const tgt = ks.reduce((x, k) => (x[k] ??= {}), o);
  tgt[last] = v;
}
