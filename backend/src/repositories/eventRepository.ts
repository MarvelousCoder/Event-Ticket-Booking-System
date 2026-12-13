import { db } from '../db/knex';
import { Event, EventCategory, EventChanges, NewEvent } from '../models/event';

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
    // "Now" comes from the database clock, so the filter doesn't depend on the app server's clock.
    async findUpcoming(): Promise<Event[]> {
        const rows = await db('events')
            .where('starts_at', '>', db.fn.now())
            .orderBy([{ column: 'starts_at', order: 'asc' }, { column: 'code', order: 'asc' }]);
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
    // Returns true if an event was deleted, false if no event has this id.
    // If bookings still point at the event, the database refuses (foreign key) and this throws.
    async delete(id: string): Promise<boolean> {
        const deletedCount = await db('events').where({ id }).del();
        return deletedCount > 0;
    }
}