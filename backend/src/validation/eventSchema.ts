import { z } from 'zod';
import { EVENT_CATEGORIES } from '../models/event';
import { MAX_DB_INTEGER } from './limits';

export const createEventSchema = z.object({
    // Upper case, so "rock-1" and "ROCK-1" can never be two different events.
    code: z.string().trim().toUpperCase().min(1, 'Event code is required'),
    name: z.string().trim().min(1, 'Name is required'),
    venue: z.string().trim().min(1, 'Venue is required'),
    category: z.enum(EVENT_CATEGORIES),
    // A strict ISO 8601 timestamp ("2027-01-31T18:30:00Z"); loose strings like "next friday" are rejected.
    startsAt: z.iso.datetime({ offset: true })
        .transform((value) => new Date(value))
        .refine((date) => date.getTime() > Date.now(), 'Event date must be in the future'),
    // Whole numbers only: the database column is an integer and money must never be a float.
    ticketPriceMinor: z.number().int('Price must be a whole number of paise').min(0, 'Price cannot be negative')
        .max(MAX_DB_INTEGER, 'Price is too high'),
    seatsAvailable: z.number().int('Seats must be a whole number').min(0, 'Seats cannot be negative')
        .max(MAX_DB_INTEGER, 'Too many seats'),
});
// zod drops unknown fields, so a client-sent "id" never reaches our code.

// An update has the same rules as creating, minus seats (a client-sent seatsAvailable is dropped).
export const updateEventSchema = createEventSchema.omit({ seatsAvailable: true });

// The :id in the URL. Checking the format here means a malformed id gives a clean 400,
// instead of Postgres throwing "invalid input syntax for type uuid" and the client seeing a 500.
export const eventParamsSchema = z.object({
    id: z.uuid('Event id must be a valid UUID'),
});


// A search form sends blank fields as "" (for example "?name=&venue="). Treat those as "not provided".
// This matters most for numbers: Number("") is 0, which would silently become a "price at most 0" filter.
const blankToUndefined = (value: unknown) =>
    typeof value === 'string' && value.trim() === '' ? undefined : value;

const optionalText = z.preprocess(blankToUndefined, z.string().trim().optional());
const optionalDate = z.preprocess(
    blankToUndefined,
    z.iso.datetime({ offset: true }).transform((value) => new Date(value)).optional(),
);
// Query-string values arrive as text, so coerce to a number, then insist on a whole, non-negative one.
const optionalPrice = z.preprocess(
    blankToUndefined,
    z.coerce.number().int('Price must be a whole number of paise').min(0, 'Price cannot be negative')
        .max(MAX_DB_INTEGER, 'Price is too high').optional(),
);

export const searchEventsSchema = z.object({
    name: optionalText,
    venue: optionalText,
    category: z.preprocess(blankToUndefined, z.enum(EVENT_CATEGORIES).optional()),
    from: optionalDate,
    to: optionalDate,
    minPriceMinor: optionalPrice,
    maxPriceMinor: optionalPrice,
})
    .refine((f) => !f.from || !f.to || f.from.getTime() <= f.to.getTime(), {
        message: 'from must not be after to', path: ['from'],
    })
    .refine((f) => f.minPriceMinor === undefined || f.maxPriceMinor === undefined || f.minPriceMinor <= f.maxPriceMinor, {
        message: 'minPriceMinor must not be above maxPriceMinor', path: ['minPriceMinor'],
    });

export const addSeatsSchema = z.object({
    seats: z.number().int('Seats must be a whole number').min(1, 'Add at least 1 seat')
        .max(MAX_DB_INTEGER, 'Too many seats'),
    });