// PostgreSQL reports "unique constraint violated" with error code 23505.
export function isUniqueViolation(error: unknown): boolean {
    return hasPgCode(error, '23505');
}

// PostgreSQL reports "foreign key constraint violated" with error code 23503.
// For events this means "a booking still points at this event".
export function isForeignKeyViolation(error: unknown): boolean {
    return hasPgCode(error, '23503');
}

function hasPgCode(error: unknown, code: string): boolean {
    return typeof error === 'object' && error !== null && (error as { code?: string }).code === code;
}