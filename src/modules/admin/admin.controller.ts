import { Request, Response, NextFunction } from 'express';
import { Role, UserStatus } from '@prisma/client';
import { adminService } from './admin.service';
import { successResponse, AppError } from '../../utils/apiResponse';

export class AdminController {
  async createStudent(req: Request, res: Response, next: NextFunction) {
    try {
      const student = await adminService.createStudent(req.body);
      return successResponse(res, student, 'Student account created successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  async updateUser(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const updated = await adminService.updateUser(id, req.body);
      return successResponse(res, updated, 'User updated successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async createInstructor(req: Request, res: Response, next: NextFunction) {
    try {
      const instructor = await adminService.createInstructor(req.body);
      return successResponse(res, instructor, 'Instructor account created successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  async createAdmin(req: Request, res: Response, next: NextFunction) {
    try {
      const admin = await adminService.createAdmin(req.body);
      return successResponse(res, admin, 'Operational Admin account created successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  async getAdmins(req: Request, res: Response, next: NextFunction) {
    try {
      const admins = await adminService.getAdmins();
      return successResponse(res, admins, 'Admins directory fetched successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async toggleAdminStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const targetStatus = req.body?.status as UserStatus | undefined;
      const updated = await adminService.toggleAdminStatus(id, targetStatus);
      return successResponse(res, updated, `Admin status updated to ${updated.status}`, 200);
    } catch (error) {
      next(error);
    }
  }

  async deleteAdmin(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const requesterId = req.user?.userId;
      const result = await adminService.deleteAdmin(id, requesterId);
      return successResponse(res, result, result.message, 200);
    } catch (error) {
      next(error);
    }
  }

  async getUsers(req: Request, res: Response, next: NextFunction) {
    try {
      const page = req.query.page ? parseInt(req.query.page as string, 10) : undefined;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : undefined;
      const role = req.query.role as Role | undefined;
      const status = req.query.status as UserStatus | undefined;
      const search = req.query.search as string | undefined;
      const q = req.query.q as string | undefined;

      const result = await adminService.getUsers({ page, limit, role, status, search, q });
      return successResponse(res, result, 'User directory fetched successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  // --- Device Governance ---
  async getUserDevices(req: Request, res: Response, next: NextFunction) {
    try {
      const { userId } = req.params;
      const result = await adminService.getUserDevices(userId);
      return successResponse(res, result, 'User registered devices fetched successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async resetUserDevices(req: Request, res: Response, next: NextFunction) {
    try {
      const { userId } = req.params;
      const result = await adminService.resetUserDevices(userId);
      return successResponse(res, result, 'User devices reset successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async removeUserDevice(req: Request, res: Response, next: NextFunction) {
    try {
      const { userId, deviceId } = req.params;
      const result = await adminService.removeUserDevice(userId, deviceId);
      return successResponse(res, result, 'User device removed successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  // --- Course Enrollment Governance ---
  async enrollCourse(req: Request, res: Response, next: NextFunction) {
    try {
      const { courseId } = req.params;
      const result = await adminService.enrollStudentInCourse(courseId, req.body);
      return successResponse(res, result, 'Student enrolled in course successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  async enrollBatch(req: Request, res: Response, next: NextFunction) {
    try {
      const { courseId } = req.params;
      const result = await adminService.enrollBatchInCourse(courseId, req.body);
      return successResponse(res, result, 'Batch enrollment processed successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async revokeEnrollment(req: Request, res: Response, next: NextFunction) {
    try {
      const { courseId, studentId } = req.params;
      const result = await adminService.revokeCourseEnrollment(courseId, studentId);
      return successResponse(res, result, 'Enrollment revoked successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async updateUserStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { status } = req.body;

      if (!status || !Object.values(UserStatus).includes(status)) {
        throw new AppError('Valid UserStatus is required (ACTIVE, SUSPENDED)', 400);
      }

      const updated = await adminService.updateUserStatus(id, status as UserStatus);
      return successResponse(res, updated, `User status updated to ${status}`, 200);
    } catch (error) {
      next(error);
    }
  }

  async updateUserRole(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { role } = req.body;
      const requesterRole = req.user!.role;

      if (!role || !Object.values(Role).includes(role)) {
        throw new AppError('Valid Role is required (SUPER_ADMIN, ADMIN, INSTRUCTOR, STUDENT)', 400);
      }

      const updated = await adminService.updateUserRole(id, role as Role, requesterRole as Role);
      return successResponse(res, updated, `User role updated to ${role}`, 200);
    } catch (error) {
      next(error);
    }
  }

  async revokeUserSessions(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const result = await adminService.revokeUserSessions(id);
      return successResponse(res, result, 'User sessions revoked successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async getPendingInstructors(req: Request, res: Response, next: NextFunction) {
    try {
      const instructors = await adminService.getPendingInstructors();
      return successResponse(res, instructors, 'Pending instructors fetched successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async reviewInstructor(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { status, notes } = req.body;

      if (!status || !Object.values(UserStatus).includes(status)) {
        throw new AppError('Valid UserStatus is required (ACTIVE, SUSPENDED)', 400);
      }

      const result = await adminService.reviewInstructorApplication(id, status as UserStatus, notes);
      return successResponse(res, result, `Instructor application reviewed: ${status}`, 200);
    } catch (error) {
      next(error);
    }
  }

  async getEnrollments(req: Request, res: Response, next: NextFunction) {
    try {
      const courseId = req.query.courseId as string | undefined;
      const q = req.query.q as string | undefined;

      const result = await adminService.getEnrollments({ courseId, q });
      return successResponse(res, result, 'Enrollments fetched successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async getZoomSettings(req: Request, res: Response, next: NextFunction) {
    try {
      const settings = await adminService.getZoomSettings();
      return successResponse(res, settings, 'Zoom settings retrieved successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async updateZoomSettings(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id || req.user!.userId;
      const settings = await adminService.updateZoomSettings(userId, req.body);
      return successResponse(res, settings, 'Zoom settings updated successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async testZoomSettings(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await adminService.testZoomSettings(req.body);
      return successResponse(res, result, 'Handshake successful. Connected to Zoom Account.', 200);
    } catch (error) {
      next(error);
    }
  }
}

export const adminController = new AdminController();
