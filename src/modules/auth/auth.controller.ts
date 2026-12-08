import { Request, Response, NextFunction } from 'express';
import { authService } from './auth.service';
import { successResponse, AppError } from '../../utils/apiResponse';

export class AuthController {
  publicRegistrationDisabled(req: Request, res: Response, next: NextFunction) {
    return next(
      new AppError(
        'Public registration is disabled. Contact system administrator for credentials.',
        403
      )
    );
  }

  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const meta = {
        ipAddress: req.ip || (req.headers['x-forwarded-for'] as string),
        userAgent: req.headers['user-agent'],
        deviceFingerprint: (req.headers['x-device-fingerprint'] as string) || req.body?.deviceInfo?.deviceHash,
        headers: req.headers,
      };
      const result = await authService.login(req.body, meta);
      return successResponse(res, result, 'Logged in successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async getMe(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id || req.user!.userId;
      const user = await authService.getProfile(userId);
      return successResponse(res, user, 'Profile retrieved successfully', 200);
    } catch (error) {
      next(error);
    }
  }
}

export const authController = new AuthController();
