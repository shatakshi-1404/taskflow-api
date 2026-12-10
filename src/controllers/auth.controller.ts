import { LoginInput, RegisterInput } from '../schemas/auth.schema';
import * as authService from '../services/auth.service';
import { requireUser } from '../middleware/auth.middleware';
import { sendSuccess } from '../utils/api-response';
import { asyncHandler } from '../utils/async-handler';

export const register = asyncHandler(async (req, res) => {
  const result = await authService.register(req.body as RegisterInput);
  sendSuccess(res, 201, 'User registered successfully', result);
});

export const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body as LoginInput);
  sendSuccess(res, 200, 'Login successful', result);
});

export const me = asyncHandler(async (req, res) => {
  const user = await authService.getProfile(requireUser(req).id);
  sendSuccess(res, 200, 'Profile retrieved successfully', user);
});
