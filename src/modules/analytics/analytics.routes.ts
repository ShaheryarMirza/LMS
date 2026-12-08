import { Router } from 'express';
import { analyticsController } from './analytics.controller';
import { authenticate, requireRole } from '../../middlewares/authMiddleware';
import { Role } from '@prisma/client';

const router = Router();

router.get(
  '/courses/:courseId',
  authenticate,
  requireRole([Role.INSTRUCTOR, Role.ADMIN, Role.SUPER_ADMIN]),
  analyticsController.getCourseAnalytics
);

export const analyticsRouter = router;
