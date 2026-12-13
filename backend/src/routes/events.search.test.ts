import request from 'supertest';
import { createApp } from '../app';
import { db } from '../db/knex';
import { resetDb } from '../test/resetDb';
import { authHeader } from '../test/authHelpers';
import { inDays, insertEvent } from '../test/factories';

// One top-level afterAll per test file.
afterAll(() => db.destroy());

describe('GET /api/events/search', () => {
    const app = createApp();

    // Pass null to send no Authorization header at all. (undefined would trigger the default value.)
    const search = (query: Record<string, string> = {}, header: string | null = authHeader('user')) => {
        const req = request(app).get('/api/events/search').query(query);
        return header === null ? req : req.set('Authorization', header);
    };
    const codesOf = (res: { body: { events: { code: string }[] } }) => res.body.events.map((e) => e.code);

    beforeEach(resetDb);

    it('answers 401 without a token', async () => {
        const res = await search({}, null);

        expect(res.status).toBe(401);
    });

    it('returns every upcoming event, soonest first, when no filter is given', async () => {
        await insertEvent({ code: 'LATER', starts_at: inDays(20) });
        await insertEvent({ code: 'SOONER', starts_at: inDays(5) });

        const res = await search();

        expect(res.status).toBe(200);
        expect(codesOf(res)).toEqual(['SOONER', 'LATER']);
    });

    it('never returns events that have already started', async () => {
        await insertEvent({ code: 'PAST', starts_at: inDays(-2) });
        await insertEvent({ code: 'FUTURE', starts_at: inDays(2) });

        const res = await search();

        expect(codesOf(res)).toEqual(['FUTURE']);
    });

    it('returns events in the same shape as the list endpoint', async () => {
        const startsAt = inDays(10);
        await insertEvent({ code: 'ROCK-1', name: 'Rock Night', venue: 'Blue Hall', starts_at: startsAt });

        const res = await search();

        expect(res.body.events).toEqual([{
            id: expect.any(String), code: 'ROCK-1', name: 'Rock Night', venue: 'Blue Hall',
            category: 'concert', startsAt: new Date(startsAt).toISOString(),
            ticketPriceMinor: 10000, seatsAvailable: 50,
        }]);
    });

    it('matches the name as a case-insensitive partial', async () => {
        await insertEvent({ code: 'A', name: 'Rock Night' });
        await insertEvent({ code: 'B', name: 'Classic ROCK Fest' });
        await insertEvent({ code: 'C', name: 'Jazz Evening' });

        const res = await search({ name: 'rock' });

        expect(codesOf(res).sort()).toEqual(['A', 'B']);
    });

    it('matches the venue as a case-insensitive partial', async () => {
        await insertEvent({ code: 'A', venue: 'Blue Hall, Mumbai' });
        await insertEvent({ code: 'B', venue: 'Green Park, Pune' });

        const res = await search({ venue: 'MUMBAI' });

        expect(codesOf(res)).toEqual(['A']);
    });

    it('filters by exact category', async () => {
        await insertEvent({ code: 'A', category: 'concert' });
        await insertEvent({ code: 'B', category: 'sports' });

        const res = await search({ category: 'sports' });

        expect(codesOf(res)).toEqual(['B']);
    });

    it('filters by a date range, inclusive at both ends', async () => {
        const boundary = inDays(10);
        await insertEvent({ code: 'EARLY', starts_at: inDays(5) });
        await insertEvent({ code: 'EDGE', starts_at: boundary });
        await insertEvent({ code: 'LATE', starts_at: inDays(20) });

        const res = await search({ from: boundary, to: boundary });

        expect(codesOf(res)).toEqual(['EDGE']);
    });

    it.each([
        ['only a start date', { from: inDays(8) }, ['MID', 'LATE']],
        ['only an end date', { to: inDays(15) }, ['EARLY', 'MID']],
    ])('accepts %s', async (_label, query, expected) => {
        await insertEvent({ code: 'EARLY', starts_at: inDays(5) });
        await insertEvent({ code: 'MID', starts_at: inDays(10) });
        await insertEvent({ code: 'LATE', starts_at: inDays(20) });

        const res = await search(query);

        expect(codesOf(res)).toEqual(expected);
    });

    it('filters by a price range in paise, inclusive at both ends', async () => {
        await insertEvent({ code: 'CHEAP', ticket_price_minor: 10000 });
        await insertEvent({ code: 'MID', ticket_price_minor: 50000 });
        await insertEvent({ code: 'PRICEY', ticket_price_minor: 90000 });

        const res = await search({ minPriceMinor: '10000', maxPriceMinor: '50000' });

        expect(codesOf(res).sort()).toEqual(['CHEAP', 'MID']);
    });

    it.each([
        ['only a minimum price', { minPriceMinor: '50000' }, ['MID', 'PRICEY']],
        ['only a maximum price', { maxPriceMinor: '50000' }, ['CHEAP', 'MID']],
    ])('accepts %s', async (_label, query, expected) => {
        await insertEvent({ code: 'CHEAP', ticket_price_minor: 10000, starts_at: inDays(1) });
        await insertEvent({ code: 'MID', ticket_price_minor: 50000, starts_at: inDays(2) });
        await insertEvent({ code: 'PRICEY', ticket_price_minor: 90000, starts_at: inDays(3) });

        const res = await search(query);

        expect(codesOf(res)).toEqual(expected);
    });

    it('combines every filter with AND', async () => {
        await insertEvent({ code: 'HIT', name: 'Rock Night', venue: 'Blue Hall', category: 'concert', ticket_price_minor: 20000, starts_at: inDays(10) });
        await insertEvent({ code: 'WRONG-NAME', name: 'Jazz Night', venue: 'Blue Hall', category: 'concert', ticket_price_minor: 20000, starts_at: inDays(10) });
        await insertEvent({ code: 'WRONG-CAT', name: 'Rock Night', venue: 'Blue Hall', category: 'sports', ticket_price_minor: 20000, starts_at: inDays(10) });
        await insertEvent({ code: 'WRONG-PRICE', name: 'Rock Night', venue: 'Blue Hall', category: 'concert', ticket_price_minor: 90000, starts_at: inDays(10) });
        await insertEvent({ code: 'WRONG-DATE', name: 'Rock Night', venue: 'Blue Hall', category: 'concert', ticket_price_minor: 20000, starts_at: inDays(40) });

        const res = await search({
            name: 'rock', venue: 'blue', category: 'concert',
            from: inDays(5), to: inDays(15), minPriceMinor: '10000', maxPriceMinor: '30000',
        });

        expect(codesOf(res)).toEqual(['HIT']);
    });

    it('treats % in the search text literally, not as a wildcard', async () => {
        await insertEvent({ code: 'PLAIN', name: 'Alpha Show' });
        await insertEvent({ code: 'PERCENT', name: '100% Fun' });

        const res = await search({ name: '%' });

        expect(codesOf(res)).toEqual(['PERCENT']);
    });

    it('treats _ in the search text literally, not as a single-character wildcard', async () => {
        await insertEvent({ code: 'UNDERSCORE', name: 'A_B Night' });
        await insertEvent({ code: 'OTHER', name: 'AXB Night' });

        const res = await search({ name: 'A_B' });

        expect(codesOf(res)).toEqual(['UNDERSCORE']);
    });

    it('returns an empty list, not an error, when nothing matches', async () => {
        await insertEvent({ code: 'A', name: 'Rock Night' });

        const res = await search({ name: 'opera' });

        expect(res.status).toBe(200);
        expect(res.body).toEqual({ events: [] });
    });

    it('ignores filters that are sent empty, as a search form would send them', async () => {
        await insertEvent({ code: 'A' });

        const res = await search({ name: '', venue: '', category: '', from: '', to: '', minPriceMinor: '', maxPriceMinor: '' });

        expect(res.status).toBe(200);
        expect(codesOf(res)).toEqual(['A']);
    });

    it.each([
        ['a start date after the end date', { from: inDays(20), to: inDays(10) }],
        ['a minimum price above the maximum', { minPriceMinor: '90000', maxPriceMinor: '10000' }],
        ['an unknown category', { category: 'festival' }],
        ['a start date that is not a date', { from: 'tomorrow' }],
        ['an end date that is not a date', { to: 'next week' }],
        ['a price that is not a number', { minPriceMinor: 'cheap' }],
        ['a negative price', { minPriceMinor: '-1' }],
        ['a fractional price', { maxPriceMinor: '499.5' }],
    ])('rejects %s with 400 VALIDATION_ERROR', async (_label, query) => {
        const res = await search(query);

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
});