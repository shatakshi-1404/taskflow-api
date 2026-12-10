import { requireUser } from '../middleware/auth.middleware';
import { CreateTaskInput, ListTasksQuery, UpdateTaskInput } from '../schemas/task.schema';
import * as taskService from '../services/task.service';
import { sendSuccess } from '../utils/api-response';
import { asyncHandler } from '../utils/async-handler';

export const createTask = asyncHandler(async (req, res) => {
  const task = await taskService.createTask(requireUser(req).id, req.body as CreateTaskInput);
  sendSuccess(res, 201, 'Task created successfully', task);
});

export const listTasks = asyncHandler(async (req, res) => {
  const { tasks, meta } = await taskService.listTasks(
    requireUser(req).id,
    res.locals.query as ListTasksQuery,
  );
  sendSuccess(res, 200, 'Tasks retrieved successfully', tasks, meta);
});

export const getTask = asyncHandler(async (req, res) => {
  const task = await taskService.getTask(requireUser(req).id, req.params.id as string);
  sendSuccess(res, 200, 'Task retrieved successfully', task);
});

export const updateTask = asyncHandler(async (req, res) => {
  const task = await taskService.updateTask(
    requireUser(req).id,
    req.params.id as string,
    req.body as UpdateTaskInput,
  );
  sendSuccess(res, 200, 'Task updated successfully', task);
});

export const updateTaskStatus = asyncHandler(async (req, res) => {
  const { status } = req.body as Pick<UpdateTaskInput, 'status'>;
  const task = await taskService.updateTask(requireUser(req).id, req.params.id as string, { status });
  sendSuccess(res, 200, 'Task status updated successfully', task);
});

export const updateTaskPriority = asyncHandler(async (req, res) => {
  const { priority } = req.body as Pick<UpdateTaskInput, 'priority'>;
  const task = await taskService.updateTask(requireUser(req).id, req.params.id as string, {
    priority,
  });
  sendSuccess(res, 200, 'Task priority updated successfully', task);
});

export const deleteTask = asyncHandler(async (req, res) => {
  await taskService.deleteTask(requireUser(req).id, req.params.id as string);
  sendSuccess(res, 200, 'Task deleted successfully');
});
