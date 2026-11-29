import { Op } from 'sequelize';
import { DateTime } from 'luxon';
import { Fields, FieldSchedule, FieldClosure, Booking } from '../models/index.js';
import { refreshBookings } from './bookingService.js';
import { fieldsForFormat } from './fieldService.js';
import { atMinutes, openMinutes } from './bookingRules.js';

const ZONE = 'Africa/Cairo';

function httpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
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

const formatFree = (list, hhmm) => list.map((x) => ({ start: hhmm(x.start), end: hhmm(x.end) }));
const formatBusy = (list, hhmm) => list.map((x) => ({ start: hhmm(x.start), end: hhmm(x.end), type: x.type }));

// الحساب الأساسي: بيشتغل على ملعب واحد أو أكتر (الـ 11 = الاتنين مع بعض)
async function compute(fieldIds, date) {
  const day = DateTime.fromISO(String(date), { zone: ZONE });
  if (!day.isValid) throw httpError('FORMAT OF THE DATE SHOULD BE YYYY-MM-DD', 400);

  await refreshBookings();

  // اللي بعد نص الليل بيتكتب 24:00 و 25:00 ... عشان يفضل تبع نفس اليوم
  const hhmm = (t) => {
    const days = Math.round(t.startOf('day').diff(day.startOf('day'), 'days').days);
    return `${String(days * 24 + t.hour).padStart(2, '0')}:${String(t.minute).padStart(2, '0')}`;
  };

  const closedDay = { date: day.toISODate(), is_open: false, busy: [], free: [] };

  const schedules = await FieldSchedule.findAll({
    where: { field_id: fieldIds, day_of_week: day.weekday % 7 },
  });
  if (schedules.length < fieldIds.length) return closedDay;

  const openAt = DateTime.max(...schedules.map((s) => atMinutes(day, openMinutes(s).open)));
  const closeAt = DateTime.min(...schedules.map((s) => atMinutes(day, openMinutes(s).close)));
  if (openAt >= closeAt) return closedDay;

  const range = {
    field_id: fieldIds,
    start_at: { [Op.lt]: closeAt.toJSDate() },
    end_at: { [Op.gt]: openAt.toJSDate() },
  };
  const bookings = await Booking.findAll({ where: { ...range, status: ['pending', 'confirmed'] } });
  const closures = await FieldClosure.findAll({ where: range });

  const busy = [
    ...bookings.map((b) => toBusy(b.start_at, b.end_at, 'booked', openAt, closeAt)),
    ...closures.map((c) => toBusy(c.start_at, c.end_at, 'closed', openAt, closeAt)),
  ].sort((a, b) => a.start - b.start);

  return {
    date: day.toISODate(),
    is_open: true,
    open_time: hhmm(openAt),
    close_time: hhmm(closeAt),
    busy: formatBusy(busy, hhmm),
    free: formatFree(calcFree(busy, openAt, closeAt), hhmm),
  };
}

export async function getAvailability(fieldId, date) {
  const field = await Fields.findByPk(fieldId);
  if (!field) throw httpError('FIELD DOESNOT EXIST', 404);
  return compute([field.id], date);
}

export async function getAvailabilityByFormat(format, date) {
  const fields = await fieldsForFormat(format);
  return { format, ...(await compute(fields.map((f) => f.id), date)) };
}
