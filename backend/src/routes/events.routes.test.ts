import request from 'supertest';
import { createApp } from '../app';
import { db } from '../db/knex';
import { resetDb } from '../test/resetDb';
import { authHeader } from '../test/authHelpers';

// One top-level afterAll per test file.
afterAll(() => db.destroy());

const inDays = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

describe('POST /api/events', () => {
    const app = createApp();
    const validEvent = {
        code: 'ROCK-2027',
        name: 'Rock Night',
        venue: 'Blue Hall, Mumbai',
        category: 'concert',
        startsAt: inDays(30),
        ticketPriceMinor: 49900,   // Rs 499.00 in paise
        seatsAvailable: 100,
    };
    const create = (body: unknown, header = authHeader('admin')) =>
        request(app).post('/api/events').set('Authorization', header).send(body as object);

    beforeEach(resetDb);

    it('lets an admin create an event and returns it', async () => {
        const res = await create(validEvent);

        expect(res.status).toBe(201);
        expect(res.body.event).toEqual({
            id: expect.any(String),
            code: 'ROCK-2027',
            name: 'Rock Night',
            venue: 'Blue Hall, Mumbai',
            category: 'concert',
            startsAt: new Date(validEvent.startsAt).toISOString(),
            ticketPriceMinor: 49900,
            seatsAvailable: 100,
        });
    });

    it('persists the event in the database', async () => {
        await create(validEvent);

        const row = await db('events').where({ code: 'ROCK-2027' }).first();
        expect(row.ticket_price_minor).toBe(49900);
        expect(row.seats_available).toBe(100);
    });

    it('normalises the event code to trimmed upper case', async () => {
        const res = await create({ ...validEvent, code: '  rock-2027 ' });

        expect(res.status).toBe(201);
        expect(res.body.event.code).toBe('ROCK-2027');
    });

    it('answers 401 without a token', async () => {
        const res = await request(app).post('/api/events').send(validEvent);

        expect(res.status).toBe(401);
    });

    it('answers 403 for a regular user and creates nothing', async () => {
        const res = await create(validEvent, authHeader('user'));

        expect(res.status).toBe(403);
        expect(await db('events')).toHaveLength(0);
    });

    it.each([
        ['a missing code', { ...validEvent, code: '' }],
        ['a missing name', { ...validEvent, name: '' }],
        ['a missing venue', { ...validEvent, venue: '' }],
        ['an unknown category', { ...validEvent, category: 'festival' }],
        ['an invalid date', { ...validEvent, startsAt: 'next friday' }],
        ['a date in the past', { ...validEvent, startsAt: inDays(-1) }],
        ['a negative price', { ...validEvent, ticketPriceMinor: -1 }],
        ['a fractional price', { ...validEvent, ticketPriceMinor: 499.5 }],
        ['negative seats', { ...validEvent, seatsAvailable: -5 }],
        ['fractional seats', { ...validEvent, seatsAvailable: 10.5 }],
        ['no body at all', undefined],
    ])('rejects %s with 400 and creates nothing', async (_label, body) => {
        const res = await create(body);

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(await db('events')).toHaveLength(0);
    });

    it('rejects a duplicate event code with 409 EVENT_CODE_EXISTS', async () => {
        await create(validEvent);
        const res = await create({ ...validEvent, name: 'Another show' });

        expect(res.status).toBe(409);
        expect(res.body.error.code).toBe('EVENT_CODE_EXISTS');
        expect(await db('events')).toHaveLength(1);
    });

    it('treats codes that differ only by case as duplicates', async () => {
        await create(validEvent);
        const res = await create({ ...validEvent, code: 'rock-2027' });

        expect(res.status).toBe(409);
    });

    it('ignores a client-sent id', async () => {
        const res = await create({ ...validEvent, id: '00000000-0000-4000-8000-000000000000' });

        expect(res.status).toBe(201);
        expect(res.body.event.id).not.toBe('00000000-0000-4000-8000-000000000000');
    });
});

describe('GET /api/events', () => {
    const app = createApp();
    // Pass null to send no Authorization header at all. (undefined would trigger the default value.)
    const list = (header: string | null = authHeader('user')) => {
        const req = request(app).get('/api/events');
        return header === null ? req : req.set('Authorization', header);
    };

    // Inserts straight into the database: the API rejects past dates, so it cannot create every case we need.
    const insertEvent = (overrides: Record<string, unknown> = {}) =>
        db('events').insert({
            code: 'EV-1', name: 'Show', venue: 'Hall', category: 'concert',
            starts_at: inDays(10), ticket_price_minor: 10000, seats_available: 50,
            ...overrides,
        });

    beforeEach(resetDb);

    it('answers 401 without a token', async () => {
        const res = await list(null);

        expect(res.status).toBe(401);
    });

    it('returns an empty list when there are no events', async () => {
        const res = await list();

        expect(res.status).toBe(200);
        expect(res.body).toEqual({ events: [] });
    });

    it('lets both regular users and admins list events', async () => {
        await insertEvent();

        expect((await list(authHeader('user'))).status).toBe(200);
        expect((await list(authHeader('admin'))).status).toBe(200);
    });

    it('returns events in the same shape as creating one', async () => {
        const startsAt = inDays(10);
        await insertEvent({ code: 'ROCK-1', name: 'Rock Night', venue: 'Blue Hall', starts_at: startsAt });

        const res = await list();

        expect(res.body.events).toEqual([{
            id: expect.any(String),
            code: 'ROCK-1',
            name: 'Rock Night',
            venue: 'Blue Hall',
            category: 'concert',
            startsAt: new Date(startsAt).toISOString(),
            ticketPriceMinor: 10000,
            seatsAvailable: 50,
        }]);
    });

    it('hides events that have already started', async () => {
        await insertEvent({ code: 'PAST', starts_at: inDays(-1) });
        await insertEvent({ code: 'FUTURE', starts_at: inDays(1) });

        const res = await list();

        expect(res.body.events.map((e: { code: string }) => e.code)).toEqual(['FUTURE']);
    });

    it('orders events soonest first, regardless of insertion order', async () => {
        await insertEvent({ code: 'LATER', starts_at: inDays(20) });
        await insertEvent({ code: 'SOONEST', starts_at: inDays(5) });
        await insertEvent({ code: 'MIDDLE', starts_at: inDays(10) });

        const res = await list();

        expect(res.body.events.map((e: { code: string }) => e.code)).toEqual(['SOONEST', 'MIDDLE', 'LATER']);
    });

    it('still lists sold-out events so the UI can show them as sold out', async () => {
        await insertEvent({ code: 'SOLD-OUT', seats_available: 0 });

        const res = await list();

        expect(res.body.events).toHaveLength(1);
        expect(res.body.events[0].seatsAvailable).toBe(0);
    });
});