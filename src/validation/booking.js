import { z } from 'zod';
import { DateTime } from 'luxon';
import { isoDate, phone } from './common.js';

const ZONE = 'Africa/Cairo';
export const format = z.enum(['5', '7', '11'], { message: 'Format must be 5, 7 or 11' });

const isoDateTime = z
  .string()
  .trim()
  .min(1, 'Date and time are required')
  .refine((v) => DateTime.fromISO(v, { zone: ZONE }).isValid, 'Date format is not valid, use ISO like 2026-12-01T20:00:00+02:00');

const at = (v) => DateTime.fromISO(v, { zone: ZONE });

export const createBookingBody = z
  .object({
    format: z.preprocess((v) => (v === undefined || v === null ? v : String(v)), format),
    start_at: isoDateTime,
    end_at: isoDateTime,
    // لو العربون اختياري: اللاعب اختار يدفعه ولا لأ
    with_deposit: z.boolean().optional(),
  })
  .refine((v) => at(v.start_at) < at(v.end_at), { message: 'Start time must be before end time', path: ['end_at'] })
  .refine((v) => at(v.start_at).toMillis() > Date.now() - 5 * 60 * 1000, {
    message: 'You cannot book a time in the past',
    path: ['start_at'],
  });

export const depositPaidBody = z.object({ paid: z.boolean({ message: 'Paid must be true or false' }) });

export const availabilityQuery = z.object({ format, date: isoDate });

export const manualBookingBody = z
  .object({
    format: z.preprocess((v) => (v === undefined || v === null ? v : String(v)), format),
    start_at: isoDateTime,
    end_at: isoDateTime,
    player_name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100, 'Name is longer than 100 characters'),
    player_phone: phone,
    deposit_paid: z.boolean().optional(),
  })
  .refine((v) => at(v.start_at) < at(v.end_at), { message: 'Start time must be before end time', path: ['end_at'] });
