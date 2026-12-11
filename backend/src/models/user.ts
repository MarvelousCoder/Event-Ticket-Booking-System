export type Role = 'user' | 'admin';

// The full user as stored (includes the password hash, so it must never leave the server).
export interface User {
    id: string;
    name: string;
    email: string;
    passwordHash: string;
    role: Role;
    createdAt: Date;
}

// The safe version we are allowed to send to clients.
export type PublicUser = Pick<User, 'id' | 'name' | 'email' | 'role'>;

// Whitelist the fields explicitly, so a new sensitive column can't leak by accident.
export function toPublicUser(user: User): PublicUser {
    return { id: user.id, name: user.name, email: user.email, role: user.role };
}