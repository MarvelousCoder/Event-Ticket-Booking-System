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

// Creates a user and a booking for the event.
export async function insertBooking(eventId: string, status: 'confirmed' | 'cancelled'): Promise<void> {
    const [user] = await db('users')
        .insert({ name: 'Asha Rao', email: 'asha@example.com', password_hash: 'not-a-real-hash', role: 'user' })
        .returning('id');
    await db('bookings').insert({
        user_id: user.id, event_id: eventId, tickets: 2,
        unit_price_minor: 10000, total_price_minor: 20000, status,
        cancelled_at: status === 'cancelled' ? new Date() : null,
    });
}