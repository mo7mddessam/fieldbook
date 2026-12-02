import { randomUUID } from 'crypto';
import { Op } from 'sequelize';
import { DateTime } from 'luxon';
import sequelize from '../config/db.js';
import { Fields, Booking, User, FixedBooking } from '../models/index.js';
import { getHoldMinutes, getPrice11, getDeposit, depositFor, getRules } from './settingService.js';
import { fieldsForFormat } from './fieldService.js';
import { notifyAdmins, sendToUser } from './notifier.js';
import { syncFixedBookings } from './fixedService.js';
import { ZONE, ACTIVE, httpError, checkField, splitPrices } from './bookingRules.js';

const MAX_DAYS_AHEAD = 30;
const FORMAT_NAME = { 5: 'خماسي', 7: 'سباعي', 11: 'ملعب 11 (الملعب كامل)' };

const fmt = (date, pattern) => DateTime.fromJSDate(date, { zone: ZONE }).setLocale('en').toFormat(pattern);
const when = (b) => `${fmt(b.start_at, 'dd/MM')} من ${fmt(b.start_at, 'HH:mm')} إلى ${fmt(b.end_at, 'HH:mm')}`;

export async function expireOldBookings() {
  await Booking.update(
    { status: 'expired' },
    { where: { status: 'pending', expires_at: { [Op.lt]: new Date() } } }
  );
}

export async function refreshBookings() {
  await expireOldBookings();
  await syncFixedBookings();
}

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
    const total = list.reduce((sum, r) => sum + Number(r.total_price), 0);
    return {
      id: Math.min(...list.map((r) => r.id)),
      group_id: first.group_id,
      fixed_id: first.fixed_id,
      manual: first.is_manual,
      format: list.length > 1 ? '11' : typeOf[first.field_id] || null,
      player_name: first.player_name,
      player_phone: first.player_phone,
      start_at: first.start_at,
      end_at: first.end_at,
      total_price: total,
      deposit_amount: first.deposit_due,
      deposit_paid: first.deposit_paid,
      status: first.status,
      expires_at: first.expires_at,
      created_at: first.createdAt,
    };
  });
}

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

function toTime(value) {
  return value instanceof Date ? DateTime.fromJSDate(value, { zone: ZONE }) : DateTime.fromISO(String(value), { zone: ZONE });
}

async function prepare(data) {
  const fields = await fieldsForFormat(String(data.format));
  const start = toTime(data.start_at);
  const end = toTime(data.end_at);
  if (!start.isValid || !end.isValid || start >= end) throw httpError('Invalid time', 400);
  return { fields, start, end };
}

async function priceOf({ fields, start, end }) {
  for (const field of fields) await checkField(field, start, end);
  return splitPrices(fields, end.diff(start, 'hours').hours, await getPrice11());
}

