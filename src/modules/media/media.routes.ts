import { Router } from 'express';
import { mediaController } from './media.controller';
import { validateRequest } from '../../middlewares/validateRequest';
import {
  uploadVideoSchema,
  getPlaybackTokenSchema,
  getDecryptionKeySchema,
  getWatermarkSchema,
  updateProgressSchema,
} from './media.schema';
import { authenticate, requireRole } from '../../middlewares/authMiddleware';
import { videoUploadMiddleware } from '../../middlewares/videoUploadMiddleware';
import { Role } from '@prisma/client';

const lessonVideoRouter = Router({ mergeParams: true });
const mediaRouter = Router();

// Upload route: /api/v1/lessons/:lessonId/videos/upload
lessonVideoRouter.post(
  '/upload',
  authenticate,
  requireRole([Role.INSTRUCTOR, Role.SUPER_ADMIN]),
  validateRequest(uploadVideoSchema),
  videoUploadMiddleware.single('video'),
  mediaController.uploadVideoAsset
);

// Progress route: /api/v1/media/progress
mediaRouter.post(
  '/progress',
  authenticate,
  requireRole([Role.STUDENT, Role.INSTRUCTOR, Role.SUPER_ADMIN]),
  validateRequest(updateProgressSchema),
  mediaController.updateProgress
);

// Playback token route: /api/v1/media/playback-token/:videoAssetId
mediaRouter.get(
  '/playback-token/:videoAssetId',
  authenticate,
  requireRole([Role.STUDENT, Role.INSTRUCTOR, Role.SUPER_ADMIN]),
  validateRequest(getPlaybackTokenSchema),
  mediaController.getPlaybackToken
);

// Decryption key route: /api/v1/media/keys/:keyId
mediaRouter.get(
  '/keys/:keyId',
  validateRequest(getDecryptionKeySchema),
  mediaController.getDecryptionKey
);

// Dynamic watermark route: /api/v1/media/watermark/:videoAssetId
mediaRouter.get(
  '/watermark/:videoAssetId',
  authenticate,
  requireRole([Role.STUDENT, Role.INSTRUCTOR, Role.SUPER_ADMIN]),
  validateRequest(getWatermarkSchema),
  mediaController.getWatermarkData
);

// Instructor media library route: /api/v1/media/instructor-assets
mediaRouter.get(
  '/instructor-assets',
  authenticate,
  requireRole([Role.INSTRUCTOR, Role.SUPER_ADMIN]),
  mediaController.getInstructorAssets
);

// Delete video asset route: /api/v1/media/:videoAssetId
mediaRouter.delete(
  '/:videoAssetId',
  authenticate,
  requireRole([Role.INSTRUCTOR, Role.SUPER_ADMIN]),
  mediaController.deleteVideoAsset
);

export { lessonVideoRouter, mediaRouter };
