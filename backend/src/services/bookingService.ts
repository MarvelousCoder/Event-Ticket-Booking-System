import { isForeignKeyViolation } from '../db/errors';
import { ConflictError, NotFoundError, UnauthorizedError } from '../errors';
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
            throw error;
        }
        if ('booking' in outcome) return outcome.booking;

        if (outcome.failure === 'EVENT_NOT_FOUND') throw new NotFoundError('EVENT_NOT_FOUND', 'Event not found');
        if (outcome.failure === 'EVENT_STARTED') {
            throw new ConflictError('EVENT_STARTED', 'This event has already started');
        }
        throw new ConflictError('SEATS_UNAVAILABLE', 'Not enough seats available');
    }

    listMyBookings(userId: string): Promise<MyBooking[]> {
        return this.bookings.findByUser(userId);
    }
}