async function insertBooking({ fields, start, end }, prices, values, before) {
  const groupId = fields.length > 1 ? randomUUID() : null;
  try {
    return await sequelize.transaction(async (t) => {
      if (before) await before(t);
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
              ...values,
              field_id: field.id,
              start_at: start.toJSDate(),
              end_at: end.toJSDate(),
              total_price: prices[i],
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
}

async function checkLimits(playerId, rules, t) {
  await User.findByPk(playerId, { transaction: t, lock: t.LOCK.UPDATE });
  const count = async (where) => {
    const rows = await Booking.findAll({
      attributes: ['id', 'group_id'],
      where: { user_id: playerId, fixed_id: null, is_manual: false, ...where },
      transaction: t,
    });
    return new Set(rows.map((r) => r.group_id || r.id)).size;
  };
  if (rules.max_expired) {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    if ((await count({ status: 'expired', expires_at: { [Op.gt]: since } })) >= rules.max_expired) {
      throw httpError('Too many expired bookings, try again later', 429);
    }
  }
  if (rules.max_pending && (await count({ status: 'pending' })) >= rules.max_pending) {
    throw httpError('You already have a pending booking', 429);
  }
}

export async function createBooking(authUser, data) {
  await refreshBookings();

  const player = await User.findByPk(authUser.id);
  if (!player) throw httpError('User not found', 401);

  const slot = await prepare(data);
  if (slot.start < DateTime.now()) throw httpError('Cannot book in the past', 400);
  if (slot.start > DateTime.now().plus({ days: MAX_DAYS_AHEAD })) throw httpError('Cannot book more than 30 days ahead', 400);

  const prices = await priceOf(slot);
  const expiresAt = DateTime.now().plus({ minutes: await getHoldMinutes() }).toJSDate();

  const deposit = await getDeposit();
  const amount = depositFor(deposit, prices.reduce((s, p) => s + p, 0));
  const depositDue = amount && (deposit.required || data.with_deposit) ? amount : null;

  const rules = await getRules();
  const rows = await insertBooking(
    slot,
    prices,
    {
      user_id: player.id,
      player_name: player.name,
      player_phone: player.phone,
      status: 'pending',
      expires_at: expiresAt,
      deposit_due: depositDue,
    },
    player.role === 'admin' ? null : (t) => checkLimits(player.id, rules, t)
  );

  const [booking] = await present(rows);
  await notifyAdmins(
    `🔔 حجز جديد مستني تأكيدك #${booking.id}\n${player.name} - ${player.phone}\n${FORMAT_NAME[booking.format]}\n${when(rows[0])}\nالإجمالي: ${booking.total_price} ج\n${booking.deposit_amount ? `العربون المطلوب: ${booking.deposit_amount} ج` : 'من غير عربون'}`
  ).catch(() => {});
  return booking;
}

export async function createManualBooking(admin, data) {
  await refreshBookings();
  const slot = await prepare(data);
  if (slot.end <= DateTime.now()) throw httpError('Booking time already ended', 400);

  const rows = await insertBooking(slot, await priceOf(slot), {
    user_id: admin.id,
    player_name: data.player_name,
    player_phone: data.player_phone,
    status: 'confirmed',
    is_manual: true,
    deposit_paid: Boolean(data.deposit_paid),
  });
  return (await present(rows))[0];
}

async function notifyPlayer(rows, text) {
  if (rows[0].is_manual || rows[0].fixed_id) return;
  const player = await User.findByPk(rows[0].user_id);
  await sendToUser(player, text);
}

export async function confirmBooking(id) {
  await expireOldBookings();
  const rows = await rowsOf(id);
  if (rows[0].status !== 'pending') throw httpError(`Cannot confirm a ${rows[0].status} booking`, 400);

  await setStatus(rows, 'confirmed');
  await notifyPlayer(rows, `✅ تم تأكيد حجزك #${id}\n${when(rows[0])}\nGolden Club في انتظارك.`).catch(() => {});
  return (await present(rows))[0];
}

export async function rejectBooking(id) {
  await expireOldBookings();
  const rows = await rowsOf(id);
  if (rows[0].status !== 'pending') throw httpError(`Cannot reject a ${rows[0].status} booking`, 400);

  await setStatus(rows, 'rejected');
  await notifyPlayer(rows, `❌ للأسف تم رفض حجزك #${id}\n${when(rows[0])}\nتقدر تحجز ميعاد تاني.`).catch(() => {});
  return (await present(rows))[0];
}

export async function restoreBooking(id) {
  await refreshBookings();
  const rows = await rowsOf(id);
  if (!['cancelled', 'expired'].includes(rows[0].status)) throw httpError(`Cannot restore a ${rows[0].status} booking`, 400);
  if (rows[0].end_at <= new Date()) throw httpError('Cannot restore a booking that already ended', 400);

  const start = toTime(rows[0].start_at);
  const end = toTime(rows[0].end_at);
  for (const row of rows) await checkField({ id: row.field_id }, start, end);

  try {
    await sequelize.transaction(async (t) => {
      const clash = await Booking.findOne({
        where: {
          field_id: rows.map((r) => r.field_id),
          status: ACTIVE,
          start_at: { [Op.lt]: rows[0].end_at },
          end_at: { [Op.gt]: rows[0].start_at },
        },
        transaction: t,
      });
      if (clash) throw httpError('This time slot is already booked', 409);

      await Booking.update(
        { status: 'confirmed', expires_at: null },
        { where: { id: rows.map((r) => r.id) }, transaction: t }
      );
    });
  } catch (err) {
    if (err.original?.code === '23P01') throw httpError('This time slot is already booked', 409);
    throw err;
  }
  rows.forEach((r) => { r.status = 'confirmed'; r.expires_at = null; });

  await notifyPlayer(rows, `✅ تم ترجيع حجزك #${id} وهو مؤكد\n${when(rows[0])}\nGolden Club في انتظارك.`).catch(() => {});
  return (await present(rows))[0];
}

export async function setDepositPaid(id, paid) {
  await expireOldBookings();
  const rows = await rowsOf(id);
  if (rows[0].fixed_id) throw httpError('Fixed bookings have no deposit', 400);

  const confirmNow = paid && rows[0].status === 'pending';
  const changes = confirmNow ? { deposit_paid: paid, status: 'confirmed', expires_at: null } : { deposit_paid: paid };
  await Booking.update(changes, { where: { id: rows.map((r) => r.id) } });
  rows.forEach((r) => Object.assign(r, changes));

  if (confirmNow) await notifyPlayer(rows, `✅ العربون وصل واتأكد حجزك #${id}\n${when(rows[0])}\nGolden Club في انتظارك.`).catch(() => {});
  return (await present(rows))[0];
}

export async function cancelBooking(user, id) {
  const rows = await rowsOf(id);
  if (rows[0].fixed_id) throw httpError('Fixed bookings are managed by the admin', 400);
  if (rows[0].user_id !== user.id) throw httpError('Booking not found', 404);
  if (!ACTIVE.includes(rows[0].status)) throw httpError(`Cannot cancel a ${rows[0].status} booking`, 400);
  if (rows[0].start_at < new Date()) throw httpError('Cannot cancel a booking that already started', 400);

  const wasConfirmed = rows[0].status === 'confirmed';
  await setStatus(rows, 'cancelled');
  if (wasConfirmed) {
    await notifyAdmins(`⚠️ لاعب ألغى حجز مؤكد #${id}\n${rows[0].player_name} - ${rows[0].player_phone}\n${when(rows[0])}`).catch(() => {});
  }
  return (await present(rows))[0];
}

export async function deleteBooking(id) {
  const rows = await rowsOf(id);
  if (rows[0].fixed_id && ACTIVE.includes(rows[0].status)) {
    throw httpError('Fixed bookings are managed from the fixed schedule page', 400);
  }
  await Booking.destroy({ where: { id: rows.map((r) => r.id) } });
}

export async function deleteBookings(scope) {
  return sequelize.transaction(async (t) => {
    if (scope === 'all') {
      // بنوقّف المواعيد الثابتة الأول عشان أيامها الجاية متتولدش تاني
      await FixedBooking.update({ is_active: false }, { where: { is_active: true }, transaction: t });
      return Booking.destroy({ where: {}, transaction: t });
    }
    const activeFixed = (await FixedBooking.findAll({ attributes: ['id'], where: { is_active: true }, transaction: t })).map((f) => f.id);
    return Booking.destroy({
      where: {
        status: { [Op.in]: ['cancelled', 'expired', 'rejected'] },
        // أيام جاية بتاعة ميعاد ثابت شغال بنسيبها عشان متتولدش تاني مؤكدة
        [Op.or]: [{ fixed_id: null }, { fixed_id: { [Op.notIn]: activeFixed.length ? activeFixed : [-1] } }, { start_at: { [Op.lte]: new Date() } }],
      },
      transaction: t,
    });
  });
}

export async function listMyBookings(user) {
  await refreshBookings();
  const me = await User.findByPk(user.id);
  const rows = await Booking.findAll({
    where: {
      [Op.or]: [
        { user_id: user.id, fixed_id: null, is_manual: false },
        { player_phone: me?.phone ?? '', [Op.or]: [{ fixed_id: { [Op.ne]: null } }, { is_manual: true }] },
      ],
    },
    order: [['start_at', 'DESC'], ['id', 'ASC']],
  });
  return present(rows);
}

export async function listAllBookings(query) {
  await refreshBookings();

  const where = {};
  if (query.status) where.status = query.status;
  const cairo = (v) => DateTime.fromISO(String(v), { zone: ZONE }).toJSDate();
  if (query.from) where.start_at = { ...where.start_at, [Op.gte]: cairo(query.from) };
  if (query.to) where.start_at = { ...where.start_at, [Op.lt]: cairo(query.to) };

  const rows = await Booking.findAll({ where, order: [['start_at', 'DESC'], ['id', 'ASC']], limit: 1000 });
  const list = await present(rows);
  return query.format ? list.filter((b) => b.format === String(query.format)) : list;
}

export async function getStats() {
  await refreshBookings();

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

  const monthEnd = monthStart.plus({ months: 1 });
  const month = confirmed.filter((b) => at(b) >= monthStart && at(b) < monthEnd);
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
