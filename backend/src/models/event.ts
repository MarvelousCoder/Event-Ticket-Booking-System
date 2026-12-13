//NOTE: The four categories from the assessment. Adding one later means editing this one array.
export const EVENT_CATEGORIES = ['concert', 'conference', 'sports', 'theatre'] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export interface Event {
    id: string;
    code: string;               // unique business code, always stored upper case
    name: string;
    venue: string;
    category: EventCategory;
    startsAt: Date;
    ticketPriceMinor: number;   // whole paise (Rs 499.00 = 49900), never a float
    seatsAvailable: number;
}

// What we need to create an event: everything except the id, which the database generates.
export type NewEvent = Omit<Event, 'id'>;

// What an admin may edit. Seats are left out on purpose: they change only through
// booking, cancelling and add-seats, so exactly one place owns that number.
export type EventChanges = Omit<NewEvent, 'seatsAvailable'>;


// Optional search filters. All of them combine with AND; a missing filter means "do not filter on this".
// "| undefined" is written out because the project uses exactOptionalPropertyTypes.
export interface EventSearchFilters {
    name?: string | undefined;             // case-insensitive partial match
    venue?: string | undefined;            // case-insensitive partial match
    category?: EventCategory | undefined;  // exact
    from?: Date | undefined;               // starts at or after (inclusive)
    to?: Date | undefined;                 // starts at or before (inclusive)
    minPriceMinor?: number | undefined;    // paise, inclusive
    maxPriceMinor?: number | undefined;    // paise, inclusive
}