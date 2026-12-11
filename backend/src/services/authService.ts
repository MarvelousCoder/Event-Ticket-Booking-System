import { PublicUser, toPublicUser } from '../models/user';
import { UserRepository } from '../repositories/userRepository';
import { hashPassword } from './passwordHasher';

export interface RegisterInput { name: string; email: string; password: string }

export class AuthService {
    // Dependencies are passed in (not created here), so tests can swap them later.
    constructor(private readonly users: UserRepository) { }

    async register(input: RegisterInput): Promise<PublicUser> {
        const passwordHash = await hashPassword(input.password);
        // Role is set HERE, never taken from the request, so nobody can register as admin.
        const user = await this.users.create({
            name: input.name, email: input.email, passwordHash, role: 'user',
        });
        return toPublicUser(user);
    }
}