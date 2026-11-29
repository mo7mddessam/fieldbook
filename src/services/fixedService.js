import { randomUUID } from 'crypto';
import { Op } from 'sequelize';
import { DateTime } from 'luxon';
import sequelize from '../config/db.js';
import { Booking, FixedBooking, FieldSchedule } from '../models/index.js';
import { fieldsForFormat } from './fieldService.js';
import { getPrice11 } from './settingService.js';
import { ZONE, ACTIVE, httpError, checkField, splitPrices, toMinutes, openMinutes, atMinutes } from './bookingRules.js';

// المواعيد الثابتة بتتحجز لقدّام المدة دي (لازم تبقى أكبر من أقصى مدة حجز للاعب)
export const FIXED_DAYS_AHEAD = 56;

// مواعيد الميعاد الثابت الجاية (من دلوقتي لحد FIXED_DAYS_AHEAD)
function occurrences(fixed) {
  const now = DateTime.now().setZone(ZONE);
  const minutes = toMinutes(fixed.start_time); // ممكن تبقى 24:30 (بعد نص الليل)
  const list = [];
  // بنبدأ من امبارح عشان سهرة امبارح لو لسه مبدأتش
  for (let i = -1; i <= FIXED_DAYS_AHEAD; i++) {
    const day = now.startOf('day').plus({ days: i });
    if (day.weekday % 7 !== fixed.day_of_week) continue;
    const start = atMinutes(day, minutes);
    if (start <= now) continue;
    list.push({ date: day.toISODate(), start, end: start.plus({ minutes: fixed.duration_minutes }) });
  }
  return list;
}

async function createOccurrence(fixed, fields, { start, end }, price11) {
  for (const field of fields) await checkField(field, start, end);
  const prices = splitPrices(fields, fixed.duration_minutes / 60, price11);
  const groupId = fields.length > 1 ? randomUUID() : null;

  await sequelize.transaction(async (t) => {
    const clash = await Booking.findOne({
      where: {
        field_id: fields.map((f) => f.id),
        status: ACTIVE,
        start_at: { [Op.lt]: end.toJSDate() },
        end_at: { [Op.gt]: start.toJSDate() },
      },
      transaction: t,
    });
    if (clash) throw httpError('This time slot is already booked', 409);

    for (const [i, field] of fields.entries()) {
      await Booking.create({
        fixed_id: fixed.id,
        field_id: field.id,
        user_id: fixed.created_by,
        player_name: fixed.player_name,
        player_phone: fixed.player_phone,
        start_at: start.toJSDate(),
        end_at: end.toJSDate(),
        total_price: prices[i],
        status: 'confirmed',
        group_id: groupId,
      }, { transaction: t });
    }
  });
}

// بيعمل الحجوزات الناقصة. اليوم اللي اتشال بيفضل صفه موجود (cancelled) فمبيرجعش لوحده
export async function syncFixedBookings() {
  const list = await FixedBooking.findAll({ where: { is_active: true }, order: [['id', 'ASC']] });
  if (!list.length) return;

  const rows = await Booking.findAll({
    attributes: ['fixed_id', 'start_at'],
    where: { fixed_id: list.map((f) => f.id), start_at: { [Op.gt]: new Date() } },
  });
  const done = new Set(rows.map((r) => `${r.fixed_id}@${r.start_at.getTime()}`));
  const price11 = await getPrice11();

  for (const fixed of list) {
    const missing = occurrences(fixed).filter((o) => !done.has(`${fixed.id}@${o.start.toMillis()}`));
    if (!missing.length) continue;
    try {
      const fields = await fieldsForFormat(fixed.format);
      for (const o of missing) {
        try {
          await createOccurrence(fixed, fields, o, price11);
        } catch (err) {
          // مقفول أو محجوز لحد تاني: بنعدّي اليوم ده
          if (!err.status && err.original?.code !== '23P01') throw err;
        }
      }
    } catch (err) {
      if (!err.status) throw err; // الملعب متوقف حالياً
    }
  }
}

