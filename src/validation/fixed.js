import { z } from 'zod';
import { dayOfWeek, idParams, isoDate, num, phone } from './common.js';
import { format } from './booking.js';

const playerName = z
  .string()
  .trim()
  .min(2, 'Name must be at least 2 characters')
  .max(100, 'Name is longer than 100 characters');

const startTime = z
  .string()
  .regex(/^([01]\d|2\d):[0-5]\d$/, 'Time must be in the format HH:mm like 20:30');

const durationMinutes = num((n) =>
  n
    .int()
    .min(60, 'Duration must be at least 60 minutes')
    .max(360, 'Duration is too long')
);

export const createFixedBody = z.object({
  player_name: playerName,
  player_phone: phone,
  format,
  day_of_week: dayOfWeek,
  start_time: startTime,
  duration_minutes: durationMinutes,
});

export const fixedDayParams = idParams.extend({ date: isoDate });
