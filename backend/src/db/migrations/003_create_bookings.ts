import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
    await knex.schema.createTable('bookings', (t) => {
        t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
        // RESTRICT: an event that has bookings cannot be deleted by accident.
        t.uuid('user_id').notNullable().references('id').inTable('users').onDelete('RESTRICT');
        t.uuid('event_id').notNullable().references('id').inTable('events').onDelete('RESTRICT');
        t.integer('tickets').notNullable();
        t.integer('unit_price_minor').notNullable();    // price AT BOOKING TIME (snapshot)
        t.integer('total_price_minor').notNullable();   // unit price x tickets, stored not recomputed
        t.text('status').notNullable().defaultTo('confirmed');
        t.timestamp('booked_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
        t.timestamp('cancelled_at', { useTz: true });   // empty until cancelled
        t.index('user_id');                             // "my bookings" lookups
        t.index('event_id');
    });
    await knex.raw(`ALTER TABLE bookings ADD CONSTRAINT bookings_tickets_check CHECK (tickets >= 1)`);
    await knex.raw(`ALTER TABLE bookings ADD CONSTRAINT bookings_status_check CHECK (status IN ('confirmed', 'cancelled'))`);
}

export async function down(knex: Knex): Promise<void> {
    await knex.schema.dropTable('bookings');
}