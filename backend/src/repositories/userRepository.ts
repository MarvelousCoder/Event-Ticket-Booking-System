import { db } from '../db/knex';
import { Role, User } from '../models/user';

// Shape of a row in the "users" table (snake_case, as in the database).
interface UserRow {
    id: string; name: string; email: string;
    password_hash: string; role: Role; created_at: Date;
}

// Translate a database row into our domain object (camelCase).
function toUser(row: UserRow): User {
    return {
        id: row.id, name: row.name, email: row.email,
        passwordHash: row.password_hash, role: row.role, createdAt: row.created_at,
    };
}

export interface NewUser { name: string; email: string; passwordHash: string; role: Role }

// The only place that talks SQL about users.
export class UserRepository {
    async create(data: NewUser): Promise<User> {
        const [row] = await db('users')
            .insert({ name: data.name, email: data.email, password_hash: data.passwordHash, role: data.role })
            .returning('*');
        return toUser(row as UserRow);
    }

    async findByEmail(email: string): Promise<User | undefined> {
        const row = await db('users').where({ email }).first();
        return row ? toUser(row as UserRow) : undefined;
    }

    // Changes only the role; used when promoting an existing account to admin.
    async updateRole(id: string, role: Role): Promise<User> {
        const [row] = await db('users').where({ id }).update({ role }).returning('*');
        return toUser(row as UserRow);
    }
}