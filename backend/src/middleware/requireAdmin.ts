import { NextFunction, Request, Response } from 'express';
import { ForbiddenError, UnauthorizedError } from '../errors';

// Must run AFTER authenticate, which is what sets req.user.
export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
    // Fail closed: if nobody set req.user, that is a wiring mistake, so deny instead of letting the request through.
    if (!req.user) {
        throw new UnauthorizedError('MISSING_TOKEN', 'Authentication required');
    }
    if (req.user.role !== 'admin') {
        throw new ForbiddenError('Admin access required');
    }
    next();
}