import { PublicUser, toPublicUser } from '../models/user';
import { UserRepository } from '../repositories/userRepository';
import { registerSchema } from '../validation/authSchema';
import { parse } from '../validation/parse';
import { hashPassword } from './passwordHasher';

// Reuse the registration rules (email format and lowercase, 8-72 character password),
// so "valid credentials" is defined in exactly one place.
const adminSchema = registerSchema.pick({ email: true, password: true });

export interface AdminInput { email: string; password: string }

// Safe to run any number of times. Used by the seed script and by tests.
export async function ensureAdminUser(users: UserRepository, input: AdminInput): Promise<PublicUser> {
    const { email, password } = parse(adminSchema, input);   // throws before touching the DB if invalid

    const existing = await users.findByEmail(email);
    if (existing) {
        // Never overwrite a password here: re-running the script must not silently reset it.
        const user = existing.role === 'admin' ? existing : await users.updateRole(existing.id, 'admin');
        return toPublicUser(user);
    }

    const created = await users.create({
        name: 'Admin', email, passwordHash: await hashPassword(password), role: 'admin',
    });
    return toPublicUser(created);
}