import { Prisma, User } from '@prisma/client';
import { prisma } from '../config/database';
import { LoginInput, RegisterInput } from '../schemas/auth.schema';
import { AppError } from '../utils/app-error';
import { signToken } from '../utils/jwt';
import { comparePassword, DUMMY_HASH, hashPassword } from '../utils/password';

const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

const toPublicUser = (user: User) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

export const register = async (input: RegisterInput) => {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });
  if (existing) {
    throw new AppError(409, 'Email is already registered');
  }

  const password = await hashPassword(input.password);
  const user = await prisma.user.create({
    data: { name: input.name, email: input.email, password },
    select: publicUserSelect,
  });

  return { user, token: signToken(user.id) };
};

export const login = async (input: LoginInput) => {
  const user = await prisma.user.findUnique({ where: { email: input.email } });

  // Always run a bcrypt comparison so timing doesn't reveal whether the email exists.
  const passwordValid = await comparePassword(input.password, user?.password ?? DUMMY_HASH);
  if (!user || !passwordValid) {
    throw new AppError(401, 'Invalid email or password');
  }

  return { user: toPublicUser(user), token: signToken(user.id) };
};

export const getProfile = async (userId: string) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: publicUserSelect,
  });
  if (!user) {
    throw new AppError(401, 'Authentication required');
  }
  return user;
};
