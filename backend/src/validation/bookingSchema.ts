import { z } from 'zod';

const MAX_DB_INTEGER = 2_147_483_647;

export const bookTicketsSchema = z.object({
    tickets: z.number().int('Tickets must be a whole number').min(1, 'Book at least 1 ticket')
        .max(MAX_DB_INTEGER, 'Too many tickets'),
});

export const bookingParamsSchema = z.object({
    id: z.uuid('Booking id must be a valid UUID'),
});