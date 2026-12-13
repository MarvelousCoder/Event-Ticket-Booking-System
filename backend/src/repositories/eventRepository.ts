import { db } from '../db/knex';
import { Event, EventCategory, EventChanges, EventSearchFilters, NewEvent } from '../models/event';

// Shape of a row in the "events" table (snake_case, as in the database).
interface EventRow {
    id: string; code: string; name: string; venue: string; category: EventCategory;
    starts_at: Date; ticket_price_minor: number; seats_available: number;
}

// Translate a database row into our domain object (camelCase).
function toEvent(row: EventRow): Event {
    return {
        id: row.id, code: row.code, name: row.name, venue: row.venue, category: row.category,
        startsAt: row.starts_at, ticketPriceMinor: row.ticket_price_minor, seatsAvailable: row.seats_available,
    };
}

// In a LIKE pattern, % and _ are wildcards and \ is the escape character (the PostgreSQL default).
// Escaping them makes user text match literally, so searching for "%" does not match everything.
function escapeLike(text: string): string {
    return text.replace(/[\\%_]/g, (character) => `\\${character}`);
}

// The only place that talks SQL about events.
export class EventRepository {
    async create(data: NewEvent): Promise<Event> {
        const [row] = await db('events')
            .insert({
                code: data.code, name: data.name, venue: data.venue, category: data.category,
                starts_at: data.startsAt, ticket_price_minor: data.ticketPriceMinor,
                seats_available: data.seatsAvailable,
            })
            .returning('*');
        return toEvent(row as EventRow);
    }

    // Events that have not started yet, soonest first. The code breaks ties so the order is always the same.
    findUpcoming(): Promise<Event[]> {
        return this.search({});
    }

    // Upcoming events that match every filter given. "Now" comes from the database clock,
    // so the filter doesn't depend on the app server's clock.
    async search(filters: EventSearchFilters): Promise<Event[]> {
        const query = db('events').where('starts_at', '>', db.fn.now());

        if (filters.name) query.whereILike('name', `%${escapeLike(filters.name)}%`);
        if (filters.venue) query.whereILike('venue', `%${escapeLike(filters.venue)}%`);
        if (filters.category) query.where('category', filters.category);
        if (filters.from) query.where('starts_at', '>=', filters.from);
        if (filters.to) query.where('starts_at', '<=', filters.to);
        // Compare with undefined, not truthiness: a price of 0 is a valid filter.
        if (filters.minPriceMinor !== undefined) query.where('ticket_price_minor', '>=', filters.minPriceMinor);
        if (filters.maxPriceMinor !== undefined) query.where('ticket_price_minor', '<=', filters.maxPriceMinor);

        const rows = await query.orderBy([{ column: 'starts_at', order: 'asc' }, { column: 'code', order: 'asc' }]);
        return rows.map((row) => toEvent(row as EventRow));
    }

    // Updates the editable fields only (never seats). Returns undefined when no event has this id.
    async update(id: string, data: EventChanges): Promise<Event | undefined> {
        const [row] = await db('events')
            .where({ id })
            .update({
                code: data.code, name: data.name, venue: data.venue, category: data.category,
                starts_at: data.startsAt, ticket_price_minor: data.ticketPriceMinor,
                updated_at: db.fn.now(),
            })
            .returning('*');
        return row ? toEvent(row as EventRow) : undefined;
    }

    // "seats + n" is computed by the database, so parallel additions cannot overwrite each other.
    async addSeats(id: string, seats: number): Promise<Event | undefined> {
        const [row] = await db('events')
            .where({ id })
            .update({
                seats_available: db.raw('seats_available + ?', [seats]),
                updated_at: db.fn.now(),
            })
            .returning('*');
        return row ? toEvent(row as EventRow) : undefined;
    }
    // Returns true if an event was deleted, false if no event has this id.
    // If bookings still point at the event, the database refuses (foreign key) and this throws.
    async delete(id: string): Promise<boolean> {
        const deletedCount = await db('events').where({ id }).del();
        return deletedCount > 0;
    }

    
}