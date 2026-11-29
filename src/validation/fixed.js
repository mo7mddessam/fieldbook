import { z } from 'zod';
import { dayOfWeek, idParams, isoDate, num, phone } from './common.js';
import { format } from './booking.js';

export const createFixedBody = z.object({
  player_name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100, 'Name is longer than 100 characters'),
  player_phone: phone,
  format,
  day_of_week: dayOfWeek,
  // من 24:00 لـ 29:30 = بعد نص الليل تبع نفس اليوم
  start_time: z.string().regex(/^([01]\d|2\d):[0-5]\d$/, 'Time must be in the format HH:mm like 20:30'),
  duration_minutes: num((n) => n.int().min(60, 'Duration must be at least 60 minutes').max(360, 'Duration is too long')),
});

export const fixedDayParams = idParams.extend({ date: isoDate });
