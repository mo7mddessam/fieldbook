import { randomUUID } from 'crypto';
import { Op } from 'sequelize';
import { DateTime } from 'luxon';
import sequelize from '../config/db.js';
import { Fields, FieldSchedule, FieldClosure, Booking, User } from '../models/index.js';
import { getHoldMinutes, getPrice11 } from './settingService.js';
import { fieldsForFormat } from './fieldService.js';
import { notifyAdmins, sendToUser } from './notifier.js';

const ZONE = 'Africa/Cairo';
const ACTIVE = ['pending', 'confirmed'];
const FORMAT_NAME = { 5: 'خماسي', 7: 'سباعي', 11: 'ملعب 11 (الملعب كامل)' };

function httpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

const fmt = (date, pattern) => DateTime.fromJSDate(date, { zone: ZONE }).setLocale('en').toFormat(pattern);
const when = (b) => `${fmt(b.start_at, 'dd/MM')} من ${fmt(b.start_at, 'HH:mm')} إلى ${fmt(b.end_at, 'HH:mm')}`;

export async function expireOldBookings() {
  await Booking.update(
    { status: 'expired' },
    { where: { status: 'pending', expires_at: { [Op.lt]: new Date() } } }
  );
}

// ===== شكل الحجز اللي بيرجع للفرونت: حجز الـ 11 (صفين) بيتعرض كحجز واحد =====
async function present(rows) {
  const fields = await Fields.findAll({ attributes: ['id', 'name', 'type'] });
  const typeOf = Object.fromEntries(fields.map((f) => [f.id, f.type]));

  const groups = new Map();
  for (const row of rows) {
    const key = row.group_id || `single-${row.id}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }

  return [...groups.values()].map((list) => {
    const first = list[0];
    return {
      id: Math.min(...list.map((r) => r.id)),
      group_id: first.group_id,
      format: list.length > 1 ? '11' : typeOf[first.field_id] || null,
      player_name: first.player_name,
      player_phone: first.player_phone,
      start_at: first.start_at,
      end_at: first.end_at,
      total_price: list.reduce((sum, r) => sum + Number(r.total_price), 0),
      status: first.status,
      expires_at: first.expires_at,
      created_at: first.createdAt,
    };
  });
}

// كل صفوف الحجز (لو حجز 11 يرجّع الصفين)
async function rowsOf(id) {
  const booking = await Booking.findByPk(id);
  if (!booking) throw httpError('Booking not found', 404);
  if (!booking.group_id) return [booking];
  return Booking.findAll({ where: { group_id: booking.group_id }, order: [['id', 'ASC']] });
}

async function setStatus(rows, status) {
  await Booking.update({ status }, { where: { id: rows.map((r) => r.id) } });
  rows.forEach((r) => { r.status = status; });
}

// ===== فحوصات الملعب =====
async function checkField(field, start, end) {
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

function toTime(value) {
  return value instanceof Date ? DateTime.fromJSDate(value, { zone: ZONE }) : DateTime.fromISO(String(value), { zone: ZONE });
}

// سعر كل صف: الخماسي والسباعي بسعرهم، والـ 11 بسعر خاص (لو الأدمن حدده) موزّع على الصفين
function splitPrices(fields, hours, price11) {
  const base = fields.map((f) => Number(f.price_per_hour) * hours);
  if (fields.length === 1 || price11 === null) return base;

  const total = price11 * hours;
  const sum = base.reduce((a, b) => a + b, 0);
  const first = Math.round((sum > 0 ? total * (base[0] / sum) : total / 2) * 100) / 100;
  return [first, Math.round((total - first) * 100) / 100];
}

export async function createBooking(authUser, data) {
  await expireOldBookings();

  // التوكن فيه id و role بس، فبنجيب الاسم والموبايل من الداتابيز
  const player = await User.findByPk(authUser.id);
  if (!player) throw httpError('User not found', 401);

  const fields = await fieldsForFormat(String(data.format));

  const start = toTime(data.start_at);
  const end = toTime(data.end_at);
  if (!start.isValid || !end.isValid || start >= end) throw httpError('Invalid time', 400);
  if (start < DateTime.now()) throw httpError('Cannot book in the past', 400);
  // مسموح ينتهي عند منتصف الليل بالظبط
  if (end > start.startOf('day').plus({ days: 1 })) throw httpError('Booking must be within a single day', 400);

  for (const field of fields) await checkField(field, start, end);

  const hours = end.diff(start, 'hours').hours;
  const prices = splitPrices(fields, hours, await getPrice11());
  const expiresAt = DateTime.now().plus({ minutes: await getHoldMinutes() }).toJSDate();
  const groupId = fields.length > 1 ? randomUUID() : null;

  let rows;
  try {
    rows = await sequelize.transaction(async (t) => {
      // حماية إضافية من الحجز المزدوج (الأساس هو قيد الداتابيز no_overlapping_bookings)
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

      const created = [];
      for (const [i, field] of fields.entries()) {
        created.push(
          await Booking.create(
            {
              field_id: field.id,
              user_id: player.id,
              player_name: player.name,
              player_phone: player.phone,
              start_at: start.toJSDate(),
              end_at: end.toJSDate(),
              total_price: prices[i],
              status: 'pending',
              expires_at: expiresAt,
              group_id: groupId,
            },
            { transaction: t }
          )
        );
      }
      return created;
    });
  } catch (err) {
    if (err.original?.code === '23P01') throw httpError('This time slot is already booked', 409);
    throw err;
  }

  const [booking] = await present(rows);
  notifyAdmins(
    `🔔 حجز جديد مستني تأكيدك #${booking.id}\n${player.name} - ${player.phone}\n${FORMAT_NAME[booking.format]}\n${when(rows[0])}\nالإجمالي: ${booking.total_price} ج`
  ).catch(() => {});
  return booking;
}

