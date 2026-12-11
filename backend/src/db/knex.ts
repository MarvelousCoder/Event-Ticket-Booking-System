import knex from 'knex';
import { config } from '../config';

// One shared connection pool for the whole app.
export const db = knex({ client: 'pg', connection: config.databaseUrl });