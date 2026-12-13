import request from 'supertest';
import { createApp } from '../app';
import { db } from '../db/knex';
import { resetDb } from '../test/resetDb';
import { authHeader } from '../test/authHelpers';
import { insertEvent } from '../test/factories';

// One top-level afterAll per test file.
afterAll(() => db.destroy());

describe('POST /api/events/:id/add-seats', () => {
    const app = createApp();
    const addSeats = (eventId: string, body: object, header = authHeader('admin')) =>
        request(app).post(`/api/events/${eventId}/add-seats`).set('Authorization', header).send(body);

    const seatsOf = async (eventId: string): Promise<number> =>
        (await db('events').where({ id: eventId }).first()).seats_available;

    beforeEach(resetDb);

    it('adds the seats and returns the updated event', async () => {
        const eventId = await insertEvent({ seats_available: 10 });

        const res = await addSeats(eventId, { seats: 50 });

        expect(res.status).toBe(200);
        expect(res.body.event).toMatchObject({ id: eventId, seatsAvailable: 60 });
        expect(await seatsOf(eventId)).toBe(60);
    });

    it('does not lose seats when additions arrive together', async () => {
        const eventId = await insertEvent({ seats_available: 0 });

        const responses = await Promise.all(Array.from({ length: 5 }, () => addSeats(eventId, { seats: 10 })));

        expect(responses.map((res) => res.status)).toEqual(Array(5).fill(200));
        expect(await seatsOf(eventId)).toBe(50);
    });

    it.each([
        ['without a token', null, 401],
        ['for a regular user', 'user' as const, 403],
    ])('is refused %s', async (_label, role, status) => {
        const eventId = await insertEvent();
        const call = request(app).post(`/api/events/${eventId}/add-seats`);
        if (role) call.set('Authorization', authHeader(role));

        const res = await call.send({ seats: 5 });

        expect(res.status).toBe(status);
        expect(await seatsOf(eventId)).toBe(50);
    });

    it.each([
        ['zero', { seats: 0 }],
        ['negative', { seats: -5 }],
        ['a fraction', { seats: 2.5 }],
        ['a string', { seats: '5' }],
        ['missing', {}],
        ['too big for the database', { seats: 3_000_000_000 }],
        ['pushing the total past the database limit', { seats: 2_147_483_647 }],
    ])('rejects seats that are %s', async (_label, body) => {
        const eventId = await insertEvent();

        const res = await addSeats(eventId, body);

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(await seatsOf(eventId)).toBe(50);
    });

    it('rejects a malformed event id', async () => {
        const res = await addSeats('not-a-uuid', { seats: 5 });

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('answers 404 for an unknown event', async () => {
        const res = await addSeats('00000000-0000-4000-8000-000000000000', { seats: 5 });

        expect(res.status).toBe(404);
        expect(res.body.error.code).toBe('EVENT_NOT_FOUND');
    });
});