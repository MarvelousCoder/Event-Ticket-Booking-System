import express from 'express';
import request from 'supertest';
import { createAuthenticate } from './authenticate';
import { errorHandler } from './errorHandler';
import { TokenService } from '../services/tokenService';
import { requireAdmin } from './requireAdmin';

describe('requireAdmin middleware', () => {
    const tokens = new TokenService();
    const userId = '3f1c2b9e-0000-4000-8000-000000000001';

    // Throwaway app: a route that only admins may reach (authenticate runs first, as in production).
    const app = express();
    app.get('/admin-only', createAuthenticate(tokens), requireAdmin, (_req, res) => {
        res.status(200).json({ ok: true });
    });
    app.use(errorHandler);

    it('lets an admin through', async () => {
        const token = tokens.sign({ id: userId, role: 'admin' });

        const res = await request(app).get('/admin-only').set('Authorization', `Bearer ${token}`);

        expect(res.status).toBe(200);
        expect(res.body).toEqual({ ok: true });
    });

    it('rejects a regular user with 403 FORBIDDEN', async () => {
        const token = tokens.sign({ id: userId, role: 'user' });

        const res = await request(app).get('/admin-only').set('Authorization', `Bearer ${token}`);

        expect(res.status).toBe(403);
        expect(res.body.error.code).toBe('FORBIDDEN');
        expect(res.body.error.message).toEqual(expect.any(String));
    });

    it('still answers 401 (not 403) when no token is sent', async () => {
        const res = await request(app).get('/admin-only');

        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe('MISSING_TOKEN');
    });

    it('fails closed with 401 if it is wired without authenticate before it', async () => {
        // A wiring mistake: nobody set req.user. The safe answer is "deny", never "allow".
        const misWired = express();
        misWired.get('/oops', requireAdmin, (_req, res) => {
            res.status(200).json({ ok: true });
        });
        misWired.use(errorHandler);

        const res = await request(misWired).get('/oops');

        expect(res.status).toBe(401);
    });
});