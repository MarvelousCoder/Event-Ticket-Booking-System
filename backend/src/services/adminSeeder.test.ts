import request from 'supertest';
import { createApp } from '../app';
import { db } from '../db/knex';
import { resetDb } from '../test/resetDb';
import { UserRepository } from '../repositories/userRepository';
import { ValidationError } from '../errors';
import { ensureAdminUser } from './adminSeeder';

// One top-level afterAll per test file (see the connection-pool lesson from Step 2b).
afterAll(() => db.destroy());

describe('ensureAdminUser', () => {
    const app = createApp();
    const users = new UserRepository();
    const admin = { email: 'admin@example.com', password: 'AdminPass1!' };

    const login = (email: string, password: string) =>
        request(app).post('/api/auth/login').send({ email, password });

    beforeEach(resetDb);

    it('creates an admin with a hashed password when none exists', async () => {
        await ensureAdminUser(users, admin);

        const row = await db('users').where({ email: admin.email }).first();
        expect(row.role).toBe('admin');
        expect(row.password_hash).not.toBe(admin.password);
        expect(row.password_hash).toMatch(/^\$2[aby]\$/);
    });

    it('creates an account that can log in as admin', async () => {
        await ensureAdminUser(users, admin);

        const res = await login(admin.email, admin.password);

        expect(res.status).toBe(200);
        expect(res.body.user.role).toBe('admin');
    });

    it('stores the email in lowercase', async () => {
        await ensureAdminUser(users, { ...admin, email: 'ADMIN@Example.com' });

        const row = await db('users').where({ email: 'admin@example.com' }).first();
        expect(row).toBeDefined();
    });

    it('is idempotent: running it twice leaves one admin and no error', async () => {
        await ensureAdminUser(users, admin);
        await ensureAdminUser(users, admin);

        const rows = await db('users').where({ email: admin.email });
        expect(rows).toHaveLength(1);
    });

    it('does not overwrite the password of an existing admin', async () => {
        await ensureAdminUser(users, admin);
        await ensureAdminUser(users, { ...admin, password: 'DifferentPass2!' });

        expect((await login(admin.email, admin.password)).status).toBe(200);
        expect((await login(admin.email, 'DifferentPass2!')).status).toBe(401);
    });

    it('promotes an existing regular user and keeps their password', async () => {
        await request(app).post('/api/auth/register')
            .send({ name: 'Asha Rao', email: admin.email, password: 'OriginalPass1!' });

        await ensureAdminUser(users, admin);

        const res = await login(admin.email, 'OriginalPass1!');
        expect(res.status).toBe(200);
        expect(res.body.user.role).toBe('admin');
    });

    it('rejects a weak password and creates nothing', async () => {
        await expect(ensureAdminUser(users, { ...admin, password: 'short' }))
            .rejects.toBeInstanceOf(ValidationError);

        expect(await db('users')).toHaveLength(0);
    });
});