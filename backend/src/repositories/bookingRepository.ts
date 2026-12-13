import type { Knex } from 'knex';
import { db } from '../db/knex';
import { Booking, BookingStatus, MyBooking } from '../models/booking';

interface BookingRow {
    id: string; event_id: string; tickets: number; unit_price_minor: number;
    total_price_minor: number; status: BookingStatus; booked_at: Date;
}

interface MyBookingRow extends BookingRow {
    code: string; name: string; venue: string; starts_at: Date; cancellable: boolean;
}

function toBooking(row: BookingRow): Booking {
    return {
        id: row.id, eventId: row.event_id, tickets: row.tickets, unitPriceMinor: row.unit_price_minor,
        totalPriceMinor: row.total_price_minor, status: row.status, bookedAt: row.booked_at,
    };
}

export type BookingOutcome =
    | { booking: Booking }
    | { failure: 'EVENT_NOT_FOUND' | 'EVENT_STARTED' | 'SEATS_UNAVAILABLE' };

export class BookingRepository {
    // Taking the seats and recording the booking succeed or fail together.
    book(userId: string, eventId: string, tickets: number): Promise<BookingOutcome> {
        return db.transaction(async (trx) => {
            // Check and subtract in ONE statement. The row is locked, so a parallel request waits
            // and then re-checks the new seat count. That is what prevents overselling.
            const [event] = await trx('events')
                .where({ id: eventId })
                .where('starts_at', '>', trx.fn.now())
                .where('seats_available', '>=', tickets)
                .update({
                    seats_available: trx.raw('seats_available - ?', [tickets]),
                    updated_at: trx.fn.now(),
                })
                .returning('ticket_price_minor');

            if (!event) return { failure: await this.whyNotBooked(trx, eventId) };

            const unitPrice = event.ticket_price_minor as number;
            const [row] = await trx('bookings')
                .insert({
                    user_id: userId, event_id: eventId, tickets,
                    unit_price_minor: unitPrice, total_price_minor: unitPrice * tickets,
                })
                .returning('*');
            return { booking: toBooking(row as BookingRow) };
        });
    }

    async findByUser(userId: string): Promise<MyBooking[]> {
        const rows = await db('bookings as b')
            .join('events as e', 'e.id', 'b.event_id')
            .where('b.user_id', userId)
            .select('b.*', 'e.code', 'e.name', 'e.venue', 'e.starts_at',
                db.raw(`(b.status = 'confirmed' AND e.starts_at > now()) AS cancellable`))
            .orderBy('b.booked_at', 'desc');
        return (rows as MyBookingRow[]).map((row) => ({
            ...toBooking(row),
            cancellable: row.cancellable,
            event: { id: row.event_id, code: row.code, name: row.name, venue: row.venue, startsAt: row.starts_at },
        }));
    }

    // Only used to choose an error message. Uses the same transaction, so it needs no second connection.
    private async whyNotBooked(trx: Knex.Transaction, eventId: string) {
        const event = await trx('events')
            .where({ id: eventId })
            .select(trx.raw('starts_at <= now() AS started'))
            .first();
        if (!event) return 'EVENT_NOT_FOUND' as const;
        return event.started ? ('EVENT_STARTED' as const) : ('SEATS_UNAVAILABLE' as const);
    }
}