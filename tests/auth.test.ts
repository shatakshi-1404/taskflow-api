import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { app } from '../src/app';
import { prisma } from '../src/config/database';
import { env } from '../src/config/env';
import { bearer, createUser, DEFAULT_PASSWORD, resetDatabase } from './helpers';

const REGISTER_URL = '/api/v1/auth/register';
const LOGIN_URL = '/api/v1/auth/login';
const ME_URL = '/api/v1/auth/me';

describe('Auth API', () => {
  beforeEach(resetDatabase);
  afterAll(async () => {
    await resetDatabase();
    await prisma.$disconnect();
  });

  describe('POST /register', () => {
    it('registers a user, normalizes email and never returns the password', async () => {
      const res = await request(app)
        .post(REGISTER_URL)
        .send({ name: 'Shatakshi', email: '  Shatakshi@Example.COM ', password: DEFAULT_PASSWORD });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toEqual(expect.any(String));
      expect(res.body.data.user.email).toBe('shatakshi@example.com');
      expect(res.body.data.user).not.toHaveProperty('password');
    });

    it('stores a bcrypt hash, not the plaintext password', async () => {
      await createUser('hash@example.com');
      const stored = await prisma.user.findUniqueOrThrow({ where: { email: 'hash@example.com' } });

      expect(stored.password).not.toBe(DEFAULT_PASSWORD);
      expect(await bcrypt.compare(DEFAULT_PASSWORD, stored.password)).toBe(true);
    });

    it('rejects a duplicate email with 409', async () => {
      await createUser('dup@example.com');
      const res = await request(app)
        .post(REGISTER_URL)
        .send({ name: 'Other', email: 'DUP@example.com', password: DEFAULT_PASSWORD });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
    });

    it('rejects an invalid email and a weak password with 400', async () => {
      const badEmail = await request(app)
        .post(REGISTER_URL)
        .send({ name: 'Test', email: 'not-an-email', password: DEFAULT_PASSWORD });
      const weakPassword = await request(app)
        .post(REGISTER_URL)
        .send({ name: 'Test', email: 'weak@example.com', password: 'short' });

      expect(badEmail.status).toBe(400);
      expect(badEmail.body.message).toBe('Validation failed');
      expect(weakPassword.status).toBe(400);
    });
  });

  describe('POST /login', () => {
    it('logs in with correct credentials', async () => {
      await createUser('login@example.com');
      const res = await request(app)
        .post(LOGIN_URL)
        .send({ email: 'login@example.com', password: DEFAULT_PASSWORD });

      expect(res.status).toBe(200);
      expect(res.body.data.token).toEqual(expect.any(String));
      expect(res.body.data.user).not.toHaveProperty('password');
    });

    it('rejects an incorrect password with 401', async () => {
      await createUser('wrongpw@example.com');
      const res = await request(app)
        .post(LOGIN_URL)
        .send({ email: 'wrongpw@example.com', password: 'WrongPassword1' });

      expect(res.status).toBe(401);
      expect(res.body.message).toBe('Invalid email or password');
    });

    it('rejects an unknown email with the same 401 message', async () => {
      const res = await request(app)
        .post(LOGIN_URL)
        .send({ email: 'nobody@example.com', password: DEFAULT_PASSWORD });

      expect(res.status).toBe(401);
      expect(res.body.message).toBe('Invalid email or password');
    });

    it('rejects a malformed email with 400', async () => {
      const res = await request(app).post(LOGIN_URL).send({ email: 'bad', password: 'x' });
      expect(res.status).toBe(400);
    });
  });

  describe('GET /me and JWT handling', () => {
    it('returns the authenticated user profile', async () => {
      const { token, user } = await createUser('me@example.com');
      const res = await request(app).get(ME_URL).set(bearer(token));

      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe(user.id);
      expect(res.body.data.email).toBe('me@example.com');
      expect(res.body.data).not.toHaveProperty('password');
    });

    it('rejects a missing token with 401', async () => {
      const res = await request(app).get(ME_URL);
      expect(res.status).toBe(401);
    });

    it('rejects an invalid token with 401', async () => {
      const res = await request(app).get(ME_URL).set(bearer('not.a.valid.token'));
      expect(res.status).toBe(401);
      expect(res.body.message).toBe('Invalid token');
    });

    it('rejects a token signed with the wrong secret', async () => {
      const forged = jwt.sign({}, 'another-secret-that-is-long-enough-123456', { subject: 'x' });
      const res = await request(app).get(ME_URL).set(bearer(forged));
      expect(res.status).toBe(401);
    });

    it('rejects an expired token with 401', async () => {
      const { user } = await createUser('expired@example.com');
      const expired = jwt.sign(
        { sub: user.id, exp: Math.floor(Date.now() / 1000) - 60 },
        env.JWT_SECRET,
      );
      const res = await request(app).get(ME_URL).set(bearer(expired));

      expect(res.status).toBe(401);
      expect(res.body.message).toBe('Token has expired');
    });
  });
});
