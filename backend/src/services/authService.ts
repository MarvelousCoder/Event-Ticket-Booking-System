import { PublicUser, toPublicUser } from '../models/user';
import { UserRepository } from '../repositories/userRepository';
import { hashPassword } from './passwordHasher';
import { ConflictError } from '../errors';
import { isUniqueViolation } from '../db/errors';

export interface RegisterInput { name: string; email: string; password: string }

export class AuthService {
    // Dependencies are passed in (not created here), so tests can swap them later.
    constructor(private readonly users: UserRepository) { }

    async register(input: RegisterInput): Promise<PublicUser> {
        const passwordHash = await hashPassword(input.password);
        try {
            const user = await this.users.create({
                name: input.name, email: input.email, passwordHash, role: 'user',
            });
            return toPublicUser(user);
        } catch (error) {
            // Let the database enforce uniqueness: it is race-safe, unlike "check then insert".
            if (isUniqueViolation(error)) {
                throw new ConflictError('EMAIL_ALREADY_REGISTERED', 'An account with this email already exists');
            }
            throw error;
        }
    }
}