import { NextFunction, Request, Response } from 'express';
import { AuthenticatedUser, TokenService } from '../services/tokenService';
import { UnauthorizedError } from '../errors';

// Tell TypeScript that after this middleware runs, requests carry a "user".
// It is optional because public routes never go through authenticate.
declare global {
    // eslint-disable-next-line @typescript-eslint/no-namespace
    namespace Express {
        interface Request {
            user?: AuthenticatedUser;
        }
    }
}

// Matches "Bearer <token>". HTTP auth schemes are case-insensitive, hence the /i flag.
const BEARER_HEADER = /^Bearer\s+(\S+)$/i;

// A factory, so the TokenService is passed in (same dependency-injection style as AuthService).
export function createAuthenticate(tokens: TokenService) {
    return (req: Request, _res: Response, next: NextFunction): void => {
        // Indexing an array can give undefined, so check the token itself, not just the match.
        const token = BEARER_HEADER.exec(req.headers.authorization ?? '')?.[1];
        if (!token) {
            throw new UnauthorizedError('MISSING_TOKEN', 'Authentication required: send "Authorization: Bearer <token>"');
        }
        // Identity comes from the verified token, never from the request body.
        // verify() throws INVALID_TOKEN / TOKEN_EXPIRED, which errorHandler turns into a 401.
        req.user = tokens.verify(token);
        next();
    };
}