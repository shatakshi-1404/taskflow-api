import bcrypt from 'bcrypt';
import { env } from '../config/env';

export const hashPassword = (plain: string): Promise<string> =>
  bcrypt.hash(plain, env.BCRYPT_SALT_ROUNDS);

export const comparePassword = (plain: string, hash: string): Promise<boolean> =>
  bcrypt.compare(plain, hash);

/** Compared against when a login email does not exist, so response timing doesn't reveal valid emails. */
export const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', 10);
