import request from 'supertest';
import { createApp } from '../app';
import { db } from '../db/knex';
import { resetDb } from '../test/resetDb';
import { authHeader } from '../test/authHelpers';
import { inDays, insertEvent, insertUser } from '../test/factories';

// One top-level afterAll per test file.
afterAll(() => db.destroy());

// PostgreSQL "integer" columns hold at most 2,147,483,647. Anything bigger used to reach the
// database and come back as a 500. These tests make sure the API refuses such numbers with a clear 400.
const MAX_INT = 2_147_483_647;
const TOO_BIG = [
    ['just over the limit', MAX_INT + 1],
    ['far over the limit', 3_000_000_000],
] as const;

const app = createApp();
beforeEach(resetDb);

describe('POST /api/events with numbers too big for the database', () => {
    const validEvent = {
        code: 'BIG-1', name: 'Big Show', venue: 'Hall', category: 'concert',
        startsAt: inDays(30), ticketPriceMinor: 49900, seatsAvailable: 100,
    };
    const create = (body: object) => request(app).post('/api/events').set('Authorization', authHeader('admin')).send(body);

    it.each(TOO_BIG)('rejects a ticket price that is %s', async (_label, price) => {
        const res = await create({ ...validEvent, ticketPriceMinor: price });

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(await db('events')).toHaveLength(0);
    });

    it.each(TOO_BIG)('rejects a seat count that is %s', async (_label, seats) => {
        const res = await create({ ...validEvent, seatsAvailable: seats });

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(await db('events')).toHaveLength(0);
    });

    // Guard against over-restricting: the largest value the database can store must still work.
    it('still accepts price and seats exactly at the limit', async () => {
        const res = await create({ ...validEvent, ticketPriceMinor: MAX_INT, seatsAvailable: MAX_INT });

        expect(res.status).toBe(201);
    });
});

describe('PUT /api/events/:id with a price too big for the database', () => {
    it.each(TOO_BIG)('rejects a ticket price that is %s and keeps the old price', async (_label, price) => {
        const eventId = await insertEvent({ ticket_price_minor: 10000 });

        const res = await request(app).put(`/api/events/${eventId}`).set('Authorization', authHeader('admin')).send({
            code: 'EV-1', name: 'Show', venue: 'Hall', category: 'concert',
            startsAt: inDays(10), ticketPriceMinor: price,
        });

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect((await db('events').where({ id: eventId }).first()).ticket_price_minor).toBe(10000);
    });
});

describe('GET /api/events/search with a price filter too big for the database', () => {
    it.each([['minPriceMinor'], ['maxPriceMinor']])('rejects %s above the limit', async (field) => {
        const res = await request(app).get('/api/events/search').query({ [field]: String(MAX_INT + 1) })
            .set('Authorization', authHeader('user'));

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
});

describe('POST /api/events/:id/book when the total price would not fit', () => {
    let userId: string;
    beforeEach(async () => { userId = await insertUser(); });

    const book = (eventId: string, tickets: number) =>
        request(app).post(`/api/events/${eventId}/book`).set('Authorization', authHeader('user', userId)).send({ tickets });

    it('rejects the booking with a 400 and leaves seats and bookings untouched', async () => {
        // 3 tickets x 1,000,000,000 paise = 3,000,000,000, which is more than an integer column can hold.
        const eventId = await insertEvent({ ticket_price_minor: 1_000_000_000, seats_available: 10 });

        const res = await book(eventId, 3);

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect((await db('events').where({ id: eventId }).first()).seats_available).toBe(10);
        expect(await db('bookings')).toHaveLength(0);
    });

    it('still books when the total is below the limit', async () => {
        const eventId = await insertEvent({ ticket_price_minor: 1_000_000_000, seats_available: 10 });

        const res = await book(eventId, 2);

        expect(res.status).toBe(201);
        expect(res.body.booking.totalPriceMinor).toBe(2_000_000_000);
    });
});