export async function listFixed() {
  const list = await FixedBooking.findAll({ where: { is_active: true }, order: [['day_of_week', 'ASC'], ['start_time', 'ASC']] });
  if (!list.length) return [];
  const rows = await Booking.findAll({ where: { fixed_id: list.map((f) => f.id), start_at: { [Op.gt]: new Date() } } });

  return list.map((fixed) => ({
    ...fixed.toJSON(),
    days: occurrences(fixed).map((o) => {
      const mine = rows.filter((r) => r.fixed_id === fixed.id && r.start_at.getTime() === o.start.toMillis());
      // booked = محجوز له، skipped = اتشال، unavailable = مقفول أو محجوز لحد تاني
      const state = !mine.length ? 'unavailable' : mine.every((r) => r.status === 'confirmed') ? 'booked' : 'skipped';
      return { date: o.date, state };
    }),
  }));
}

export async function createFixed(adminId, data) {
  const fields = await fieldsForFormat(data.format);
  const start = toMinutes(data.start_time);
  const end = start + data.duration_minutes;

  for (const field of fields) {
    const s = await FieldSchedule.findOne({ where: { field_id: field.id, day_of_week: data.day_of_week } });
    if (!s) throw httpError('Field is closed on this day', 400);
    const hours = openMinutes(s);
    if (start < hours.open || end > hours.close) throw httpError('Time is outside working hours', 400);
  }

  const sameDay = await FixedBooking.findAll({ where: { is_active: true, day_of_week: data.day_of_week } });
  const clash = sameDay.some((f) => {
    const sharesField = f.format === data.format || f.format === '11' || data.format === '11';
    return sharesField && start < toMinutes(f.start_time) + f.duration_minutes && end > toMinutes(f.start_time);
  });
  if (clash) throw httpError('Another fixed booking uses this time', 409);

  const fixed = await FixedBooking.create({ ...data, created_by: adminId });
  await syncFixedBookings();
  return (await listFixed()).find((f) => f.id === fixed.id);
}

async function activeFixed(id) {
  const fixed = await FixedBooking.findOne({ where: { id, is_active: true } });
  if (!fixed) throw httpError('Fixed booking not found', 404);
  return fixed;
}

async function dayRows(fixed, date) {
  const o = occurrences(fixed).find((x) => x.date === date);
  if (!o) throw httpError('This day is not part of the fixed booking', 404);
  const rows = await Booking.findAll({ where: { fixed_id: fixed.id, start_at: o.start.toJSDate() } });
  if (!rows.length) throw httpError('This day is not part of the fixed booking', 404);
  return rows;
}

// استئذان: شيل يوم واحد بس
export async function skipDay(id, date) {
  const rows = await dayRows(await activeFixed(id), date);
  await Booking.update({ status: 'cancelled' }, { where: { id: rows.map((r) => r.id) } });
}

export async function restoreDay(id, date) {
  const rows = await dayRows(await activeFixed(id), date);
  for (const row of rows) await checkField({ id: row.field_id }, DateTime.fromJSDate(row.start_at, { zone: ZONE }), DateTime.fromJSDate(row.end_at, { zone: ZONE }));
  try {
    // أمر واحد: لو صف منهم اتعارض مع حجز تاني قيد الداتابيز بيرفض الاتنين
    await Booking.update({ status: 'confirmed' }, { where: { id: rows.map((r) => r.id) } });
  } catch (err) {
    if (err.original?.code === '23P01') throw httpError('This time slot is already booked', 409);
    throw err;
  }
}

// إلغاء الميعاد الثابت كله (الأيام اللي فاتت بتفضل في السجل)
export async function cancelFixed(id) {
  const fixed = await activeFixed(id);
  await sequelize.transaction(async (t) => {
    fixed.is_active = false;
    await fixed.save({ transaction: t });
    await Booking.update(
      { status: 'cancelled' },
      { where: { fixed_id: fixed.id, status: ACTIVE, start_at: { [Op.gt]: new Date() } }, transaction: t }
    );
  });
}
