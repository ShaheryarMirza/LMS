import { z } from 'zod';
import { Role, UserStatus } from '@prisma/client';

export const createStudentSchema = z.object({
  body: z.object({
    fullName: z.string().min(2, 'Full name must be at least 2 characters long'),
    studentId: z
      .string()
      .min(1, 'Student ID is required')
      .regex(/^[A-Za-z0-9_-]+$/, 'Student ID must be alphanumeric (may include hyphens or underscores)'),
    email: z.string().email('Invalid email address format').optional().or(z.literal('')),
    phoneNumber: z.string().min(1, 'Phone number is required'),
    password: z.string().min(6, 'Password must be at least 6 characters long'),
    address: z.string().optional(),
  }),
});

export const updateUserSchema = z.object({
  body: z.object({
    fullName: z.string().min(2, 'Full name must be at least 2 characters long').optional(),
    email: z.string().email('Invalid email address format').optional().or(z.literal('')),
    phoneNumber: z.string().optional(),
    address: z.string().optional(),
  }),
});

export const createInstructorSchema = z.object({
  body: z.object({
    fullName: z.string().min(2, 'Full name must be at least 2 characters long'),
    email: z.string().email('Invalid email address format'),
    phoneNumber: z.string().min(1, 'Phone number is required'),
    password: z.string().min(6, 'Password must be at least 6 characters long'),
    bio: z.string().optional(),
    address: z.string().optional(),
  }),
});

export const createAdminSchema = z.object({
  body: z.object({
    fullName: z.string().min(2, 'Full name must be at least 2 characters long'),
    email: z.string().email('Invalid email address format'),
    phoneNumber: z.string().min(1, 'Phone number is required'),
    password: z.string().min(6, 'Password must be at least 6 characters long'),
  }),
});

export const adminEnrollCourseSchema = z.object({
  body: z
    .object({
      studentId: z.string().optional(),
      userId: z.string().optional(),
      durationMonths: z.number().positive().optional(),
      customExpiresAt: z.string().optional(),
    })
    .refine((data) => !!(data.studentId || data.userId), {
      message: 'Either studentId or userId must be provided',
      path: ['studentId'],
    }),
});

export const adminEnrollBatchSchema = z.object({
  body: z
    .object({
      studentIds: z.array(z.string()).optional(),
      userIds: z.array(z.string()).optional(),
      durationMonths: z.number().positive().optional(),
      customExpiresAt: z.string().optional(),
    })
    .refine(
      (data) =>
        !!(
          (data.studentIds && data.studentIds.length > 0) ||
          (data.userIds && data.userIds.length > 0)
        ),
      {
        message: 'studentIds or userIds array must be provided with at least one entry',
        path: ['studentIds'],
      }
    ),
});

export const getUsersQuerySchema = z.object({
  query: z
    .object({
      role: z.nativeEnum(Role).optional(),
      status: z.nativeEnum(UserStatus).optional(),
      search: z.string().optional(),
      q: z.string().optional(),
      page: z.string().regex(/^\d+$/).transform(Number).optional(),
      limit: z.string().regex(/^\d+$/).transform(Number).optional(),
    })
    .optional(),
});

export const updateZoomIntegrationSchema = z.object({
  body: z.object({
    accountId: z.string().min(1, 'Account ID is required'),
    clientId: z.string().min(1, 'Client ID is required'),
    clientSecret: z.string().min(1, 'Client Secret is required'),
    webhookSecretToken: z.string().min(1, 'Webhook Secret Token is required'),
    isEnabled: z.boolean().default(true),
  }),
});

export const testZoomIntegrationSchema = z.object({
  body: z
    .object({
      accountId: z.string().optional(),
      clientId: z.string().optional(),
      clientSecret: z.string().optional(),
    })
    .optional(),
});

export type CreateStudentInput = z.infer<typeof createStudentSchema>['body'];
export type UpdateUserInput = z.infer<typeof updateUserSchema>['body'];
export type CreateInstructorInput = z.infer<typeof createInstructorSchema>['body'];
export type CreateAdminInput = z.infer<typeof createAdminSchema>['body'];
export type AdminEnrollCourseInput = z.infer<typeof adminEnrollCourseSchema>['body'];
export type AdminEnrollBatchInput = z.infer<typeof adminEnrollBatchSchema>['body'];
export type UpdateZoomIntegrationInput = z.infer<typeof updateZoomIntegrationSchema>['body'];
export type TestZoomIntegrationInput = z.infer<typeof testZoomIntegrationSchema>['body'];
