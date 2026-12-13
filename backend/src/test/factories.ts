import { db } from '../db/knex';

// An ISO timestamp this many days from now (negative = in the past).
export const inDays = (days: number): string =>
    new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

// Test data goes straight into the database, because the API rejects some of the cases we need
// (for example events in the past). Returns the new event's id.
export async function insertEvent(overrides: Record<string, unknown> = {}): Promise<string> {
    const [row] = await db('events')
        .insert({
            code: 'EV-1', name: 'Show', venue: 'Hall', category: 'concert',
            starts_at: inDays(10), ticket_price_minor: 10000, seats_available: 50,
            ...overrides,
        })
        .returning('id');
    return row.id as string;
}

// Returns the new user's id. Override the email when a test needs a second user.
export async function insertUser(overrides: Record<string, unknown> = {}): Promise<string> {
    const [row] = await db('users')
        .insert({
            name: 'Asha Rao', email: 'asha@example.com', password_hash: 'not-a-real-hash', role: 'user',
            ...overrides,
        })
        .returning('id');
    return row.id as string;
}

// Inserts a 2-ticket booking and returns its id. Creates a user unless one is given.
export async function insertBooking(
    eventId: string,
    status: 'confirmed' | 'cancelled',
    options: { userId?: string; bookedAt?: string } = {},
): Promise<string> {
    const userId = options.userId ?? (await insertUser());
    const [row] = await db('bookings')
        .insert({
            user_id: userId, event_id: eventId, tickets: 2,
            unit_price_minor: 10000, total_price_minor: 20000, status,
            cancelled_at: status === 'cancelled' ? new Date() : null,
            // Left out when not given, so the database default (now) applies.
            ...(options.bookedAt && { booked_at: options.bookedAt }),
        })
        .returning('id');
    return row.id as string;
}