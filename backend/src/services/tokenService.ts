import jwt from 'jsonwebtoken';
import { config } from '../config';
import { Role, User } from '../models/user';
import { UnauthorizedError } from '../errors';

// What the rest of the app needs to know about the caller. Nothing jsonwebtoken-specific leaks out.
export interface AuthenticatedUser {
    id: string;
    role: Role;
}

const VALID_ROLES: readonly Role[] = ['user', 'admin'];

// One message for every bad token, so we never tell an attacker what exactly was wrong.
const invalidToken = () => new UnauthorizedError('INVALID_TOKEN', 'Token is invalid');

export class TokenService {
    // "sub" (subject) is the standard JWT field for the user id.
    // We keep the payload small: id and role only, never the email or password hash.
    sign(user: Pick<User, 'id' | 'role'>): string {
        return jwt.sign({ role: user.role }, config.jwtSecret, {
            subject: user.id,
            expiresIn: config.jwtExpiresInSeconds,
        });
    }

    verify(token: string): AuthenticatedUser {
        let payload: string | jwt.JwtPayload;
        try {
            // Pin the algorithm: otherwise a token could claim "alg: none" and skip the signature.
            payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
        } catch (error) {
            // Expiry gets its own code so the frontend can send the user back to login.
            if (error instanceof jwt.TokenExpiredError) {
                throw new UnauthorizedError('TOKEN_EXPIRED', 'Token has expired');
            }
            throw invalidToken();
        }

        // A valid signature proves WE issued the token, not that its contents are sane.
        if (typeof payload === 'string' || typeof payload.sub !== 'string' || !VALID_ROLES.includes(payload.role)) {
            throw invalidToken();
        }
        return { id: payload.sub, role: payload.role };
    }
}