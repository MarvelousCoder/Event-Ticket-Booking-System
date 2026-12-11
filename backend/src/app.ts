import express from 'express';
import { createAuthRouter } from './routes/auth.routes';
import { UserRepository } from './repositories/userRepository';
import { AuthService } from './services/authService';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { TokenService } from './services/tokenService';

export function createApp() {
    const app = express();
    app.use(express.json());

    app.get('/api/health', (_req, res) => {
        res.status(200).json({ status: 'ok' });
    });

    // Composition root: the one place where we build objects and connect them.
    const authService = new AuthService(new UserRepository(), new TokenService());
    app.use('/api/auth', createAuthRouter(authService));
    app.use(notFoundHandler);   // anything unmatched → 404 in our error format
    app.use(errorHandler);      // must be last

    return app;
}