import { RequestHandler, Router } from 'express';
import { EventService } from '../services/eventService';
import { requireAdmin } from '../middleware/requireAdmin';
import { parse } from '../validation/parse';
import { addSeatsSchema, createEventSchema, eventParamsSchema, searchEventsSchema, updateEventSchema } from '../validation/eventSchema';

// Routes only handle HTTP: read the request, call the service, send the response.
export function createEventsRouter(eventService: EventService, authenticate: RequestHandler): Router {
    const router = Router();

    // Any logged-in user may browse events, so this route needs authenticate but not requireAdmin.
    router.get('/', authenticate, async (_req, res) => {
        res.status(200).json({ events: await eventService.listUpcomingEvents() });
    });

    // Registered before any "/:id" route, so "search" can never be mistaken for an event id.
    router.get('/search', authenticate, async (req, res) => {
        const filters = parse(searchEventsSchema, req.query);
        res.status(200).json({ events: await eventService.searchEvents(filters) });
    });

    // Order matters: authenticate (who are you?) -> requireAdmin (may you?) -> validate -> act.
    router.post('/', authenticate, requireAdmin, async (req, res) => {
        const input = parse(createEventSchema, req.body);
        const event = await eventService.createEvent(input);
        res.status(201).json({ event });
    });

    router.put('/:id', authenticate, requireAdmin, async (req, res) => {
        const { id } = parse(eventParamsSchema, req.params);
        const changes = parse(updateEventSchema, req.body);
        res.status(200).json({ event: await eventService.updateEvent(id, changes) });
    });

    router.post('/:id/add-seats', authenticate, requireAdmin, async (req, res) => {
        const { id } = parse(eventParamsSchema, req.params);
        const { seats } = parse(addSeatsSchema, req.body);
        res.status(200).json({ event: await eventService.addSeats(id, seats) });
    });

    router.delete('/:id', authenticate, requireAdmin, async (req, res) => {
        const { id } = parse(eventParamsSchema, req.params);
        await eventService.deleteEvent(id);
        res.status(204).send();   // nothing to return for a deleted thing
    });

    return router;
}