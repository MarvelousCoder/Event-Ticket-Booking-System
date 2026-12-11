import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
    await knex.schema.createTable('events', (t) => {
        t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
        t.text('code').notNullable().unique();        // business rule: event code is unique
        t.text('name').notNullable();
        t.text('venue').notNullable();
        t.text('category').notNullable();
        t.timestamp('starts_at', { useTz: true }).notNullable();   // stored in UTC
        t.integer('ticket_price_minor').notNullable();             // whole minor units (paise), never floats
        t.integer('seats_available').notNullable();
        t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
        t.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
        t.index('starts_at');                         // speeds up "upcoming events" and date-range search
    });
    // Last line of defence: even a bug in our code cannot make seats negative or prices negative.
    await knex.raw(`ALTER TABLE events ADD CONSTRAINT events_seats_check CHECK (seats_available >= 0)`);
    await knex.raw(`ALTER TABLE events ADD CONSTRAINT events_price_check CHECK (ticket_price_minor >= 0)`);
}

export async function down(knex: Knex): Promise<void> {
    await knex.schema.dropTable('events');
}