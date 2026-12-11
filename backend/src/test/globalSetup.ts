import { migrateLatest } from '../db/migrate';
import { db } from '../db/knex';

// Make sure the test database has the latest schema before any test runs.
export default async function globalSetup() {
    await migrateLatest();
    await db.destroy();
}