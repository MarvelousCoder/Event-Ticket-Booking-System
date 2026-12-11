import { db } from '../db/knex';
import { config } from '../config';

// Empties every table between tests so tests don't depend on each other.
export async function resetDb(): Promise<void> {
    // Safety guard: truncating the development database by mistake would be painful.
    if (!config.isTest) throw new Error('resetDb may only run in the test environment');
    await db.raw('TRUNCATE bookings, events, users RESTART IDENTITY CASCADE');
}