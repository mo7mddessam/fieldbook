import { z } from 'zod';
import { dayOfWeek, hhmm, idParams, isoDate, num, phone } from './common.js';
import { format } from './booking.js';

export const createFixedBody = z.object({
  player_name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100, 'Name is longer than 100 characters'),
  player_phone: phone,
  format,
  day_of_week: dayOfWeek,
  start_time: hhmm,
  duration_minutes: num((n) => n.int().min(60, 'Duration must be at least 60 minutes').max(360, 'Duration is too long')),
});

export const fixedDayParams = idParams.extend({ date: isoDate });
