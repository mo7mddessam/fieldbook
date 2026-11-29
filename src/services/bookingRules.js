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

// ===== فحوصات الملعب =====
export async function checkField(field, start, end) {
  const schedule = await FieldSchedule.findOne({
    where: { field_id: field.id, day_of_week: start.weekday % 7 },
  });
  if (!schedule) throw httpError('Field is closed on this day', 400);

  const [oh, om] = schedule.open_time.split(':').map(Number);
  const [ch, cm] = schedule.close_time.split(':').map(Number);
  const openAt = start.startOf('day').plus({ hours: oh, minutes: om });
  const closeAt = start.startOf('day').plus({ hours: ch, minutes: cm });
  if (start < openAt || end > closeAt) throw httpError('Time is outside working hours', 400);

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
