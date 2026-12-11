import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/apiResponse';
import { hashPassword, comparePassword } from '../../utils/hashing';
import { UpdateProfileInput, ChangePasswordInput } from './users.schema';

export class UsersService {
  async getProfile(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        studentId: true,
        email: true,
        fullName: true,
        phoneNumber: true,
        address: true,
        bio: true,
        role: true,
        status: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      throw new AppError('User not found', 404);
    }

    return user;
  }

  async updateProfile(userId: string, input: UpdateProfileInput) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new AppError('User not found', 404);
    }

    let nextEmail: string | null | undefined = undefined;
    if (input.email !== undefined) {
      const trimmedEmail = input.email.trim().toLowerCase();
      if (trimmedEmail) {
        const existingEmailUser = await prisma.user.findFirst({
          where: {
            email: { equals: trimmedEmail, mode: 'insensitive' },
            id: { not: userId },
          },
        });
        if (existingEmailUser) {
          throw new AppError('This email address is already in use by another account', 409);
        }
        nextEmail = trimmedEmail;
      } else if (user.role === 'STUDENT') {
        nextEmail = null;
      }
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        email: nextEmail,
        address: input.address !== undefined ? input.address.trim() || null : undefined,
        phoneNumber: input.phoneNumber !== undefined ? input.phoneNumber.trim() || null : undefined,
        bio: input.bio !== undefined ? input.bio.trim() || null : undefined,
      },
      select: {
        id: true,
        studentId: true,
        email: true,
        fullName: true,
        phoneNumber: true,
        address: true,
        bio: true,
        role: true,
        status: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return updated;
  }

  async changePassword(userId: string, input: ChangePasswordInput) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new AppError('User not found', 404);
    }

    const isMatch = await comparePassword(input.currentPassword, user.passwordHash);
    if (!isMatch) {
      throw new AppError('Incorrect current password', 400);
    }

    const newHashed = await hashPassword(input.newPassword);

    await prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash: newHashed,
      },
    });

    return { success: true, message: 'Password changed successfully' };
  }
}

export const usersService = new UsersService();
