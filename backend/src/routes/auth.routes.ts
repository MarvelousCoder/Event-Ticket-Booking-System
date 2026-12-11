import { Router } from 'express';
import { AuthService } from '../services/authService';
import { parse } from '../validation/parse';
import { loginSchema, registerSchema } from '../validation/authSchema';

// Routes only handle HTTP: read the request, call the service, send the response.
export function createAuthRouter(authService: AuthService): Router {
    const router = Router();


    router.post('/register', async (req, res) => {
        const input = parse(registerSchema, req.body);
        const user = await authService.register(input);
        res.status(201).json({ user });
      });

    router.post('/login', async (req, res) => {
        const input = parse(loginSchema, req.body);
        res.status(200).json(await authService.login(input));
      });

    return router;
}