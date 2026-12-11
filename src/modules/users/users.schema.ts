import { z } from 'zod';

export const updateProfileSchema = z.object({
  body: z.object({
    email: z.string().email('Invalid email address format').optional().or(z.literal('')),
    address: z.string().optional(),
    phoneNumber: z.string().optional(),
    bio: z.string().optional(),
  }),
});

export const changePasswordSchema = z.object({
  body: z.object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z.string().min(6, 'New password must be at least 6 characters long'),
  }),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>['body'];
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>['body'];
