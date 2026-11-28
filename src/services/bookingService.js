import { Op } from 'sequelize';
import { DateTime } from 'luxon';
import { Fields, FieldSchedule, FieldClosure, Booking } from '../models/index.js';
import { getHoldMinutes } from './settingService.js';

const ZONE = 'Africa/Cairo';

function httpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

export async function expireOldBookings() {
  await Booking.update(
    { status: 'expired' },
    { where: { status: 'pending', expires_at: { [Op.lt]: new Date() } } }
  );
}

export async function createBooking(user, data) {
  await expireOldBookings();

  // 1) Field
  const field = await Fields.findByPk(data.field_id);
  if (!field || !field.is_active) throw httpError('Field is not available', 404);

  // 2) Time
  const start = DateTime.fromISO(String(data.start_at), { zone: ZONE });
  const end = DateTime.fromISO(String(data.end_at), { zone: ZONE });
  if (!start.isValid || !end.isValid || start >= end) throw httpError('Invalid time', 400);
  if (start < DateTime.now()) throw httpError('Cannot book in the past', 400);
  if (!start.hasSame(end, 'day')) throw httpError('Booking must be within a single day', 400);

  // 3) Working hours
  const schedule = await FieldSchedule.findOne({
    where: { field_id: field.id, day_of_week: start.weekday % 7 },
  });
  if (!schedule) throw httpError('Field is closed on this day', 400);

  const [oh, om] = schedule.open_time.split(':').map(Number);
  const [ch, cm] = schedule.close_time.split(':').map(Number);
  const openAt = start.set({ hour: oh, minute: om, second: 0, millisecond: 0 });
  const closeAt = start.set({ hour: ch, minute: cm, second: 0, millisecond: 0 });
  if (start < openAt || end > closeAt) throw httpError('Time is outside working hours', 400);

  // 4) Closures
  const closure = await FieldClosure.findOne({
    where: {
      field_id: field.id,
      start_at: { [Op.lt]: end.toJSDate() },
      end_at: { [Op.gt]: start.toJSDate() },
    },
  });
  if (closure) throw httpError('Field is closed at this time', 400);

  // 5) Price and hold duration
  const hours = end.diff(start, 'hours').hours;
  const holdMinutes = await getHoldMinutes();

  // 6) Save
  try {
    return await Booking.create({
      field_id: field.id,
      user_id: user.id,
      player_name: user.name,
      player_phone: user.phone,
      start_at: start.toJSDate(),
      end_at: end.toJSDate(),
      total_price: Number(field.price_per_hour) * hours,
      status: 'pending',
      expires_at: DateTime.now().plus({ minutes: holdMinutes }).toJSDate(),
    });
  } catch (err) {
    if (err.original?.code === '23P01') throw httpError('This time slot is already booked', 409);
    throw err;
  }
}
async function findBooking(id) {
  const booking = await Booking.findByPk(id);
  if (!booking) throw httpError('Booking not found', 404);
  return booking;
}

export async function confirmBooking(id) {
  await expireOldBookings();
  const booking = await findBooking(id);
  if (booking.status !== 'pending') throw httpError(`Cannot confirm a ${booking.status} booking`, 400);

  booking.status = 'confirmed';
  await booking.save();
  return booking;
}

export async function rejectBooking(id) {
  await expireOldBookings();
  const booking = await findBooking(id);
  if (booking.status !== 'pending') throw httpError(`Cannot reject a ${booking.status} booking`, 400);

  booking.status = 'rejected';
  await booking.save();
  return booking;
}

export async function cancelBooking(user, id) {
  const booking = await findBooking(id);
  if (booking.user_id !== user.id) throw httpError('Booking not found', 404);
  if (!['pending', 'confirmed'].includes(booking.status)) {
    throw httpError(`Cannot cancel a ${booking.status} booking`, 400);
  }

  booking.status = 'cancelled';
  await booking.save();
  return booking;
}
export async function listMyBookings(user) {
  await expireOldBookings();
  return Booking.findAll({
    where: { user_id: user.id },
    order: [['start_at', 'DESC']],
  });
}

export async function listAllBookings(query) {
  await expireOldBookings();

  const where = {};
  if (query.field_id) where.field_id = query.field_id;
  if (query.status) where.status = query.status;

  return Booking.findAll({ where, order: [['start_at', 'DESC']] });
}
