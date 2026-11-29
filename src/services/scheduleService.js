import { DateTime } from 'luxon';
import { Fields, FieldSchedule, FieldClosure } from '../models/index.js';

// أي تاريخ من غير توقيت بيتفهم بتوقيت القاهرة
const cairo = (v) => DateTime.fromISO(String(v), { zone: 'Africa/Cairo' }).toJSDate();

function httpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

async function checkFieldExists(fieldId) {
  const field = await Fields.findByPk(fieldId);
  if (!field) throw httpError('field doesnot exist', 404);
}

function checkDay(day) {
  const valid = Number.isInteger(day.day_of_week) && day.day_of_week >= 0 && day.day_of_week <= 6;
  if (!valid) throw httpError('day_of_week should be from 0 to 6', 400);

  // القفل ممكن يبقى بعد نص الليل (لحد 6 الصبح)
  const open = String(day.open_time || '').slice(0, 5);
  const close = String(day.close_time || '').slice(0, 5);
  if (!open || !close || open === close || (close < open && close > '06:00')) {
    throw httpError('open_time should be before close_time', 400);
  }
}

function checkClosureDates(start, end) {
  if (isNaN(start) || isNaN(end)) throw httpError('unvalid date bro', 400);
  if (start >= end) throw httpError('start_at should be before end_at', 400);
}

export async function setSchedule(fieldId, days) {
  await checkFieldExists(fieldId);
  days.forEach(checkDay);

  await FieldSchedule.destroy({ where: { field_id: fieldId } });
  return FieldSchedule.bulkCreate(days.map((d) => ({ ...d, field_id: fieldId })));
}

export async function getSchedule(fieldId) {
  await checkFieldExists(fieldId);
  return FieldSchedule.findAll({ where: { field_id: fieldId }, order: [['day_of_week', 'ASC']] });
}


export async function createClosure(fieldId, data) {
  await checkFieldExists(fieldId);

  const start = cairo(data.start_at);
  const end = cairo(data.end_at);
  checkClosureDates(start, end);

  return FieldClosure.create({ field_id: fieldId, start_at: start, end_at: end, reason: data.reason });
}

export async function listClosures(fieldId) {
  await checkFieldExists(fieldId);
  return FieldClosure.findAll({ where: { field_id: fieldId }, order: [['start_at', 'ASC']] });
}

export async function deleteClosure(fieldId, closureId) {
  const closure = await FieldClosure.findOne({ where: { id: closureId, field_id: fieldId } });
  if (!closure) throw httpError('the closure doesnot exist', 404);
  await closure.destroy();
}
