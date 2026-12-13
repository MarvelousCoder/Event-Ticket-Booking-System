import { isForeignKeyViolation, isNumericOutOfRange } from '../db/errors';
import { ConflictError, NotFoundError, UnauthorizedError, ValidationError } from '../errors';
import { Booking, MyBooking } from '../models/booking';
import { BookingOutcome, BookingRepository } from '../repositories/bookingRepository';

export class BookingService {
    constructor(private readonly bookings: BookingRepository) { }

    async book(userId: string, eventId: string, tickets: number): Promise<Booking> {
        let outcome: BookingOutcome;
        try {
            outcome = await this.bookings.book(userId, eventId, tickets);
        } catch (error) {
            // The event row was just updated, so the only foreign key that can fail is the user.
            if (isForeignKeyViolation(error)) {
                throw new UnauthorizedError('INVALID_TOKEN', 'This account no longer exists');
            }
            // price x tickets is computed for the booking row; if it does not fit the column, the database
            // refuses it and the whole transaction (including the seat decrease) is rolled back.
            if (isNumericOutOfRange(error)) {
                throw new ValidationError('tickets: the total price would exceed the maximum');
            }
            throw error;
            throw error;
        }
        if ('booking' in outcome) return outcome.booking;

        if (outcome.failure === 'EVENT_NOT_FOUND') throw new NotFoundError('EVENT_NOT_FOUND', 'Event not found');
        if (outcome.failure === 'EVENT_STARTED') {
            throw new ConflictError('EVENT_STARTED', 'This event has already started');
        }
        throw new ConflictError('SEATS_UNAVAILABLE', 'Not enough seats available');
    }

    async cancel(userId: string, bookingId: string): Promise<Booking> {
        const outcome = await this.bookings.cancel(userId, bookingId);
        if ('booking' in outcome) return outcome.booking;

        if (outcome.failure === 'BOOKING_NOT_FOUND') {
            throw new NotFoundError('BOOKING_NOT_FOUND', 'Booking not found');
        }
        if (outcome.failure === 'EVENT_STARTED') {
            throw new ConflictError('EVENT_STARTED', 'This event has already started');
        }
        throw new ConflictError('BOOKING_ALREADY_CANCELLED', 'This booking is already cancelled');
    }

    listMyBookings(userId: string): Promise<MyBooking[]> {
        return this.bookings.findByUser(userId);
    }
}