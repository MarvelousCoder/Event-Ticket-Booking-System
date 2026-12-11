import { resetDb } from '../test/resetDb';
import { db } from './knex';

// A valid event row, so each test only changes the field it is about.
const validEvent = {
    code: 'EVT-1', name: 'Rock Night', venue: 'Arena', category: 'concert',
    starts_at: new Date('2030-01-01T18:00:00Z'),
    ticket_price_minor: 50000, seats_available: 10,
};

describe('database schema', () => {
    // afterEach(async () => { await db('events').del(); });
    afterEach(resetDb);
    afterAll(async () => { await db.destroy(); });

    it.each(['users', 'events', 'bookings'])('has a %s table', async (table) => {
        expect(await db.schema.hasTable(table)).toBe(true);
    });

    it('rejects an event with negative seats', async () => {
        await expect(db('events').insert({ ...validEvent, seats_available: -1 })).rejects.toThrow();
    });

    it('rejects two events with the same code', async () => {
        await db('events').insert(validEvent);
        await expect(db('events').insert(validEvent)).rejects.toThrow();
    });
});