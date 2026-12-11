import { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors';
import { config } from '../config';

export function notFoundHandler(_req: Request, res: Response): void {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found' } });
}

// Express recognises error middleware by its 4 parameters, so keep all four.
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
    if (err instanceof AppError) {
        res.status(err.statusCode).json({ error: { code: err.code, message: err.message } });
        return;
    }
    // express.json() marks unparsable bodies with this type.
    if ((err as { type?: string })?.type === 'entity.parse.failed') {
        res.status(400).json({ error: { code: 'INVALID_JSON', message: 'Request body is not valid JSON' } });
        return;
    }
    if (!config.isTest) console.error(err);   // log details on the server only
    // Never leak internals (stack traces, SQL) to the client.
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' } });
}