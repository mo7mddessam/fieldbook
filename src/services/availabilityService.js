import { Op } from 'sequelize';
import { DateTime } from 'luxon';
import { Fields, FieldSchedule, FieldClosure, Booking } from '../models/index.js';
import { expireOldBookings } from './bookingService.js';

const ZONE = 'Africa/Cairo';

function httpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}


function timeOnDay(day, timeText) {
  const [hour, minute] = timeText.split(':').map(Number);
  return day.set({ hour, minute, second: 0, millisecond: 0 });
}


function toBusy(start, end, type, openAt, closeAt) {
  const s = DateTime.max(DateTime.fromJSDate(start, { zone: ZONE }), openAt);
  const e = DateTime.min(DateTime.fromJSDate(end, { zone: ZONE }), closeAt);
  return { start: s, end: e, type };
}


function calcFree(busy, openAt, closeAt) {
  const free = [];
  let cursor = openAt;
  for (const b of busy) {
    if (b.start > cursor) free.push({ start: cursor, end: b.start });
    if (b.end > cursor) cursor = b.end;
  }
  if (cursor < closeAt) free.push({ start: cursor, end: closeAt });

  return free;
}

function formatFree(list) {
  return list.map((x) => ({
    start: x.start.toFormat('HH:mm'),
    end: x.end.toFormat('HH:mm'),
  }));
}

function formatBusy(list) {
  return list.map((x) => ({
    start: x.start.toFormat('HH:mm'),
    end: x.end.toFormat('HH:mm'),
    type: x.type,
  }));
}

export async function getAvailability(fieldId, date) {
  const day = DateTime.fromISO(String(date), { zone: ZONE });
  if (!day.isValid) throw httpError('FORMAT OF THE DATE SHOULD BE YYYY-MM-DD', 400);

  const field = await Fields.findByPk(fieldId);
  if (!field) throw httpError('FIELD DOESNOT EXIST', 404);

  await expireOldBookings();

  const dayOfWeek = day.weekday % 7;
  const schedule = await FieldSchedule.findOne({
    where: { field_id: fieldId, day_of_week: dayOfWeek },
  });
  if (!schedule) {
    return { date: day.toISODate(), is_open: false, busy: [], free: [] };
  }

  const openAt = timeOnDay(day, schedule.open_time);
  const closeAt = timeOnDay(day, schedule.close_time);

  const overlap = { [Op.lt]: closeAt.toJSDate() };
  const bookings = await Booking.findAll({
    where: {
      field_id: fieldId,
      status: ['pending', 'confirmed'],
      start_at: overlap,
      end_at: { [Op.gt]: openAt.toJSDate() },
    },
  });
  const closures = await FieldClosure.findAll({
    where: {
      field_id: fieldId,
      start_at: overlap,
      end_at: { [Op.gt]: openAt.toJSDate() },
    },
  });

  const busy = [
    ...bookings.map((b) => toBusy(b.start_at, b.end_at, 'booked', openAt, closeAt)),
    ...closures.map((c) => toBusy(c.start_at, c.end_at, 'closed', openAt, closeAt)),
  ].sort((a, b) => a.start - b.start);

  const free = calcFree(busy, openAt, closeAt);

  return {
    date: day.toISODate(),
    is_open: true,
    open_time: openAt.toFormat('HH:mm'),
    close_time: closeAt.toFormat('HH:mm'),
    busy: formatBusy(busy),
    free: formatFree(free),
  }
};
