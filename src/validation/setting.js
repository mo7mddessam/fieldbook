import { z } from 'zod';
import { num } from './common.js';

const PHONE_PATTERN = /^(?:\+20|0020|0)?1[0125]\d{8}$/;

const optionalPhone = z
  .string()
  .trim()
  .transform((value) => value.replace(/[\s-]/g, ''))
  .refine(
    (value) => value === '' || PHONE_PATTERN.test(value),
    'Phone number is not valid, write it like 01012345678'
  )
  .transform((value) => {
    if (value === '') return '';
    return '0' + value.slice(-10);
  });

const depositValue = num((n) =>
  n
    .int('Deposit must be a whole number')
    .min(0, 'Deposit must be 0 or more')
    .max(100000, 'Deposit is too large')
);

export const depositBody = z
  .object({
    type: z.enum(['off', 'fixed', 'percent']),
    value: depositValue,
    required: z.boolean(),
    vodafone_cash: optionalPhone,
    instapay: z.string().trim().max(60, 'InstaPay is longer than 60 characters'),
    whatsapp: optionalPhone,
  })
  .superRefine((deposit, ctx) => {
    if (deposit.type === 'off') return;

    function addError(message) {
      ctx.addIssue({ code: 'custom', message });
    }

    if (deposit.value < 1) {
      addError('Deposit value is required');
    }

    if (deposit.type === 'percent' && deposit.value > 100) {
      addError('Deposit percent must be 100 or less');
    }

    if (!deposit.vodafone_cash && !deposit.instapay) {
      addError('Add a Vodafone Cash or InstaPay number');
    }

    if (!deposit.whatsapp) {
      addError('Owner WhatsApp number is required');
    }
  });

const limit = num((n) =>
  n
    .int('Limit must be a whole number')
    .min(0, 'Limit must be 0 or more')
    .max(50, 'Limit is too large')
);

const refundPolicy = z
  .string()
  .trim()
  .max(250, 'Refund policy is longer than 250 characters');

export const rulesBody = z.object({
  max_pending: limit,
  max_expired: limit,
  refund_policy: refundPolicy,
});
