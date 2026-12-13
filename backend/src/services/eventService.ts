import { isForeignKeyViolation, isNumericOutOfRange, isUniqueViolation } from '../db/errors';
import { ConflictError, NotFoundError, ValidationError } from '../errors';
import { Event, EventChanges, EventSearchFilters, NewEvent } from '../models/event';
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

    // Upcoming events matching every filter given (see EventSearchFilters).
    searchEvents(filters: EventSearchFilters): Promise<Event[]> {
        return this.events.search(filters);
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

    async addSeats(id: string, seats: number): Promise<Event> {
        let updated: Event | undefined;
        try {
            updated = await this.events.addSeats(id, seats);
        } catch (error) {
            if (isNumericOutOfRange(error)) {
                throw new ValidationError('seats: the total would exceed the maximum');
            }
            throw error;
        }
        if (!updated) {
            throw new NotFoundError('EVENT_NOT_FOUND', 'Event not found');
        }
        return updated;
    }
    
    async deleteEvent(id: string): Promise<void> {
        let deleted: boolean;
        try {
            deleted = await this.events.delete(id);
        } catch (error) {
            // Bookings are the only thing that references an event. The database refuses to orphan them,
            // so we attempt the delete and translate its refusal. Checking first would leave a gap
            // in which a booking could be made between the check and the delete.
            if (isForeignKeyViolation(error)) {
                throw new ConflictError(
                    'EVENT_HAS_BOOKINGS',
                    'This event has bookings and cannot be deleted',
                );
            }
            throw error;
        }
        if (!deleted) {
            throw new NotFoundError('EVENT_NOT_FOUND', 'Event not found');
        }
    }

    // We let the database's unique index decide. Checking first and writing second
    // would let two simultaneous requests both pass the check.
    private translateDuplicateCode(error: unknown, code: string): unknown {
        return isUniqueViolation(error)
            ? new ConflictError('EVENT_CODE_EXISTS', `An event with code ${code} already exists`)
            : error;
    }
}