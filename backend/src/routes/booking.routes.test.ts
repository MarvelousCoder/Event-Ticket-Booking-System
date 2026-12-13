import request from 'supertest';
import { createApp } from '../app';
import { db } from '../db/knex';
import { resetDb } from '../test/resetDb';
import { authHeader } from '../test/authHelpers';
import { inDays, insertBooking, insertEvent, insertUser } from '../test/factories';

// One top-level afterAll per test file.
afterAll(() => db.destroy());

const app = createApp();
const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

// A booking points at a real user row (foreign key), so every test starts with one.
let userId: string;
beforeEach(async () => {
    await resetDb();
    userId = await insertUser();
});

const seatsOf = async (eventId: string): Promise<number> =>
    (await db('events').where({ id: eventId }).first()).seats_available;

describe('POST /api/events/:id/book', () => {
    const book = (eventId: string, body: object, header = authHeader('user', userId)) =>
        request(app).post(`/api/events/${eventId}/book`).set('Authorization', header).send(body);

    // Every rejected request must leave no trace: same seats, no booking row.
    const expectNothingBooked = async (eventId: string, seats: number) => {
        expect(await seatsOf(eventId)).toBe(seats);
        expect(await db('bookings')).toHaveLength(0);
    };

    it('books tickets and returns the booking', async () => {
        const eventId = await insertEvent({ ticket_price_minor: 49900 });

        const res = await book(eventId, { tickets: 2 });

        expect(res.status).toBe(201);
        expect(res.body.booking).toEqual({
            id: expect.any(String),
            eventId,
            tickets: 2,
            unitPriceMinor: 49900,
            totalPriceMinor: 99800,
            status: 'confirmed',
            bookedAt: expect.any(String),
        });
    });

    it('reduces the seats and stores the booking against the caller', async () => {
        const eventId = await insertEvent({ seats_available: 50, ticket_price_minor: 49900 });

        const res = await book(eventId, { tickets: 3 });

        expect(res.status).toBe(201);
        expect(await seatsOf(eventId)).toBe(47);
        const row = await db('bookings').where({ id: res.body.booking.id }).first();
        expect(row).toMatchObject({
            user_id: userId, event_id: eventId, tickets: 3,
            unit_price_minor: 49900, total_price_minor: 149700, status: 'confirmed',
        });
    });

    it('allows booking exactly the seats that are left', async () => {
        const eventId = await insertEvent({ seats_available: 4 });

        const res = await book(eventId, { tickets: 4 });

        expect(res.status).toBe(201);
        expect(await seatsOf(eventId)).toBe(0);
    });

    it('lets the same user book the same event twice', async () => {
        const eventId = await insertEvent({ seats_available: 10 });

        expect((await book(eventId, { tickets: 1 })).status).toBe(201);
        expect((await book(eventId, { tickets: 2 })).status).toBe(201);
        expect(await seatsOf(eventId)).toBe(7);
    });

    it('keeps the old price on a booking after the event price changes', async () => {
        const eventId = await insertEvent({ ticket_price_minor: 10000 });
        const first = await book(eventId, { tickets: 2 });
        expect(first.status).toBe(201);

        await db('events').where({ id: eventId }).update({ ticket_price_minor: 25000 });
        const second = await book(eventId, { tickets: 2 });

        expect(second.body.booking.totalPriceMinor).toBe(50000);
        const oldRow = await db('bookings').where({ id: first.body.booking.id }).first();
        expect(oldRow.total_price_minor).toBe(20000);
    });

    it('answers 401 without a token and books nothing', async () => {
        const eventId = await insertEvent();

        const res = await request(app).post(`/api/events/${eventId}/book`).send({ tickets: 1 });

        expect(res.status).toBe(401);
        await expectNothingBooked(eventId, 50);
    });

    // The token is genuine but its user row is gone. The seats are taken before the insert fails,
    // so this also proves that both writes are rolled back together.
    it('answers 401 for a user that no longer exists and releases the seats', async () => {
        const eventId = await insertEvent();

        const res = await book(eventId, { tickets: 2 }, authHeader('user', UNKNOWN_ID));

        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe('INVALID_TOKEN');
        await expectNothingBooked(eventId, 50);
    });

    it.each([
        ['zero', { tickets: 0 }],
        ['negative', { tickets: -1 }],
        ['a fraction', { tickets: 1.5 }],
        ['a string', { tickets: '2' }],
        ['missing', {}],
        ['too big for the database', { tickets: 3_000_000_000 }],
    ])('rejects tickets that are %s', async (_label, body) => {
        const eventId = await insertEvent();

        const res = await book(eventId, body);

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        await expectNothingBooked(eventId, 50);
    });

    it('rejects a malformed event id', async () => {
        const res = await book('not-a-uuid', { tickets: 1 });

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('answers 404 for an unknown event', async () => {
        const res = await book(UNKNOWN_ID, { tickets: 1 });

        expect(res.status).toBe(404);
        expect(res.body.error.code).toBe('EVENT_NOT_FOUND');
    });

    it.each([
        ['more than the seats left', 3, 4],
        ['for a sold-out event', 0, 1],
    ])('rejects a request %s', async (_label, seats, tickets) => {
        const eventId = await insertEvent({ seats_available: seats });

        const res = await book(eventId, { tickets });

        expect(res.status).toBe(409);
        expect(res.body.error.code).toBe('SEATS_UNAVAILABLE');
        await expectNothingBooked(eventId, seats);
    });

    it('rejects booking an event that has already started', async () => {
        const eventId = await insertEvent({ starts_at: inDays(-1) });

        const res = await book(eventId, { tickets: 1 });

        expect(res.status).toBe(409);
        expect(res.body.error.code).toBe('EVENT_STARTED');
        await expectNothingBooked(eventId, 50);
    });

    it('never oversells when many requests arrive at once', async () => {
        const eventId = await insertEvent({ seats_available: 5 });

        const responses = await Promise.all(
            Array.from({ length: 10 }, () => book(eventId, { tickets: 1 })),
        );

        const statuses = responses.map((res) => res.status).sort();
        expect(statuses).toEqual([...Array(5).fill(201), ...Array(5).fill(409)]);
        expect(await seatsOf(eventId)).toBe(0);
        expect(await db('bookings')).toHaveLength(5);
    });
});

describe('GET /api/bookings/me', () => {
    const myBookings = () =>
        request(app).get('/api/bookings/me').set('Authorization', authHeader('user', userId));

    it('answers 401 without a token', async () => {
        const res = await request(app).get('/api/bookings/me');

        expect(res.status).toBe(401);
    });

    it('returns each booking with a summary of its event', async () => {
        const startsAt = inDays(10);
        const eventId = await insertEvent({ starts_at: startsAt });
        const bookingId = await insertBooking(eventId, 'confirmed', { userId });

        const res = await myBookings();

        expect(res.status).toBe(200);
        expect(res.body.bookings).toEqual([{
            id: bookingId,
            eventId,
            tickets: 2,
            unitPriceMinor: 10000,
            totalPriceMinor: 20000,
            status: 'confirmed',
            bookedAt: expect.any(String),
            cancellable: true,
            event: { id: eventId, code: 'EV-1', name: 'Show', venue: 'Hall', startsAt },
        }]);
    });

    it('returns only the caller\'s bookings, newest first', async () => {
        const eventId = await insertEvent();
        const older = await insertBooking(eventId, 'confirmed', { userId, bookedAt: inDays(-2) });
        const newer = await insertBooking(eventId, 'confirmed', { userId, bookedAt: inDays(-1) });
        const otherUserId = await insertUser({ email: 'ravi@example.com' });
        await insertBooking(eventId, 'confirmed', { userId: otherUserId });

        const res = await myBookings();

        expect(res.status).toBe(200);
        expect(res.body.bookings.map((b: { id: string }) => b.id)).toEqual([newer, older]);
    });

    it.each([
        ['a cancelled booking', 'cancelled' as const, 10],
        ['an event that has started', 'confirmed' as const, -1],
    ])('marks %s as not cancellable', async (_label, status, startsInDays) => {
        const eventId = await insertEvent({ starts_at: inDays(startsInDays) });
        await insertBooking(eventId, status, { userId });

        const res = await myBookings();

        expect(res.status).toBe(200);
        expect(res.body.bookings[0].cancellable).toBe(false);
    });
});


describe('POST /api/bookings/:id/cancel', () => {
    const cancel = (bookingId: string, header = authHeader('user', userId)) =>
        request(app).post(`/api/bookings/${bookingId}/cancel`).set('Authorization', header);

    // An event with 48 seats left, because this user's confirmed booking holds 2 of its 50.
    const bookedEvent = async (event: Record<string, unknown> = {}) => {
        const eventId = await insertEvent({ seats_available: 48, ...event });
        const bookingId = await insertBooking(eventId, 'confirmed', { userId });
        return { eventId, bookingId };
    };

    const rowOf = (bookingId: string) => db('bookings').where({ id: bookingId }).first();

    // A refused cancel must change nothing.
    const expectStillBooked = async (eventId: string, bookingId: string) => {
        expect((await rowOf(bookingId)).status).toBe('confirmed');
        expect(await seatsOf(eventId)).toBe(48);
    };

    it('cancels the booking and returns its tickets to the event', async () => {
        const { eventId, bookingId } = await bookedEvent();

        const res = await cancel(bookingId);

        expect(res.status).toBe(200);
        expect(res.body.booking).toMatchObject({ id: bookingId, eventId, tickets: 2, status: 'cancelled' });
        expect((await rowOf(bookingId)).cancelled_at).not.toBeNull();
        expect(await seatsOf(eventId)).toBe(50);
    });

    it('answers 401 without a token', async () => {
        const { eventId, bookingId } = await bookedEvent();

        const res = await request(app).post(`/api/bookings/${bookingId}/cancel`);

        expect(res.status).toBe(401);
        await expectStillBooked(eventId, bookingId);
    });

    // 404, not 403: someone else's booking id should not even be confirmed to exist.
    it.each(['user' as const, 'admin' as const])('hides the booking from another %s', async (role) => {
        const { eventId, bookingId } = await bookedEvent();
        const otherId = await insertUser({ email: 'ravi@example.com', role });

        const res = await cancel(bookingId, authHeader(role, otherId));

        expect(res.status).toBe(404);
        expect(res.body.error.code).toBe('BOOKING_NOT_FOUND');
        await expectStillBooked(eventId, bookingId);
    });

    it('answers 404 for an unknown booking', async () => {
        const res = await cancel(UNKNOWN_ID);

        expect(res.status).toBe(404);
        expect(res.body.error.code).toBe('BOOKING_NOT_FOUND');
    });

    it('rejects a malformed booking id', async () => {
        const res = await cancel('not-a-uuid');

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('refuses to cancel twice', async () => {
        const { eventId, bookingId } = await bookedEvent();
        expect((await cancel(bookingId)).status).toBe(200);

        const res = await cancel(bookingId);

        expect(res.status).toBe(409);
        expect(res.body.error.code).toBe('BOOKING_ALREADY_CANCELLED');
        expect(await seatsOf(eventId)).toBe(50);
    });

    it('refuses to cancel once the event has started', async () => {
        const { eventId, bookingId } = await bookedEvent({ starts_at: inDays(-1) });

        const res = await cancel(bookingId);

        expect(res.status).toBe(409);
        expect(res.body.error.code).toBe('EVENT_STARTED');
        await expectStillBooked(eventId, bookingId);
    });

    it('returns the seats only once when cancels arrive together', async () => {
        const { eventId, bookingId } = await bookedEvent();

        const responses = await Promise.all(Array.from({ length: 5 }, () => cancel(bookingId)));

        const statuses = responses.map((res) => res.status).sort();
        expect(statuses).toEqual([200, 409, 409, 409, 409]);
        expect(await seatsOf(eventId)).toBe(50);
    });
});