import { z } from 'zod';

export const createThreadSchema = z.object({
  params: z.object({
    courseId: z.string().uuid('Invalid course ID format'),
  }),
  body: z.object({
    title: z.string().min(3, 'Title must be at least 3 characters long'),
    content: z.string().min(5, 'Content must be at least 5 characters long'),
  }),
});

export const getThreadsSchema = z.object({
  params: z.object({
    courseId: z.string().uuid('Invalid course ID format'),
  }),
  query: z.object({
    page: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 1)),
    limit: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 10)),
  }),
});

export const createReplySchema = z.object({
  params: z.object({
    threadId: z.string().uuid('Invalid thread ID format'),
  }),
  body: z.object({
    content: z.string().min(1, 'Reply content cannot be empty'),
  }),
});

export type CreateThreadInput = z.infer<typeof createThreadSchema>['body'];
export type CreateReplyInput = z.infer<typeof createReplySchema>['body'];
