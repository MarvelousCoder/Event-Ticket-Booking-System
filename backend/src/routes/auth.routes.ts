import { Router } from 'express';
import { AuthService } from '../services/authService';

// Routes only handle HTTP: read the request, call the service, send the response.
export function createAuthRouter(authService: AuthService): Router {
    const router = Router();

    router.post('/register', async (req, res) => {
        const user = await authService.register(req.body);
        res.status(201).json({ user });
    });

    return router;
}