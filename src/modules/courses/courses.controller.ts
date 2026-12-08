import { Request, Response, NextFunction } from 'express';
import { Role, CourseStatus } from '@prisma/client';
import { coursesService } from './courses.service';
import { successResponse, AppError } from '../../utils/apiResponse';

export class CoursesController {
  async createCourse(req: Request, res: Response, next: NextFunction) {
    try {
      const instructorId = req.user!.userId;
      const course = await coursesService.createCourse(instructorId, req.body);
      return successResponse(res, course, 'Course created successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  async updateCourse(req: Request, res: Response, next: NextFunction) {
    try {
      const { courseId } = req.params;
      const { userId, role } = req.user!;
      const course = await coursesService.updateCourse(courseId, userId, role as Role, req.body);
      return successResponse(res, course, 'Course updated successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async getCourses(req: Request, res: Response, next: NextFunction) {
    try {
      if (req.user?.role === Role.ADMIN) {
        throw new AppError('Access denied. Admins cannot view or modify course content.', 403);
      }
      const userId = req.user?.userId;
      const role = req.user?.role as Role | undefined;
      const courses = await coursesService.getCourses(userId, role);
      return successResponse(res, courses, 'Courses fetched successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async getCourseById(req: Request, res: Response, next: NextFunction) {
    try {
      if (req.user?.role === Role.ADMIN) {
        throw new AppError('Access denied. Admins cannot view or modify course content.', 403);
      }
      const { courseId } = req.params;
      const course = await coursesService.getCourseById(courseId);
      return successResponse(res, course, 'Course details fetched successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async updateCourseStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const { courseId } = req.params;
      const { status } = req.body;
      const { userId, role } = req.user!;

      if (!status || !Object.values(CourseStatus).includes(status)) {
        throw new AppError('Valid CourseStatus is required (DRAFT, UNDER_REVIEW, PUBLISHED, ARCHIVED)', 400);
      }

      const updated = await coursesService.updateCourseStatus(courseId, status as CourseStatus, userId, role as Role);
      return successResponse(res, updated, `Course status updated to ${status}`, 200);
    } catch (error) {
      next(error);
    }
  }

  async addModule(req: Request, res: Response, next: NextFunction) {
    try {
      const { courseId } = req.params;
      const { userId, role } = req.user!;
      const module = await coursesService.addModule(courseId, userId, role as Role, req.body);
      return successResponse(res, module, 'Module added to course successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  async addLesson(req: Request, res: Response, next: NextFunction) {
    try {
      const { moduleId } = req.params;
      const { userId, role } = req.user!;
      const lesson = await coursesService.addLesson(moduleId, userId, role as Role, req.body);
      return successResponse(res, lesson, 'Lesson added to module successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  async enrollCourse(req: Request, res: Response, next: NextFunction) {
    try {
      const { courseId } = req.params;
      const userId = req.user!.userId;
      const enrollment = await coursesService.enrollStudent(courseId, userId);
      return successResponse(res, enrollment, 'Enrolled in course successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  async adminEnrollStudent(req: Request, res: Response, next: NextFunction) {
    try {
      const { courseId } = req.params;
      const { userId, role } = req.user!;
      const enrollment = await coursesService.adminEnrollStudent(courseId, userId, role as Role, req.body);
      return successResponse(res, enrollment, 'Student enrolled successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  async adminEnrollBatch(req: Request, res: Response, next: NextFunction) {
    try {
      const { courseId } = req.params;
      const { userId, role } = req.user!;
      const result = await coursesService.adminEnrollBatch(courseId, userId, role as Role, req.body);
      return successResponse(res, result, 'Students batch enrolled successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async revokeEnrollment(req: Request, res: Response, next: NextFunction) {
    try {
      const { courseId, userId: targetUserId } = req.params;
      const { userId, role } = req.user!;
      const result = await coursesService.revokeEnrollment(courseId, targetUserId, userId, role as Role);
      return successResponse(res, result, 'Student enrollment revoked successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async getCourseRoster(req: Request, res: Response, next: NextFunction) {
    try {
      const { courseId } = req.params;
      const { userId, role } = req.user!;
      const roster = await coursesService.getCourseRoster(courseId, userId, role as Role);
      return successResponse(res, roster, 'Course roster fetched successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async deleteCourse(req: Request, res: Response, next: NextFunction) {
    try {
      const { courseId } = req.params;
      const { userId, role } = req.user!;
      const result = await coursesService.deleteCourse(courseId, userId, role as Role);
      return successResponse(res, result, 'Course deleted successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async updateModule(req: Request, res: Response, next: NextFunction) {
    try {
      const { moduleId } = req.params;
      const { userId, role } = req.user!;
      const updatedModule = await coursesService.updateModule(moduleId, userId, role as Role, req.body);
      return successResponse(res, updatedModule, 'Module updated successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async deleteModule(req: Request, res: Response, next: NextFunction) {
    try {
      const { moduleId } = req.params;
      const { userId, role } = req.user!;
      const result = await coursesService.deleteModule(moduleId, userId, role as Role);
      return successResponse(res, result, 'Module deleted successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async updateLesson(req: Request, res: Response, next: NextFunction) {
    try {
      const { lessonId } = req.params;
      const { userId, role } = req.user!;
      const updatedLesson = await coursesService.updateLesson(lessonId, userId, role as Role, req.body);
      return successResponse(res, updatedLesson, 'Lesson updated successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async deleteLesson(req: Request, res: Response, next: NextFunction) {
    try {
      const { lessonId } = req.params;
      const { userId, role } = req.user!;
      const result = await coursesService.deleteLesson(lessonId, userId, role as Role);
      return successResponse(res, result, 'Lesson deleted successfully', 200);
    } catch (error) {
      next(error);
    }
  }
}

export const coursesController = new CoursesController();
