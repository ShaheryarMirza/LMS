import { Router } from 'express';
import { forumController } from './forum.controller';
import { validateRequest } from '../../middlewares/validateRequest';
import {
  createThreadSchema,
  createReplySchema,
  getThreadsSchema,
} from './forum.schema';
import { authenticate, requireRole } from '../../middlewares/authMiddleware';
import { Role } from '@prisma/client';

const courseForumRouter = Router({ mergeParams: true });
const forumRouter = Router();

// Course forum routes: /api/v1/courses/:courseId/forum
courseForumRouter.post(
  '/threads',
  authenticate,
  validateRequest(createThreadSchema),
  forumController.createThread
);

courseForumRouter.get(
  '/threads',
  authenticate,
  validateRequest(getThreadsSchema),
  forumController.getCourseThreads
);

// General forum routes: /api/v1/forum
forumRouter.get(
  '/instructor-threads',
  authenticate,
  requireRole([Role.INSTRUCTOR, Role.SUPER_ADMIN]),
  forumController.getInstructorThreads
);

forumRouter.get('/threads/:threadId', authenticate, forumController.getThreadById);

forumRouter.post(
  '/threads/:threadId/replies',
  authenticate,
  validateRequest(createReplySchema),
  forumController.createReply
);

forumRouter.delete('/threads/:threadId', authenticate, forumController.deleteThread);

forumRouter.patch('/threads/:threadId/pin', authenticate, forumController.togglePinThread);

forumRouter.delete('/replies/:replyId', authenticate, forumController.deleteReply);

export { courseForumRouter, forumRouter };
