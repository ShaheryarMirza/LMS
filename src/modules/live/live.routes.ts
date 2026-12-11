import { Router } from 'express';
import { liveController } from './live.controller';
import { authenticate, requireRole } from '../../middlewares/authMiddleware';
import { Role } from '@prisma/client';

const router = Router();

// 1. Create a live session (Instructor / Super Admin)
router.post(
  '/sessions',
  authenticate,
  requireRole([Role.INSTRUCTOR, Role.SUPER_ADMIN]),
  liveController.createSession
);

// 2. Query active live sessions for authenticated user
router.get(
  '/sessions/active',
  authenticate,
  liveController.getActiveSessions
);

// 2b. Query scheduled live sessions for authenticated user
router.get(
  '/sessions/scheduled',
  authenticate,
  liveController.getScheduledSessions
);

// 3. Query active live session for a specific course
router.get(
  '/courses/:courseId/active',
  authenticate,
  liveController.getCourseActiveSession
);

// 4. Retrieve specific live session metadata
router.get(
  '/sessions/:sessionId',
  authenticate,
  liveController.getSession
);

// 4b. Start a scheduled live session (Instructor / Super Admin)
router.post(
  '/sessions/:sessionId/start',
  authenticate,
  requireRole([Role.INSTRUCTOR, Role.SUPER_ADMIN]),
  liveController.startSession
);

// 5. Join LiveKit room: generate student / instructor AccessToken
router.post(
  '/sessions/:sessionId/join',
  authenticate,
  liveController.joinSession
);

// 6. End LiveKit session (Instructor / Super Admin)
router.post(
  '/sessions/:sessionId/end',
  authenticate,
  requireRole([Role.INSTRUCTOR, Role.SUPER_ADMIN]),
  liveController.endSession
);

export const liveRouter = router;
