import request from 'supertest';
import { app } from '../src/app';
import { prisma } from '../src/config/database';

export const DEFAULT_PASSWORD = 'Password123';

/** Safety guard: refuse to wipe tables unless the DB name contains "test". */
export const resetDatabase = async (): Promise<void> => {
  if (!process.env.DATABASE_URL?.includes('test')) {
    throw new Error('Refusing to clean database: DATABASE_URL does not point to a test database');
  }
  await prisma.task.deleteMany();
  await prisma.user.deleteMany();
};

export const createUser = async (email: string, name = 'Test User') => {
  const res = await request(app)
    .post('/api/v1/auth/register')
    .send({ name, email, password: DEFAULT_PASSWORD });
  return {
    token: res.body.data.token as string,
    user: res.body.data.user as { id: string; email: string },
  };
};

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

export const createTask = (token: string, body: Record<string, unknown>) =>
  request(app).post('/api/v1/tasks').set(bearer(token)).send(body);
