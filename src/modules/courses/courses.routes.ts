import { Router } from 'express';
import { coursesController } from './courses.controller';
import { validateRequest } from '../../middlewares/validateRequest';
import {
  createCourseSchema,
  updateCourseSchema,
  createModuleSchema,
  createLessonSchema,
  enrollStudentSchema,
  enrollBatchSchema,
} from './courses.schema';
import { authenticate, requireRole, optionalAuth } from '../../middlewares/authMiddleware';
import { Role } from '@prisma/client';

const coursesRouter = Router();
const modulesRouter = Router();

// Course routes
coursesRouter.get('/', optionalAuth, coursesController.getCourses);
coursesRouter.get('/:courseId', optionalAuth, coursesController.getCourseById);

coursesRouter.post(
  '/',
  authenticate,
  requireRole([Role.INSTRUCTOR, Role.SUPER_ADMIN]),
  validateRequest(createCourseSchema),
  coursesController.createCourse
);

coursesRouter.patch(
  '/:courseId',
  authenticate,
  requireRole([Role.INSTRUCTOR, Role.SUPER_ADMIN]),
  validateRequest(updateCourseSchema),
  coursesController.updateCourse
);

coursesRouter.patch(
  '/:courseId/status',
  authenticate,
  requireRole([Role.INSTRUCTOR, Role.SUPER_ADMIN]),
  coursesController.updateCourseStatus
);

coursesRouter.post(
  '/:courseId/modules',
  authenticate,
  requireRole([Role.INSTRUCTOR, Role.SUPER_ADMIN]),
  validateRequest(createModuleSchema),
  coursesController.addModule
);

coursesRouter.post(
  '/:courseId/enroll',
  authenticate,
  coursesController.enrollCourse
);

coursesRouter.post(
  '/:courseId/enroll-student',
  authenticate,
  requireRole([Role.INSTRUCTOR, Role.ADMIN, Role.SUPER_ADMIN]),
  validateRequest(enrollStudentSchema),
  coursesController.adminEnrollStudent
);

coursesRouter.post(
  '/:courseId/enroll-batch',
  authenticate,
  requireRole([Role.INSTRUCTOR, Role.ADMIN, Role.SUPER_ADMIN]),
  validateRequest(enrollBatchSchema),
  coursesController.adminEnrollBatch
);

coursesRouter.delete(
  '/:courseId/enrollments/:userId',
  authenticate,
  requireRole([Role.INSTRUCTOR, Role.ADMIN, Role.SUPER_ADMIN]),
  coursesController.revokeEnrollment
);

coursesRouter.get(
  '/:courseId/roster',
  authenticate,
  requireRole([Role.INSTRUCTOR, Role.ADMIN, Role.SUPER_ADMIN]),
  coursesController.getCourseRoster
);

coursesRouter.delete(
  '/:courseId',
  authenticate,
  requireRole([Role.INSTRUCTOR, Role.SUPER_ADMIN]),
  coursesController.deleteCourse
);

// Module routes
modulesRouter.post(
  '/:moduleId/lessons',
  authenticate,
  requireRole([Role.INSTRUCTOR, Role.SUPER_ADMIN]),
  validateRequest(createLessonSchema),
  coursesController.addLesson
);

modulesRouter.patch(
  '/:moduleId',
  authenticate,
  requireRole([Role.INSTRUCTOR, Role.SUPER_ADMIN]),
  coursesController.updateModule
);

modulesRouter.delete(
  '/:moduleId',
  authenticate,
  requireRole([Role.INSTRUCTOR, Role.SUPER_ADMIN]),
  coursesController.deleteModule
);

// Lesson routes
const lessonsRouter = Router();

lessonsRouter.patch(
  '/:lessonId',
  authenticate,
  requireRole([Role.INSTRUCTOR, Role.SUPER_ADMIN]),
  coursesController.updateLesson
);

lessonsRouter.delete(
  '/:lessonId',
  authenticate,
  requireRole([Role.INSTRUCTOR, Role.SUPER_ADMIN]),
  coursesController.deleteLesson
);

export { coursesRouter, modulesRouter, lessonsRouter };
