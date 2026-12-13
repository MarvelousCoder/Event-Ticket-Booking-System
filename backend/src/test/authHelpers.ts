// NOTE: shared by every protected - route test
import { TokenService } from '../services/tokenService';
import { Role } from '../models/user';

const tokens = new TokenService();

// Builds a valid "Authorization" header for a caller with the given role,
// so route tests don't repeat token boilerplate.
export function authHeader(role: Role, userId = '3f1c2b9e-0000-4000-8000-000000000001'): string {
    return `Bearer ${tokens.sign({ id: userId, role })}`;
}