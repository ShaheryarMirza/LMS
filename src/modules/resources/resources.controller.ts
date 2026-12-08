import { Request, Response, NextFunction } from 'express';
import { resourcesService } from './resources.service';
import { AppError, successResponse } from '../../utils/apiResponse';

export class ResourcesController {
  async uploadResource(req: Request, res: Response, next: NextFunction) {
    try {
      const { lessonId } = req.params;
      const { userId, role } = req.user!;
      const file = req.file;

      if (!file) {
        throw new AppError('No file uploaded', 400);
      }

      const resource = await resourcesService.uploadResource(
        lessonId,
        userId,
        role,
        file
      );
      return successResponse(res, resource, 'Resource uploaded successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  async getLessonResources(req: Request, res: Response, next: NextFunction) {
    try {
      const { lessonId } = req.params;
      const { userId, role } = req.user!;
      const resources = await resourcesService.getLessonResources(
        lessonId,
        userId,
        role
      );
      return successResponse(res, resources, 'Lesson resources fetched successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async deleteResource(req: Request, res: Response, next: NextFunction) {
    try {
      const { resourceId } = req.params;
      const { userId, role } = req.user!;
      const result = await resourcesService.deleteResource(resourceId, userId, role);
      return successResponse(res, result, 'Resource deleted successfully', 200);
    } catch (error) {
      next(error);
    }
  }
}

export const resourcesController = new ResourcesController();
