import bcrypt from 'bcryptjs';
import { config } from '../config';

// bcrypt adds a random "salt" to every hash, so two identical passwords get different hashes.
export const hashPassword = (plain: string): Promise<string> => bcrypt.hash(plain, config.bcryptRounds);
export const verifyPassword = (plain: string, hash: string): Promise<boolean> => bcrypt.compare(plain, hash);