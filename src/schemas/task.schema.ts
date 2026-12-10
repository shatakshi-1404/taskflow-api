import { TaskPriority, TaskStatus } from '@prisma/client';
import { z } from 'zod';

const statusSchema = z.nativeEnum(TaskStatus);
const prioritySchema = z.nativeEnum(TaskPriority);

const dueDateSchema = z
  .string()
  .datetime({ offset: true, message: 'dueDate must be an ISO 8601 date-time' })
  .transform((value) => new Date(value));

const taskFields = {
  title: z.string().trim().min(1, 'Title is required').max(200),
  description: z.string().trim().max(2000).nullable(),
  status: statusSchema,
  priority: prioritySchema,
  dueDate: dueDateSchema.nullable(),
};

export const createTaskSchema = z
  .object({
    title: taskFields.title,
    description: taskFields.description.optional(),
    status: taskFields.status.optional(),
    priority: taskFields.priority.optional(),
    dueDate: taskFields.dueDate.optional(),
  })
  .strict();

// strict(): unknown keys (e.g. userId, id) are rejected, so ownership can't be modified.
export const updateTaskSchema = z
  .object(taskFields)
  .partial()
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

export const updateStatusSchema = z.object({ status: statusSchema }).strict();
export const updatePrioritySchema = z.object({ priority: prioritySchema }).strict();

export const taskIdParamSchema = z.object({
  id: z.string().uuid('Task id must be a valid UUID'),
});

export const listTasksQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    status: statusSchema.optional(),
    priority: prioritySchema.optional(),
    search: z.string().trim().min(1).max(100).optional(),
    sortBy: z.enum(['createdAt', 'updatedAt', 'dueDate']).default('createdAt'),
    order: z.enum(['asc', 'desc']).default('desc'),
  })
  .strict();

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type ListTasksQuery = z.infer<typeof listTasksQuerySchema>;
