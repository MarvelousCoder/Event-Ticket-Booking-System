import path from 'path';
import type { Knex } from 'knex';
import { db } from './knex';

// Runs under .ts (tsx/Jest) and .js (after build), so we load whichever extension we are running as.
const extension = path.extname(__filename);

export async function migrateLatest(database: Knex = db): Promise<void> {
    await database.migrate.latest({
        directory: path.join(__dirname, 'migrations'),
        loadExtensions: [extension],
    });
}

// Lets us run it from the command line: npm run migrate
if (require.main === module) {
    migrateLatest().then(() => console.log('Migrations done')).finally(() => db.destroy());
}