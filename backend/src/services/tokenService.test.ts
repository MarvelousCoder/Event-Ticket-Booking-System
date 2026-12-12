import jwt from 'jsonwebtoken';
import { TokenService } from './tokenService';
import { UnauthorizedError } from '../errors';
import { config } from '../config';

// Asserts that fn throws our UnauthorizedError with the given machine-readable code.
function expectUnauthorized(fn: () => unknown, code: string): void {
    try {
        fn();
    } catch (error) {
        expect(error).toBeInstanceOf(UnauthorizedError);
        expect((error as UnauthorizedError).code).toBe(code);
        return;
    }
    throw new Error(`Expected UnauthorizedError(${code}) but nothing was thrown`);
}

describe('TokenService.verify', () => {
    const tokens = new TokenService();
    const userId = '3f1c2b9e-0000-4000-8000-000000000001';

    it('returns the id and role from a token it signed', () => {
        const token = tokens.sign({ id: userId, role: 'user' });

        expect(tokens.verify(token)).toEqual({ id: userId, role: 'user' });
    });

    it('keeps the admin role', () => {
        const token = tokens.sign({ id: userId, role: 'admin' });

        expect(tokens.verify(token)).toEqual({ id: userId, role: 'admin' });
    });

    it('rejects an expired token with TOKEN_EXPIRED', () => {
        // A negative lifetime produces a token that is already expired.
        const expired = jwt.sign({ role: 'user' }, config.jwtSecret, { subject: userId, expiresIn: -10 });

        expectUnauthorized(() => tokens.verify(expired), 'TOKEN_EXPIRED');
    });

    it('rejects a token signed with a different secret', () => {
        const forged = jwt.sign({ role: 'admin' }, 'some-other-secret', { subject: userId });

        expectUnauthorized(() => tokens.verify(forged), 'INVALID_TOKEN');
    });

    it('rejects an unsigned token (alg "none" attack)', () => {
        const unsigned = jwt.sign({ role: 'admin' }, '', { subject: userId, algorithm: 'none' });

        expectUnauthorized(() => tokens.verify(unsigned), 'INVALID_TOKEN');
    });

    it('rejects a validly signed token that has no subject', () => {
        const noSubject = jwt.sign({ role: 'user' }, config.jwtSecret);

        expectUnauthorized(() => tokens.verify(noSubject), 'INVALID_TOKEN');
    });

    it('rejects a validly signed token with an unknown role', () => {
        const badRole = jwt.sign({ role: 'superuser' }, config.jwtSecret, { subject: userId });

        expectUnauthorized(() => tokens.verify(badRole), 'INVALID_TOKEN');
    });

    it.each([
        ['an empty string', ''],
        ['random text', 'not-a-jwt'],
        ['a truncated token', 'abc.def'],
    ])('rejects %s', (_label, garbage) => {
        expectUnauthorized(() => tokens.verify(garbage), 'INVALID_TOKEN');
    });
});