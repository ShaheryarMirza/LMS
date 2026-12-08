import { Request, Response, NextFunction } from 'express';
import { studentService } from './student.service';
import { successResponse } from '../../utils/apiResponse';

export class StudentController {
  async getEnrolledCourses(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id || req.user!.userId;
      const courses = await studentService.getEnrolledCourses(userId);
      return successResponse(res, courses, 'Enrolled courses fetched successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async getStats(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id || req.user!.userId;
      const stats = await studentService.getStudentStats(userId);
      return successResponse(res, stats, 'Student stats fetched successfully', 200);
    } catch (error) {
      next(error);
    }
  }
}

export const studentController = new StudentController();
