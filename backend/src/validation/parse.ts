import { z } from 'zod';
import { ValidationError } from '../errors';

// Validate untrusted input; throw one clear error listing every problem.
export function parse<T>(schema: z.ZodType<T>, data: unknown): T {
    const result = schema.safeParse(data);
    if (!result.success) {
        const message = result.error.issues
            .map((issue) => `${issue.path.join('.') || 'body'}: ${issue.message}`)
            .join('; ');
        throw new ValidationError(message);
    }
    return result.data;
}