import express from 'express';
import { createAuthRouter } from './routes/auth.routes';
import { UserRepository } from './repositories/userRepository';
import { AuthService } from './services/authService';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { TokenService } from './services/tokenService';
import { createAuthenticate } from './middleware/authenticate';
import { EventService } from './services/eventService';
import { EventRepository } from './repositories/eventRepository';
import { createEventsRouter } from './routes/events.routes';
import { BookingRepository } from './repositories/bookingRepository';
import { BookingService } from './services/bookingService';
import { createBookingRouter } from './routes/booking.routes';

export function createApp() {
    const app = express();
    app.use(express.json());

    app.get('/api/health', (_req, res) => {
        res.status(200).json({ status: 'ok' });
    });

    // Composition root: the one place where we build objects and connect them.
    const tokenService = new TokenService();
    const authenticate = createAuthenticate(tokenService);
    const authService = new AuthService(new UserRepository(), tokenService);
    const eventService = new EventService(new EventRepository());
    const bookingService = new BookingService(new BookingRepository());

    app.use('/api/auth', createAuthRouter(authService));
    app.use('/api/events', createEventsRouter(eventService, authenticate));
    app.use('/api', createBookingRouter(bookingService, authenticate));
    app.use(notFoundHandler);   // anything unmatched → 404 in our error format
    app.use(errorHandler);      // must be last

    return app;
}