import { Router } from 'express';
import { zoomController } from './zoom.controller';
import { zoomService } from './zoom.service';
import { authenticate, requireRole } from '../../../middlewares/authMiddleware';
import { Role } from '@prisma/client';
import { successResponse } from '../../../utils/apiResponse';

const zoomRouter = Router();

// Public route for Zoom webhooks (validated via HMAC SHA-256 signature and CRC challenge)
zoomRouter.post('/webhook', (req, res, next) => {
  zoomController.handleWebhook(req, res, next);
});

// Authenticated route for Instructors/Admins to monitor recent Zoom ingestions
zoomRouter.get(
  '/activity',
  authenticate,
  requireRole([Role.INSTRUCTOR, Role.SUPER_ADMIN]),
  async (req, res, next) => {
    try {
      const activity = await zoomService.getRecentIngestions();
      return successResponse(res, activity, 'Recent Zoom activity retrieved successfully', 200);
    } catch (err) {
      next(err);
    }
  }
);

export { zoomRouter };
