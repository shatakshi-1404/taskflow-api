import { Router } from 'express';
import {
  createTask,
  deleteTask,
  getTask,
  listTasks,
  updateTask,
  updateTaskPriority,
  updateTaskStatus,
} from '../controllers/task.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import {
  createTaskSchema,
  listTasksQuerySchema,
  taskIdParamSchema,
  updatePrioritySchema,
  updateStatusSchema,
  updateTaskSchema,
} from '../schemas/task.schema';

const router = Router();

// Every task route requires a valid JWT
router.use(authenticate);

router.post('/', validate({ body: createTaskSchema }), createTask);
router.get('/', validate({ query: listTasksQuerySchema }), listTasks);
router.get('/:id', validate({ params: taskIdParamSchema }), getTask);
router.put('/:id', validate({ params: taskIdParamSchema, body: updateTaskSchema }), updateTask);
router.delete('/:id', validate({ params: taskIdParamSchema }), deleteTask);
router.patch(
  '/:id/status',
  validate({ params: taskIdParamSchema, body: updateStatusSchema }),
  updateTaskStatus,
);
router.patch(
  '/:id/priority',
  validate({ params: taskIdParamSchema, body: updatePrioritySchema }),
  updateTaskPriority,
);

export default router;