async function notifyPlayer(rows, text) {
  const player = await User.findByPk(rows[0].user_id);
  await sendToUser(player, text);
}

export async function confirmBooking(id) {
  await expireOldBookings();
  const rows = await rowsOf(id);
  if (rows[0].status !== 'pending') throw httpError(`Cannot confirm a ${rows[0].status} booking`, 400);

  await setStatus(rows, 'confirmed');
  notifyPlayer(rows, `✅ تم تأكيد حجزك #${id}\n${when(rows[0])}\nمركز شباب الدبايبة في انتظارك.`).catch(() => {});
  return (await present(rows))[0];
}

export async function rejectBooking(id) {
  await expireOldBookings();
  const rows = await rowsOf(id);
  if (rows[0].status !== 'pending') throw httpError(`Cannot reject a ${rows[0].status} booking`, 400);

  await setStatus(rows, 'rejected');
  notifyPlayer(rows, `❌ للأسف تم رفض حجزك #${id}\n${when(rows[0])}\nتقدر تحجز ميعاد تاني.`).catch(() => {});
  return (await present(rows))[0];
}

export async function cancelBooking(user, id) {
  const rows = await rowsOf(id);
  if (rows[0].user_id !== user.id) throw httpError('Booking not found', 404);
  if (!ACTIVE.includes(rows[0].status)) throw httpError(`Cannot cancel a ${rows[0].status} booking`, 400);
  if (rows[0].start_at < new Date()) throw httpError('Cannot cancel a booking that already started', 400);

  const wasConfirmed = rows[0].status === 'confirmed';
  await setStatus(rows, 'cancelled');
  if (wasConfirmed) {
    notifyAdmins(`⚠️ لاعب ألغى حجز مؤكد #${id}\n${rows[0].player_name} - ${rows[0].player_phone}\n${when(rows[0])}`).catch(() => {});
  }
  return (await present(rows))[0];
}

export async function listMyBookings(user) {
  await expireOldBookings();
  const rows = await Booking.findAll({ where: { user_id: user.id }, order: [['start_at', 'DESC'], ['id', 'ASC']] });
  return present(rows);
}

export async function listAllBookings(query) {
  await expireOldBookings();

  const where = {};
  if (query.status) where.status = query.status;
  const cairo = (v) => DateTime.fromISO(String(v), { zone: ZONE }).toJSDate();
  if (query.from) where.start_at = { ...where.start_at, [Op.gte]: cairo(query.from) };
  if (query.to) where.start_at = { ...where.start_at, [Op.lt]: cairo(query.to) };

  const rows = await Booking.findAll({ where, order: [['start_at', 'DESC'], ['id', 'ASC']], limit: 1000 });
  const list = await present(rows);
  return query.format ? list.filter((b) => b.format === String(query.format)) : list;
}

// ===== إحصائيات الداشبورد =====
export async function getStats() {
  await expireOldBookings();

  const now = DateTime.now().setZone(ZONE).setLocale('en');
  const today = now.startOf('day');
  const monthStart = now.startOf('month');
  const from = DateTime.min(monthStart, today.minus({ days: 13 }));

  const rows = await Booking.findAll({ where: { start_at: { [Op.gte]: from.toJSDate() } } });
  const all = await present(rows);
  const at = (b) => DateTime.fromJSDate(b.start_at, { zone: ZONE });
  const confirmed = all.filter((b) => b.status === 'confirmed');
  const sum = (list) => list.reduce((s, b) => s + b.total_price, 0);

  const days = [];
  for (let i = 13; i >= 0; i--) {
    const d = today.minus({ days: i });
    const list = confirmed.filter((b) => at(b).hasSame(d, 'day'));
    days.push({ date: d.toISODate(), bookings: list.length, revenue: sum(list) });
  }

  const month = confirmed.filter((b) => at(b) >= monthStart);
  const pendingCount = await Booking.count({ where: { status: 'pending' }, distinct: true, col: 'group_id' });
  const pendingSingles = await Booking.count({ where: { status: 'pending', group_id: null } });

  return {
    today_bookings: confirmed.filter((b) => at(b).hasSame(today, 'day')).length,
    pending: pendingCount + pendingSingles,
    month_revenue: sum(month),
    month_bookings: month.length,
    by_format: Object.fromEntries(['5', '7', '11'].map((f) => [f, month.filter((b) => b.format === f).length])),
    days,
  };
}
