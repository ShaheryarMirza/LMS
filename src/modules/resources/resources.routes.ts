import { Router } from 'express';
import { resourcesController } from './resources.controller';
import { authenticate, requireRole } from '../../middlewares/authMiddleware';
import { uploadResourceMiddleware } from '../../middlewares/uploadMiddleware';
import { Role } from '@prisma/client';

const resourcesRouter = Router({ mergeParams: true });
const singleResourceRouter = Router();

resourcesRouter.post(
  '/',
  authenticate,
  requireRole([Role.INSTRUCTOR, Role.SUPER_ADMIN]),
  uploadResourceMiddleware.single('file'),
  resourcesController.uploadResource
);

resourcesRouter.get('/', authenticate, resourcesController.getLessonResources);

singleResourceRouter.delete(
  '/:resourceId',
  authenticate,
  requireRole([Role.INSTRUCTOR, Role.SUPER_ADMIN]),
  resourcesController.deleteResource
);

export { resourcesRouter, singleResourceRouter };
