import request from 'supertest';
import { createApp } from '../app';
import { db } from '../db/knex';
import { resetDb } from '../test/resetDb';

describe('POST /api/auth/register', () => {
    const app = createApp();
    const validBody = { name: 'Asha Rao', email: 'asha@example.com', password: 'Passw0rd!' };

    beforeEach(resetDb);          // every test starts with empty tables
    afterAll(() => db.destroy());

    it('creates a user and never returns the password', async () => {
        const res = await request(app).post('/api/auth/register').send(validBody);

        expect(res.status).toBe(201);
        expect(res.body.user).toEqual({
            id: expect.any(String), name: 'Asha Rao', email: 'asha@example.com', role: 'user',
        });
        expect(JSON.stringify(res.body)).not.toContain('Passw0rd!');
    });

    it('stores a bcrypt hash, not the plain password', async () => {
        await request(app).post('/api/auth/register').send(validBody);

        const row = await db('users').where({ email: validBody.email }).first();
        expect(row.password_hash).not.toBe(validBody.password);
        expect(row.password_hash).toMatch(/^\$2[aby]\$/);   // bcrypt hashes start like $2b$
    });
});