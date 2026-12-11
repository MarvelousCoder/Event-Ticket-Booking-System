// PostgreSQL reports "unique constraint violated" with error code 23505.
export function isUniqueViolation(error: unknown): boolean {
    return typeof error === 'object' && error !== null && (error as { code?: string }).code === '23505';
}