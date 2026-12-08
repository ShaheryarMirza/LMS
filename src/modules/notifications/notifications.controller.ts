import { Request, Response, NextFunction } from 'express';
import { notificationsService } from './notifications.service';
import { successResponse } from '../../utils/apiResponse';

export class NotificationsController {
  async getNotifications(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.userId;
      const result = await notificationsService.getUserNotifications(userId);
      return successResponse(res, result, 'Notifications fetched successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async markAsRead(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const userId = req.user!.userId;
      const notification = await notificationsService.markAsRead(id, userId);
      return successResponse(res, notification, 'Notification marked as read', 200);
    } catch (error) {
      next(error);
    }
  }
}

export const notificationsController = new NotificationsController();
