import { z } from 'zod';

export const LABELS = {
  name: 'Name',
  phone: 'Phone number',
  password: 'Password',
  field_id: 'Field id',
  start_at: 'Start time',
  end_at: 'End time',
  date: 'Date',
  format: 'Format',
  code: 'Code',
  new_password: 'New password',
  price_per_hour: 'Price per hour',
  day_of_week: 'Day',
  open_time: 'Open time',
  close_time: 'Close time',
};

const TYPE_WORDS = {
  string: 'text',
  number: 'a whole number',
  integer: 'a whole number',
  boolean: 'true or false',
  date: 'a date',
  object: 'an object',
  array: 'a list',
};

const ZOD_DEFAULT = /^(invalid|required|expected|too (small|big)|string must|number must|array must|unrecognized key)|received/i;

function labelOf(path) {
  const key = path && path.length ? path[path.length - 1] : '';
  return LABELS[key] || String(key);
}

export function englishIssue(issue) {
  const label = labelOf(issue.path);
  const message = issue.message || '';

  if (message && !ZOD_DEFAULT.test(message)) return message;

  if (issue.code === 'invalid_type') {
    const text = message.toLowerCase();
    if (text.includes('nan')) return label + ' must be a whole number';
    if (text.includes('received undefined') || text.includes('received null') || text.includes('required')) {
      return label + ' is required';
    }
    return label + ' must be ' + (TYPE_WORDS[issue.expected] || 'a valid value');
  }

  switch (issue.code) {
    case 'too_small':
      return issue.type === 'string'
        ? label + ' must be at least ' + issue.minimum + ' characters'
        : label + ' must be ' + issue.minimum + ' or more';
    case 'too_big':
      return label + ' is larger than allowed (max ' + issue.maximum + ')';
    case 'invalid_string':
    case 'invalid_format':
      return label + ' format is not valid';
    case 'invalid_enum_value':
    case 'invalid_value':
      return label + ' is not one of the allowed values';
    case 'invalid_date':
      return label + ' is not a valid date';
    case 'unrecognized_keys':
      return 'Fields not allowed: ' + (issue.keys || []).join(', ');
    default:
      return message || label + ' is not valid';
  }
}

export function num(build) {
  return z.preprocess((value) => {
    if (value === undefined || value === null) return undefined;
    if (typeof value === 'string') {
      const text = value.trim();
      if (text === '') return undefined;
      const parsed = Number(text);
      return Number.isNaN(parsed) ? value : parsed;
    }
    return value;
  }, build ? build(z.number()) : z.number());
}

export const positiveId = num((n) => n.int('Must be a whole number').positive('Must be a number greater than zero'));
export const idParams = z.object({ id: positiveId });

export const isoDateTime = z
  .string()
  .trim()
  .min(1, 'Date and time are required')
  .refine((v) => !Number.isNaN(Date.parse(v)), 'Date format is not valid, use ISO like 2026-12-01T20:00:00')
  .transform((v) => new Date(v));

export const isoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in the format YYYY-MM-DD')
  .refine((v) => !Number.isNaN(Date.parse(v)), 'Date does not exist');

export const hhmm = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be in the format HH:mm like 20:30');

export const dayOfWeek = num((n) =>
  n.int('Day must be a whole number from 0 to 6').min(0, 'Day must be from 0 to 6').max(6, 'Day must be from 0 to 6')
);

export const phone = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, ''))
  .refine((v) => /^(?:\+20|0020|0)?1[0125]\d{8}$/.test(v), 'Phone number is not valid, write it like 01012345678')
  .transform((v) => '0' + v.slice(-10));
