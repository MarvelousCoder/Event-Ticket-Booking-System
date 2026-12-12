import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';

import { errorHandler } from './errorHandler';
import { TokenService } from '../services/tokenService';
import { config } from '../config';
import { createAuthenticate } from './authenticate';

describe('authenticate middleware', () => {
    const tokens = new TokenService();
    const userId = '3f1c2b9e-0000-4000-8000-000000000001';

    // A throwaway app: one route behind the middleware that echoes who the caller is.
    const app = express();
    app.get('/whoami', createAuthenticate(tokens), (req, res) => {
        res.status(200).json({ user: req.user });
    });
    app.use(errorHandler);

    it('lets a valid token through and exposes the caller as req.user', async () => {
        const token = tokens.sign({ id: userId, role: 'admin' });

        const res = await request(app).get('/whoami').set('Authorization', `Bearer ${token}`);

        expect(res.status).toBe(200);
        expect(res.body.user).toEqual({ id: userId, role: 'admin' });
    });

    it('accepts the Bearer scheme in any letter case', async () => {
        const token = tokens.sign({ id: userId, role: 'user' });

        const res = await request(app).get('/whoami').set('Authorization', `bearer ${token}`);

        expect(res.status).toBe(200);
    });

    it.each([
        ['no Authorization header', undefined],
        ['a non-Bearer scheme', 'Basic dXNlcjpwYXNz'],
        ['a Bearer header with no token', 'Bearer'],
    ])('rejects %s with 401 MISSING_TOKEN', async (_label, header) => {
        const req = request(app).get('/whoami');
        const res = header === undefined ? await req : await req.set('Authorization', header);

        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe('MISSING_TOKEN');
    });

    it('rejects a garbage token with 401 INVALID_TOKEN', async () => {
        const res = await request(app).get('/whoami').set('Authorization', 'Bearer not-a-jwt');

        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe('INVALID_TOKEN');
    });

    it('rejects an expired token with 401 TOKEN_EXPIRED', async () => {
        const expired = jwt.sign({ role: 'user' }, config.jwtSecret, { subject: userId, expiresIn: -10 });

        const res = await request(app).get('/whoami').set('Authorization', `Bearer ${expired}`);

        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe('TOKEN_EXPIRED');
    });
});