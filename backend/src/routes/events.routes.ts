import { RequestHandler, Router } from 'express';
import { EventService } from '../services/eventService';
import { requireAdmin } from '../middleware/requireAdmin';
import { parse } from '../validation/parse';
import { createEventSchema } from '../validation/eventSchema';

// Routes only handle HTTP: read the request, call the service, send the response.
export function createEventsRouter(eventService: EventService, authenticate: RequestHandler): Router {
    const router = Router();

    // Order matters: authenticate (who are you?) -> requireAdmin (may you?) -> validate -> act.
    router.post('/', authenticate, requireAdmin, async (req, res) => {
        const input = parse(createEventSchema, req.body);
        const event = await eventService.createEvent(input);
        res.status(201).json({ event });
    });

    return router;
}