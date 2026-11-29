import { z } from 'zod';
import { phone } from './common.js';

const name = z.string().trim().min(2, 'Name must be at least 2 characters').max(100, 'Name is longer than 100 characters');

const newPassword = z
  .string()
  .min(6, 'Password must be at least 6 characters')
  .max(72, 'Password is longer than 72 characters');

export const registerBody = z.object({
  name,
  phone,
  password: newPassword,
});

export const loginBody = z.object({
  phone,
  password: z.string().min(1, 'Password is required'),
});

export const forgotBody = z.object({ phone });

export const resetBody = z.object({
  phone,
  code: z.string().trim().regex(/^\d{6}$/, 'Code must be 6 digits'),
  new_password: newPassword,
});

export const updateMeBody = z
  .object({
    name: name.optional(),
    password: newPassword.optional(),
    current_password: z.string().optional(),
  })
  .refine((v) => !v.password || v.current_password, { message: 'Current password is required', path: ['current_password'] });
