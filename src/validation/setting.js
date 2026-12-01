import { z } from 'zod';
import { num } from './common.js';

// فاضي أو رقم موبايل مصري
const optionalPhone = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, ''))
  .refine((v) => v === '' || /^(?:\+20|0020|0)?1[0125]\d{8}$/.test(v), 'Phone number is not valid, write it like 01012345678')
  .transform((v) => (v ? '0' + v.slice(-10) : ''));

export const depositBody = z
  .object({
    type: z.enum(['off', 'fixed', 'percent']),
    value: num((n) => n.int('Deposit must be a whole number').min(0, 'Deposit must be 0 or more').max(100000, 'Deposit is too large')),
    required: z.boolean(),
    vodafone_cash: optionalPhone,
    instapay: z.string().trim().max(60, 'InstaPay is longer than 60 characters'),
    whatsapp: optionalPhone,
  })
  .superRefine((d, ctx) => {
    if (d.type === 'off') return;
    const fail = (message) => ctx.addIssue({ code: 'custom', message });
    if (d.value < 1) fail('Deposit value is required');
    if (d.type === 'percent' && d.value > 100) fail('Deposit percent must be 100 or less');
    if (!d.vodafone_cash && !d.instapay) fail('Add a Vodafone Cash or InstaPay number');
    if (!d.whatsapp) fail('Owner WhatsApp number is required');
  });

const limit = num((n) => n.int('Limit must be a whole number').min(0, 'Limit must be 0 or more').max(50, 'Limit is too large'));

export const rulesBody = z.object({
  max_pending: limit,
  max_expired: limit,
  refund_policy: z.string().trim().max(250, 'Refund policy is longer than 250 characters'),
});
