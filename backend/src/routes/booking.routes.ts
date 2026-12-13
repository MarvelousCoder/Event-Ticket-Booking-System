import { RequestHandler, Router } from 'express';
import { BookingService } from '../services/bookingService';
import { parse } from '../validation/parse';
import { bookingParamsSchema, bookTicketsSchema } from '../validation/bookingSchema';
import { eventParamsSchema } from '../validation/eventSchema';

// Mounted at /api. authenticate is added per route, so unknown URLs still answer 404, not 401.
export function createBookingRouter(bookingService: BookingService, authenticate: RequestHandler): Router {
    const router = Router();

    router.post('/events/:id/book', authenticate, async (req, res) => {
        const { id } = parse(eventParamsSchema, req.params);
        const { tickets } = parse(bookTicketsSchema, req.body);
        res.status(201).json({ booking: await bookingService.book(req.user!.id, id, tickets) });
    });

    router.post('/bookings/:id/cancel', authenticate, async (req, res) => {
        const { id } = parse(bookingParamsSchema, req.params);
        res.status(200).json({ booking: await bookingService.cancel(req.user!.id, id) });
    });

    router.get('/bookings/me', authenticate, async (req, res) => {
        res.status(200).json({ bookings: await bookingService.listMyBookings(req.user!.id) });
    });

    return router;
}