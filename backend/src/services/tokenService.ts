import jwt from 'jsonwebtoken';
import { config } from '../config';
import { User } from '../models/user';

export class TokenService {
    // "sub" (subject) is the standard JWT field for the user id.
    // We keep the payload small: id and role only, never the email or password hash.
    sign(user: Pick<User, 'id' | 'role'>): string {
        return jwt.sign({ role: user.role }, config.jwtSecret, {
            subject: user.id,
            expiresIn: config.jwtExpiresInSeconds,
        });
    }
}