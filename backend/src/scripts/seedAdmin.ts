import { db } from '../db/knex';
import { UserRepository } from '../repositories/userRepository';
import { ensureAdminUser } from '../services/adminSeeder';

// Thin wrapper: read input, call the tested function, report. No business logic here.
async function main(): Promise<void> {
    // Command-line arguments win; ADMIN_EMAIL / ADMIN_PASSWORD from .env are the fallback.
    const [emailArg, passwordArg] = process.argv.slice(2);
    const email = emailArg ?? process.env.ADMIN_EMAIL;
    const password = passwordArg ?? process.env.ADMIN_PASSWORD;

    if (!email || !password) {
        throw new Error(
            'Provide credentials: npm run seed:admin -- <email> <password>, or set ADMIN_EMAIL and ADMIN_PASSWORD in .env',
        );
    }
    const admin = await ensureAdminUser(new UserRepository(), { email, password });
    console.log(`Admin ready: ${admin.email}`);
}

main()
    .catch((error) => {
        console.error(error instanceof Error ? error.message : error);
        process.exitCode = 1;       // non-zero exit so scripts and CI notice the failure
    })
    .finally(() => db.destroy());   // close the pool, otherwise the process hangs