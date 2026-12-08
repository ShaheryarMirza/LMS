import { Request, Response, NextFunction } from 'express';
import { Role } from '@prisma/client';
import { analyticsService } from './analytics.service';
import { successResponse } from '../../utils/apiResponse';

export class AnalyticsController {
  async getCourseAnalytics(req: Request, res: Response, next: NextFunction) {
    try {
      const { courseId } = req.params;
      const { userId, role } = req.user!;
      const analytics = await analyticsService.getCourseAnalytics(courseId, userId, role as Role);
      return successResponse(res, analytics, 'Course analytics fetched successfully', 200);
    } catch (error) {
      next(error);
    }
  }
}

export const analyticsController = new AnalyticsController();
