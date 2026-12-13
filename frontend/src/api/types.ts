// Mirrors the JSON shapes returned by the backend (see backend/src/models).
export const EVENT_CATEGORIES = ['concert', 'conference', 'sports', 'theatre'] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export type Role = 'user' | 'admin';
export interface User { id: string; name: string; email: string; role: Role }

export interface TicketEvent {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;          // ISO 8601
  ticketPriceMinor: number;  // paise: 49900 = ₹499.00
  seatsAvailable: number;
}

/** Body for create/update. Seats are only sent on create; edits change seats via add-seats. */
export interface EventInput {
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPriceMinor: number;
}

export type BookingStatus = 'confirmed' | 'cancelled';
export interface Booking {
  id: string;
  eventId: string;
  tickets: number;
  unitPriceMinor: number;
  totalPriceMinor: number;
  status: BookingStatus;
  bookedAt: string;
}
export interface MyBooking extends Booking {
  cancellable: boolean;
  event: { id: string; code: string; name: string; venue: string; startsAt: string };
}

/** Search filters exactly as the backend expects them (blank values are simply left out). */
export interface EventSearchParams {
  name?: string;
  venue?: string;
  category?: EventCategory;
  from?: string;
  to?: string;
  minPriceMinor?: number;
  maxPriceMinor?: number;
}
