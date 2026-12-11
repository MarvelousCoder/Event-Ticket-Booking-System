import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
    await knex.schema.createTable('users', (t) => {
        t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
        t.text('name').notNullable();
        t.text('email').notNullable().unique();       // unique: two accounts can't share an email
        t.text('password_hash').notNullable();        // never the plain password
        t.text('role').notNullable().defaultTo('user');
        t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    });
    await knex.raw(`ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('user', 'admin'))`);
}

export async function down(knex: Knex): Promise<void> {
    await knex.schema.dropTable('users');
}