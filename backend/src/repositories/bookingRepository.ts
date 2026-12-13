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

export type CancelOutcome =
    | { booking: Booking }
    | { failure: 'BOOKING_NOT_FOUND' | 'BOOKING_ALREADY_CANCELLED' | 'EVENT_STARTED' };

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

    // Marking the booking cancelled and returning its seats succeed or fail together.
    cancel(userId: string, bookingId: string): Promise<CancelOutcome> {
        return db.transaction(async (trx) => {
            // FOR UPDATE locks the booking: a second cancel waits here, then sees "cancelled".
            // Filtering by user_id means someone else's booking looks exactly like a missing one.
            const found = await trx('bookings as b')
                .join('events as e', 'e.id', 'b.event_id')
                .where({ 'b.id': bookingId, 'b.user_id': userId })
                .select('b.status', trx.raw('e.starts_at <= now() AS started'))
                .forUpdate('b')
                .first();

            if (!found) return { failure: 'BOOKING_NOT_FOUND' as const };
            if (found.status === 'cancelled') return { failure: 'BOOKING_ALREADY_CANCELLED' as const };
            if (found.started) return { failure: 'EVENT_STARTED' as const };

            const [row] = await trx('bookings')
                .where({ id: bookingId })
                .update({ status: 'cancelled', cancelled_at: trx.fn.now() })
                .returning('*');
            const booking = toBooking(row as BookingRow);

            await trx('events')
                .where({ id: booking.eventId })
                .update({
                    seats_available: trx.raw('seats_available + ?', [booking.tickets]),
                    updated_at: trx.fn.now(),
                });
            return { booking };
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