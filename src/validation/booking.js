import { z } from 'zod';
import { isoDateTime, num } from './common.js';

export const createBookingBody = z
  .object({
    field_id: num((n) => n.int('Field id must be a whole number').positive('Field id is required')),
    start_at: isoDateTime,
    end_at: isoDateTime,
  })
  .refine((v) => v.start_at < v.end_at, {
    message: 'Start time must be before end time',
    path: ['end_at'],
  })
  .refine((v) => v.start_at.getTime() > Date.now() - 5 * 60 * 1000, {
    message: 'You cannot book a time in the past',
    path: ['start_at'],
  });
