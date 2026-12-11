import { PublicUser, toPublicUser } from '../models/user';
import { UserRepository } from '../repositories/userRepository';
import { hashPassword, verifyPassword } from './passwordHasher';
import { ConflictError, UnauthorizedError } from '../errors';
import { isUniqueViolation } from '../db/errors';
import { TokenService } from './tokenService';

export interface RegisterInput { name: string; email: string; password: string }
export interface LoginInput { email: string; password: string }

export class AuthService {
    // Dependencies are passed in (not created here), so tests can swap them later.
    constructor(private readonly users: UserRepository, private readonly tokens: TokenService) { }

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

    async login(input: LoginInput): Promise<{ token: string; user: PublicUser }> {
        const user = await this.users.findByEmail(input.email);
        const passwordMatches = user ? await verifyPassword(input.password, user.passwordHash) : false;

        // One generic error for both cases, so we never reveal which emails exist.
        if (!user || !passwordMatches) {
            throw new UnauthorizedError('INVALID_CREDENTIALS', 'Invalid email or password');
        }
        return { token: this.tokens.sign(user), user: toPublicUser(user) };
      }
}