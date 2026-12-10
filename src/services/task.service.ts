import { Prisma } from '@prisma/client';
import { prisma } from '../config/database';
import { CreateTaskInput, ListTasksQuery, UpdateTaskInput } from '../schemas/task.schema';
import { AppError } from '../utils/app-error';

const taskNotFound = (): AppError => new AppError(404, 'Task not found');

export const createTask = (userId: string, input: CreateTaskInput) =>
  prisma.task.create({ data: { ...input, userId } });

export const listTasks = async (userId: string, query: ListTasksQuery) => {
  const { page, limit, status, priority, search, sortBy, order } = query;

  const where: Prisma.TaskWhereInput = { userId };
  if (status) where.status = status;
  if (priority) where.priority = priority;
  if (search) {
    where.OR = [
      { title: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } },
    ];
  }

  const primarySort: Prisma.TaskOrderByWithRelationInput =
    sortBy === 'dueDate'
      ? { dueDate: { sort: order, nulls: 'last' } }
      : sortBy === 'updatedAt'
        ? { updatedAt: order }
        : { createdAt: order };

  const [total, tasks] = await prisma.$transaction([
    prisma.task.count({ where }),
    prisma.task.findMany({
      where,
      // id as tie-breaker keeps pagination stable
      orderBy: [primarySort, { id: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  const totalPages = Math.ceil(total / limit);
  return {
    tasks,
    meta: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  };
};

export const getTask = async (userId: string, id: string) => {
  const task = await prisma.task.findFirst({ where: { id, userId } });
  if (!task) throw taskNotFound();
  return task;
};

export const updateTask = async (userId: string, id: string, input: UpdateTaskInput) => {
  // Scoped by userId: a task owned by someone else matches nothing (count === 0).
  const result = await prisma.task.updateMany({ where: { id, userId }, data: input });
  if (result.count === 0) throw taskNotFound();
  return getTask(userId, id);
};

export const deleteTask = async (userId: string, id: string): Promise<void> => {
  const result = await prisma.task.deleteMany({ where: { id, userId } });
  if (result.count === 0) throw taskNotFound();
};
