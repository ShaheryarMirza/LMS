import { Router } from 'express';
import { Role } from '@prisma/client';
import { adminController } from './admin.controller';
import { authenticate, requireRole } from '../../middlewares/authMiddleware';
import { validateRequest } from '../../middlewares/validateRequest';
import {
  createStudentSchema,
  updateUserSchema,
  createInstructorSchema,
  createAdminSchema,
  adminEnrollCourseSchema,
  adminEnrollBatchSchema,
  updateZoomIntegrationSchema,
  testZoomIntegrationSchema,
} from './admin.schema';

const router = Router();

router.use(authenticate);

// Admin User Provisioning (Allowed for ADMIN & SUPER_ADMIN)
router.post(
  '/users/student',
  requireRole([Role.ADMIN, Role.SUPER_ADMIN]),
  validateRequest(createStudentSchema),
  adminController.createStudent
);

router.post(
  '/users/instructor',
  requireRole([Role.ADMIN, Role.SUPER_ADMIN]),
  validateRequest(createInstructorSchema),
  adminController.createInstructor
);

// User Directory & Filtering (Allowed for ADMIN & SUPER_ADMIN)
router.get(
  '/users',
  requireRole([Role.ADMIN, Role.SUPER_ADMIN]),
  adminController.getUsers
);
router.patch(
  '/users/:id',
  requireRole([Role.ADMIN, Role.SUPER_ADMIN]),
  validateRequest(updateUserSchema),
  adminController.updateUser
);

// Admin Device Governance (Allowed for ADMIN & SUPER_ADMIN)
router.get(
  '/users/:userId/devices',
  requireRole([Role.ADMIN, Role.SUPER_ADMIN]),
  adminController.getUserDevices
);
router.delete(
  '/users/:userId/devices',
  requireRole([Role.ADMIN, Role.SUPER_ADMIN]),
  adminController.resetUserDevices
);
router.delete(
  '/users/:userId/devices/:deviceId',
  requireRole([Role.ADMIN, Role.SUPER_ADMIN]),
  adminController.removeUserDevice
);

// Time-Bound Course Enrollment Governance (Allowed for ADMIN & SUPER_ADMIN)
router.post(
  '/courses/:courseId/enroll',
  requireRole([Role.ADMIN, Role.SUPER_ADMIN]),
  validateRequest(adminEnrollCourseSchema),
  adminController.enrollCourse
);
router.post(
  '/courses/:courseId/enroll-batch',
  requireRole([Role.ADMIN, Role.SUPER_ADMIN]),
  validateRequest(adminEnrollBatchSchema),
  adminController.enrollBatch
);
router.delete(
  '/courses/:courseId/enroll/:studentId',
  requireRole([Role.ADMIN, Role.SUPER_ADMIN]),
  adminController.revokeEnrollment
);

// Enrollment & Roster Management Directory (Allowed for ADMIN & SUPER_ADMIN)
router.get(
  '/enrollments',
  requireRole([Role.ADMIN, Role.SUPER_ADMIN]),
  adminController.getEnrollments
);

// Instructor application review (Allowed for ADMIN & SUPER_ADMIN)
router.get(
  '/instructors/pending',
  requireRole([Role.ADMIN, Role.SUPER_ADMIN]),
  adminController.getPendingInstructors
);
router.patch(
  '/instructors/:id/review',
  requireRole([Role.ADMIN, Role.SUPER_ADMIN]),
  adminController.reviewInstructor
);
router.patch(
  '/instructors/:id/status',
  requireRole([Role.ADMIN, Role.SUPER_ADMIN]),
  adminController.reviewInstructor
);

// User Status, Role & Session Management (SUPER_ADMIN)
router.patch(
  '/users/:id/status',
  requireRole([Role.SUPER_ADMIN]),
  adminController.updateUserStatus
);
router.patch(
  '/users/:id/role',
  requireRole([Role.SUPER_ADMIN]),
  adminController.updateUserRole
);
router.delete(
  '/users/:id/sessions',
  requireRole([Role.SUPER_ADMIN]),
  adminController.revokeUserSessions
);

// Super Admin Operational Admin Governance (Strictly SUPER_ADMIN)
router.post(
  '/users/admin',
  requireRole([Role.SUPER_ADMIN]),
  validateRequest(createAdminSchema),
  adminController.createAdmin
);
router.get(
  '/users/admins',
  requireRole([Role.SUPER_ADMIN]),
  adminController.getAdmins
);
router.patch(
  '/users/admins/:id/status',
  requireRole([Role.SUPER_ADMIN]),
  adminController.toggleAdminStatus
);
router.delete(
  '/users/admins/:id',
  requireRole([Role.SUPER_ADMIN]),
  adminController.deleteAdmin
);

// Centralized Zoom Cloud Recording Integration Governance (Strictly SUPER_ADMIN)
router.get(
  '/integrations/zoom',
  requireRole([Role.SUPER_ADMIN]),
  adminController.getZoomSettings
);

router.post(
  '/integrations/zoom',
  requireRole([Role.SUPER_ADMIN]),
  validateRequest(updateZoomIntegrationSchema),
  adminController.updateZoomSettings
);

router.post(
  '/integrations/zoom/test',
  requireRole([Role.SUPER_ADMIN]),
  validateRequest(testZoomIntegrationSchema),
  adminController.testZoomSettings
);

export const adminRouter = router;
