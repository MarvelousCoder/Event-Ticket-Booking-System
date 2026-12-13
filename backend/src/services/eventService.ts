import { isUniqueViolation } from '../db/errors';
import { ConflictError } from '../errors';
import { Event, NewEvent } from '../models/event';
import { EventRepository } from '../repositories/eventRepository';

export class EventService {
    constructor(private readonly events: EventRepository) { }

    async createEvent(input: NewEvent): Promise<Event> {
        try {
            return await this.events.create(input);
        } catch (error) {
            // We let the database's unique index decide. Checking first and inserting second
            // would let two simultaneous requests both pass the check.
            if (isUniqueViolation(error)) {
                throw new ConflictError('EVENT_CODE_EXISTS', `An event with code ${input.code} already exists`);
            }
            throw error;
        }
    }

    // Only upcoming events. Sold-out ones stay in the list so the UI can show them as sold out.
    listUpcomingEvents(): Promise<Event[]> {
        return this.events.findUpcoming();
    }
}