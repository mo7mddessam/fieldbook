import { Op } from 'sequelize';
import { FieldSchedule, FieldClosure } from '../models/index.js';

// قواعد مشتركة بين الحجز العادي والميعاد الثابت
export const ZONE = 'Africa/Cairo';
export const ACTIVE = ['pending', 'confirmed'];

export function httpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// ===== مواعيد الشغل (ممكن تعدّي نص الليل) =====
export const toMinutes = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

// بداية ونهاية الشغل بالدقايق من أول اليوم. القفل 02:00 مع فتح 16:00 معناه 2 بالليل بعد نص الليل
export function openMinutes(schedule) {
  const open = toMinutes(schedule.open_time);
  const close = toMinutes(schedule.close_time);
  return { open, close: close <= open ? close + 1440 : close };
}

// الساعة على اليوم ده (1500 دقيقة = 1 بالليل اليوم اللي بعده)
export function atMinutes(day, minutes) {
  return day.startOf('day')
    .plus({ days: Math.floor(minutes / 1440) })
    .set({ hour: Math.floor((minutes % 1440) / 60), minute: minutes % 60 });
}

// ===== فحوصات الملعب =====
export async function checkField(field, start, end) {
  // الوقت ممكن يكون تبع شغل اليوم نفسه، أو سهرة اليوم اللي قبله
  let hasSchedule = false;
  let fits = false;
  for (const day of [start.startOf('day'), start.startOf('day').minus({ days: 1 })]) {
    const schedule = await FieldSchedule.findOne({
      where: { field_id: field.id, day_of_week: day.weekday % 7 },
    });
    if (!schedule) continue;
    if (day.hasSame(start, 'day')) hasSchedule = true;
    const { open, close } = openMinutes(schedule);
    if (start >= atMinutes(day, open) && end <= atMinutes(day, close)) { fits = true; break; }
  }
  if (!fits) throw httpError(hasSchedule ? 'Time is outside working hours' : 'Field is closed on this day', 400);

  const closure = await FieldClosure.findOne({
    where: {
      field_id: field.id,
      start_at: { [Op.lt]: end.toJSDate() },
      end_at: { [Op.gt]: start.toJSDate() },
    },
  });
  if (closure) throw httpError('Field is closed at this time', 400);
}

// سعر كل صف: الخماسي والسباعي بسعرهم، والـ 11 بسعر خاص (لو الأدمن حدده) موزّع على الصفين
export function splitPrices(fields, hours, price11) {
  const base = fields.map((f) => Number(f.price_per_hour) * hours);
  if (fields.length === 1 || price11 === null) return base;

  const total = price11 * hours;
  const sum = base.reduce((a, b) => a + b, 0);
  const first = Math.round((sum > 0 ? total * (base[0] / sum) : total / 2) * 100) / 100;
  return [first, Math.round((total - first) * 100) / 100];
}
