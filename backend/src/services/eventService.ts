import { isUniqueViolation } from '../db/errors';
import { ConflictError, NotFoundError } from '../errors';
import { Event, EventChanges, NewEvent } from '../models/event';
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

    async updateEvent(id: string, changes: EventChanges): Promise<Event> {
        let updated: Event | undefined;
        try {
            updated = await this.events.update(id, changes);
        } catch (error) {
            throw this.translateDuplicateCode(error, changes.code);
        }
        if (!updated) {
            throw new NotFoundError('EVENT_NOT_FOUND', 'Event not found');
        }
        return updated;
    }

    // We let the database's unique index decide. Checking first and writing second
    // would let two simultaneous requests both pass the check.
    private translateDuplicateCode(error: unknown, code: string): unknown {
        return isUniqueViolation(error)
            ? new ConflictError('EVENT_CODE_EXISTS', `An event with code ${code} already exists`)
            : error;
    }
}