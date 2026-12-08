import { z } from 'zod';
import { LessonType, CourseAccessType } from '@prisma/client';

export const createCourseSchema = z.object({
  body: z.object({
    title: z.string().min(3, 'Title must be at least 3 characters long'),
    description: z.string().optional(),
    courseCode: z.string().trim().min(1).optional().nullable(),
    accessType: z.nativeEnum(CourseAccessType).optional().default(CourseAccessType.FREE),
    isPublished: z.boolean().optional().default(false),
  }),
});

export const updateCourseSchema = z.object({
  params: z.object({
    courseId: z.string().uuid('Invalid course ID format'),
  }),
  body: z.object({
    title: z.string().min(3, 'Title must be at least 3 characters long').optional(),
    description: z.string().optional().nullable(),
    courseCode: z.string().trim().min(1).optional().nullable(),
    accessType: z.nativeEnum(CourseAccessType).optional(),
    isPublished: z.boolean().optional(),
  }),
});

export const createModuleSchema = z.object({
  params: z.object({
    courseId: z.string().uuid('Invalid course ID format'),
  }),
  body: z.object({
    title: z.string().min(2, 'Module title must be at least 2 characters long'),
    orderIndex: z.number().int().min(0, 'Order index must be a non-negative integer'),
  }),
});

export const createLessonSchema = z.object({
  params: z.object({
    moduleId: z.string().uuid('Invalid module ID format'),
  }),
  body: z.object({
    title: z.string().min(2, 'Lesson title must be at least 2 characters long'),
    type: z.nativeEnum(LessonType, {
      errorMap: () => ({ message: 'Lesson type must be VIDEO, DOCUMENT, or QUIZ' }),
    }),
    orderIndex: z.number().int().min(0, 'Order index must be a non-negative integer'),
    prerequisiteLessonId: z.string().uuid().optional().nullable(),
  }),
});

export const enrollStudentSchema = z.object({
  params: z.object({
    courseId: z.string().uuid('Invalid course ID format'),
  }),
  body: z.object({
    email: z.string().email().optional(),
    userId: z.string().uuid().optional(),
    expiresAt: z.string().datetime().optional().nullable(),
  }),
});

export const enrollBatchSchema = z.object({
  params: z.object({
    courseId: z.string().uuid('Invalid course ID format'),
  }),
  body: z.object({
    emails: z.array(z.string().email()),
    expiresAt: z.string().datetime().optional().nullable(),
  }),
});

export type CreateCourseInput = z.infer<typeof createCourseSchema>['body'];
export type UpdateCourseInput = z.infer<typeof updateCourseSchema>['body'];
export type CreateModuleInput = z.infer<typeof createModuleSchema>['body'];
export type CreateLessonInput = z.infer<typeof createLessonSchema>['body'];
export type EnrollStudentInput = z.infer<typeof enrollStudentSchema>['body'];
export type EnrollBatchInput = z.infer<typeof enrollBatchSchema>['body'];
