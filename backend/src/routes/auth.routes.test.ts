import request from 'supertest';
import { createApp } from '../app';
import { db } from '../db/knex';
import { resetDb } from '../test/resetDb';
import { config } from '../config';
import jwt from 'jsonwebtoken';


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

    it.each([
        ['a missing name', { ...validBody, name: '' }],
        ['an invalid email', { ...validBody, email: 'not-an-email' }],
        ['a too-short password', { ...validBody, password: 'short' }],
        ['a password over 72 characters', { ...validBody, password: 'a'.repeat(73) }],
        ['no body at all', undefined],
    ])('rejects %s with 400', async (_label, body) => {
        const res = await request(app).post('/api/auth/register').send(body);

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(res.body.error.message).toEqual(expect.any(String));
    });

    it('rejects a duplicate email with 409', async () => {
        await request(app).post('/api/auth/register').send(validBody);
        const res = await request(app).post('/api/auth/register').send(validBody);

        expect(res.status).toBe(409);
        expect(res.body.error.code).toBe('EMAIL_ALREADY_REGISTERED');
    });

    it('treats email addresses as case-insensitive', async () => {
        await request(app).post('/api/auth/register').send(validBody);
        const res = await request(app)
            .post('/api/auth/register')
            .send({ ...validBody, email: 'ASHA@Example.com' });

        expect(res.status).toBe(409);
    });

    it('ignores a role sent by the client', async () => {
        const res = await request(app)
            .post('/api/auth/register')
            .send({ ...validBody, role: 'admin' });

        expect(res.status).toBe(201);
        expect(res.body.user.role).toBe('user');
    });

    it('answers malformed JSON with 400 INVALID_JSON', async () => {
        const res = await request(app)
            .post('/api/auth/register')
            .set('Content-Type', 'application/json')
            .send('{ this is not json');

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('INVALID_JSON');
      });
});

describe('POST /api/auth/login', () => {
    const app = createApp();
    const credentials = { email: 'asha@example.com', password: 'Passw0rd!' };

    beforeEach(async () => {
        await resetDb();
        await request(app).post('/api/auth/register').send({ name: 'Asha Rao', ...credentials });
    });

    it('returns a signed token and the user for correct credentials', async () => {
        const res = await request(app).post('/api/auth/login').send(credentials);

        expect(res.status).toBe(200);
        expect(res.body.user).toEqual({
            id: expect.any(String), name: 'Asha Rao', email: 'asha@example.com', role: 'user',
        });
        const payload = jwt.verify(res.body.token, config.jwtSecret) as jwt.JwtPayload;
        expect(payload.sub).toBe(res.body.user.id);
        expect(payload.role).toBe('user');
        expect(payload.exp).toBeGreaterThan(Date.now() / 1000);
    });

    it('accepts the email in any letter case', async () => {
        const res = await request(app).post('/api/auth/login')
            .send({ ...credentials, email: 'ASHA@example.com' });
        expect(res.status).toBe(200);
    });

    it('gives the SAME 401 for a wrong password and an unknown email', async () => {
        const wrongPassword = await request(app).post('/api/auth/login')
            .send({ ...credentials, password: 'WrongPass1!' });
        const unknownEmail = await request(app).post('/api/auth/login')
            .send({ email: 'nobody@example.com', password: 'Passw0rd!' });

        expect(wrongPassword.status).toBe(401);
        expect(unknownEmail.status).toBe(401);
        expect(wrongPassword.body.error.code).toBe('INVALID_CREDENTIALS');
        // Identical messages: an attacker can't discover which emails are registered.
        expect(unknownEmail.body).toEqual(wrongPassword.body);
    });

    it.each([
        ['no email', { password: 'Passw0rd!' }],
        ['no password', { email: 'asha@example.com' }],
    ])('rejects %s with 400', async (_label, body) => {
        const res = await request(app).post('/api/auth/login').send(body);
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
});