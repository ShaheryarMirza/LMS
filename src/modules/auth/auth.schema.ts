import { z } from 'zod';
import { DeviceType, Role } from '@prisma/client';

export const registerSchema = z.object({
  body: z.object({
    email: z.string().email('Invalid email address format').optional(),
    password: z.string().min(6, 'Password must be at least 6 characters long'),
    fullName: z.string().min(2, 'Full name must be at least 2 characters long'),
    role: z.nativeEnum(Role).optional().default(Role.STUDENT),
  }),
});

export const applyInstructorSchema = z.object({
  body: z.object({
    email: z.string().email('Invalid email address format'),
    password: z.string().min(6, 'Password must be at least 6 characters long'),
    fullName: z.string().min(2, 'Full name must be at least 2 characters long'),
  }),
});

export const loginSchema = z.object({
  body: z
    .object({
      identifier: z.string().optional(),
      email: z.string().optional(),
      password: z.string().min(1, 'Password is required'),
      deviceInfo: z
        .object({
          deviceHash: z.string().min(1, 'Device hash is required'),
          deviceName: z.string().min(1, 'Device name is required'),
          deviceType: z.nativeEnum(DeviceType),
        })
        .optional(),
    })
    .refine((data) => !!(data.identifier || data.email), {
      message: 'Identifier or email is required',
      path: ['identifier'],
    }),
});

export type RegisterInput = z.infer<typeof registerSchema>['body'];
export type ApplyInstructorInput = z.infer<typeof applyInstructorSchema>['body'];
export type LoginInput = z.infer<typeof loginSchema>['body'];
