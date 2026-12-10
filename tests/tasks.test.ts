import request from 'supertest';
import { app } from '../src/app';
import { prisma } from '../src/config/database';
import { bearer, createTask, createUser, resetDatabase } from './helpers';

const TASKS_URL = '/api/v1/tasks';
const MISSING_ID = '00000000-0000-4000-8000-000000000000';

describe('Tasks API', () => {
  let token: string;

  beforeEach(async () => {
    await resetDatabase();
    ({ token } = await createUser('owner@example.com'));
  });

  afterAll(async () => {
    await resetDatabase();
    await prisma.$disconnect();
  });

  describe('create and read', () => {
    it('creates a task with default status and priority', async () => {
      const res = await createTask(token, { title: 'Finish assignment' });

      expect(res.status).toBe(201);
      expect(res.body.data).toMatchObject({
        title: 'Finish assignment',
        status: 'PENDING',
        priority: 'MEDIUM',
      });
    });

    it('rejects task creation without a title', async () => {
      const res = await createTask(token, { description: 'no title' });
      expect(res.status).toBe(400);
    });

    it('retrieves all tasks of the user with pagination metadata', async () => {
      await createTask(token, { title: 'One' });
      await createTask(token, { title: 'Two' });
      const res = await request(app).get(TASKS_URL).set(bearer(token));

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(2);
      expect(res.body.meta).toMatchObject({ page: 1, limit: 10, total: 2, totalPages: 1 });
    });

    it('retrieves an individual task', async () => {
      const created = await createTask(token, { title: 'Single' });
      const res = await request(app).get(`${TASKS_URL}/${created.body.data.id}`).set(bearer(token));

      expect(res.status).toBe(200);
      expect(res.body.data.title).toBe('Single');
    });

    it('returns 400 for an invalid task id and 404 for a missing one', async () => {
      const invalid = await request(app).get(`${TASKS_URL}/not-a-uuid`).set(bearer(token));
      const missing = await request(app).get(`${TASKS_URL}/${MISSING_ID}`).set(bearer(token));

      expect(invalid.status).toBe(400);
      expect(missing.status).toBe(404);
    });
  });

  describe('update and delete', () => {
    it('updates a task', async () => {
      const created = await createTask(token, { title: 'Old' });
      const res = await request(app)
        .put(`${TASKS_URL}/${created.body.data.id}`)
        .set(bearer(token))
        .send({ title: 'New', description: 'Updated', dueDate: '2030-01-01T00:00:00.000Z' });

      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({ title: 'New', description: 'Updated' });
      expect(res.body.data.dueDate).toBe('2030-01-01T00:00:00.000Z');
    });

    it('does not allow changing ownership via update', async () => {
      const other = await createUser('other@example.com');
      const created = await createTask(token, { title: 'Mine' });
      const res = await request(app)
        .put(`${TASKS_URL}/${created.body.data.id}`)
        .set(bearer(token))
        .send({ userId: other.user.id });

      expect(res.status).toBe(400);
    });

    it('deletes a task', async () => {
      const created = await createTask(token, { title: 'Delete me' });
      const res = await request(app).delete(`${TASKS_URL}/${created.body.data.id}`).set(bearer(token));
      const after = await request(app).get(`${TASKS_URL}/${created.body.data.id}`).set(bearer(token));

      expect(res.status).toBe(200);
      expect(after.status).toBe(404);
    });

    it('updates status independently', async () => {
      const created = await createTask(token, { title: 'Status' });
      const res = await request(app)
        .patch(`${TASKS_URL}/${created.body.data.id}/status`)
        .set(bearer(token))
        .send({ status: 'COMPLETED' });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('COMPLETED');
    });

    it('updates priority independently', async () => {
      const created = await createTask(token, { title: 'Priority' });
      const res = await request(app)
        .patch(`${TASKS_URL}/${created.body.data.id}/priority`)
        .set(bearer(token))
        .send({ priority: 'HIGH' });

      expect(res.status).toBe(200);
      expect(res.body.data.priority).toBe('HIGH');
    });

    it('rejects an invalid status and an invalid priority', async () => {
      const created = await createTask(token, { title: 'Invalid' });
      const badStatus = await request(app)
        .patch(`${TASKS_URL}/${created.body.data.id}/status`)
        .set(bearer(token))
        .send({ status: 'DONE' });
      const badPriority = await request(app)
        .patch(`${TASKS_URL}/${created.body.data.id}/priority`)
        .set(bearer(token))
        .send({ priority: 'URGENT' });

      expect(badStatus.status).toBe(400);
      expect(badPriority.status).toBe(400);
    });
  });

  describe('filtering, search, sorting and pagination', () => {
    beforeEach(async () => {
      await createTask(token, { title: 'Write assignment', priority: 'HIGH', status: 'PENDING' });
      await createTask(token, { title: 'Buy groceries', priority: 'LOW', status: 'COMPLETED' });
      await createTask(token, {
        title: 'Read book',
        description: 'Finish the assignment reading',
        priority: 'LOW',
        status: 'IN_PROGRESS',
      });
    });

    it('filters by status', async () => {
      const res = await request(app).get(`${TASKS_URL}?status=PENDING`).set(bearer(token));
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].title).toBe('Write assignment');
    });

    it('filters by priority', async () => {
      const res = await request(app).get(`${TASKS_URL}?priority=LOW`).set(bearer(token));
      expect(res.body.data).toHaveLength(2);
    });

    it('filters by status and priority together', async () => {
      const res = await request(app)
        .get(`${TASKS_URL}?status=COMPLETED&priority=LOW`)
        .set(bearer(token));
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].title).toBe('Buy groceries');
    });

    it('searches title and description case-insensitively', async () => {
      const res = await request(app).get(`${TASKS_URL}?search=ASSIGNMENT`).set(bearer(token));
      expect(res.body.data.map((t: { title: string }) => t.title).sort()).toEqual([
        'Read book',
        'Write assignment',
      ]);
    });

    it('paginates results', async () => {
      const res = await request(app).get(`${TASKS_URL}?page=2&limit=2`).set(bearer(token));

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.meta).toMatchObject({
        page: 2,
        limit: 2,
        total: 3,
        totalPages: 2,
        hasNextPage: false,
        hasPreviousPage: true,
      });
    });

    it('sorts by createdAt ascending', async () => {
      const res = await request(app)
        .get(`${TASKS_URL}?sortBy=createdAt&order=asc`)
        .set(bearer(token));
      expect(res.body.data[0].title).toBe('Write assignment');
    });

    it('rejects invalid query parameters', async () => {
      const res = await request(app).get(`${TASKS_URL}?status=NOPE&limit=1000`).set(bearer(token));
      expect(res.status).toBe(400);
    });
  });

  describe('authorization', () => {
    it('blocks unauthenticated access to all task routes', async () => {
      const responses = await Promise.all([
        request(app).get(TASKS_URL),
        request(app).post(TASKS_URL).send({ title: 'x' }),
        request(app).get(`${TASKS_URL}/${MISSING_ID}`),
        request(app).put(`${TASKS_URL}/${MISSING_ID}`).send({ title: 'x' }),
        request(app).delete(`${TASKS_URL}/${MISSING_ID}`),
      ]);
      responses.forEach((res) => expect(res.status).toBe(401));
    });

    describe("User B accessing User A's task", () => {
      let taskId: string;
      let tokenB: string;

      beforeEach(async () => {
        const created = await createTask(token, { title: "A's private task" });
        taskId = created.body.data.id;
        ({ token: tokenB } = await createUser('userb@example.com'));
      });

      it('cannot retrieve it', async () => {
        const res = await request(app).get(`${TASKS_URL}/${taskId}`).set(bearer(tokenB));
        expect(res.status).toBe(404);
      });

      it('cannot update it', async () => {
        const res = await request(app)
          .put(`${TASKS_URL}/${taskId}`)
          .set(bearer(tokenB))
          .send({ title: 'Hacked' });
        const original = await request(app).get(`${TASKS_URL}/${taskId}`).set(bearer(token));

        expect(res.status).toBe(404);
        expect(original.body.data.title).toBe("A's private task");
      });

      it('cannot delete it', async () => {
        const res = await request(app).delete(`${TASKS_URL}/${taskId}`).set(bearer(tokenB));
        const original = await request(app).get(`${TASKS_URL}/${taskId}`).set(bearer(token));

        expect(res.status).toBe(404);
        expect(original.status).toBe(200);
      });

      it('does not see it in their task list', async () => {
        const res = await request(app).get(TASKS_URL).set(bearer(tokenB));
        expect(res.body.data).toHaveLength(0);
      });
    });
  });
});
