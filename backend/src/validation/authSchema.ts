import { z } from 'zod';

export const registerSchema = z.object({
    name: z.string().trim().min(1, 'Name is required'),
    // Normalise to lowercase so "A@x.com" and "a@x.com" are the same account.
    email: z.string().trim().toLowerCase().email('A valid email is required'),
    // bcrypt only uses the first 72 bytes, so longer passwords add no security.
    password: z.string().min(8, 'Password must be at least 8 characters')
        .max(72, 'Password must be at most 72 characters'),
});
// zod drops unknown fields by default, so a client-sent "role" never reaches our code.

export const loginSchema = z.object({
    email: z.string().trim().toLowerCase().email('A valid email is required'),
    password: z.string().min(1, 'Password is required'),
});