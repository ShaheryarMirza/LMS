import { Request, Response, NextFunction } from 'express';
import { usersService } from './users.service';
import { successResponse } from '../../utils/apiResponse';

export class UsersController {
  async getProfile(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id || req.user!.userId;
      const profile = await usersService.getProfile(userId);
      return successResponse(res, profile, 'Profile retrieved successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async updateProfile(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id || req.user!.userId;
      const updated = await usersService.updateProfile(userId, req.body);
      return successResponse(res, updated, 'Profile updated successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async changePassword(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id || req.user!.userId;
      const result = await usersService.changePassword(userId, req.body);
      return successResponse(res, result, 'Password changed successfully', 200);
    } catch (error) {
      next(error);
    }
  }
}

export const usersController = new UsersController();
