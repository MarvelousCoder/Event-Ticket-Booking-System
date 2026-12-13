export type BookingStatus = 'confirmed' | 'cancelled';

export interface Booking {
    id: string;
    eventId: string;
    tickets: number;
    unitPriceMinor: number;    // price when booked, so later price changes don't rewrite history
    totalPriceMinor: number;
    status: BookingStatus;
    bookedAt: Date;
}

export interface MyBooking extends Booking {
    cancellable: boolean;
    event: { id: string; code: string; name: string; venue: string; startsAt: Date };
}