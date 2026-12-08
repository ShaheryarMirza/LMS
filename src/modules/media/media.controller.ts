import { Request, Response, NextFunction } from 'express';
import { mediaService } from './media.service';
import { AppError, successResponse } from '../../utils/apiResponse';

export class MediaController {
  async uploadVideoAsset(req: Request, res: Response, next: NextFunction) {
    try {
      const { lessonId } = req.params;
      const { userId, role } = req.user!;
      const file = req.file;

      if (!file) {
        throw new AppError('No video file uploaded', 400);
      }

      const result = await mediaService.uploadVideoAsset(
        lessonId,
        file,
        userId,
        role
      );
      return successResponse(res, result, 'Video uploaded successfully and transcoding started', 202);
    } catch (error) {
      next(error);
    }
  }

  async getPlaybackToken(req: Request, res: Response, next: NextFunction) {
    try {
      const { videoAssetId } = req.params;
      const { userId, role } = req.user!;
      const result = await mediaService.generatePlaybackToken(
        videoAssetId,
        userId,
        role
      );
      return successResponse(res, result, 'Playback token generated successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async updateProgress(req: Request, res: Response, next: NextFunction) {
    try {
      const { userId, role } = req.user!;
      const progress = await mediaService.updateProgress(userId, role, req.body);
      return successResponse(res, progress, 'Lesson progress updated successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async getDecryptionKey(req: Request, res: Response, next: NextFunction) {
    try {
      const { keyId } = req.params;
      const token = req.query.token as string | undefined;
      const authHeader = req.headers.authorization;

      const binaryKey = await mediaService.getDecryptionKey(
        keyId,
        token,
        authHeader
      );

      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Length', binaryKey.length);
      return res.status(200).send(binaryKey);
    } catch (error) {
      next(error);
    }
  }

  async getWatermarkData(req: Request, res: Response, next: NextFunction) {
    try {
      const { videoAssetId } = req.params;
      const { userId, role } = req.user!;
      const reqIp = req.ip || req.socket.remoteAddress || '127.0.0.1';

      const result = await mediaService.getWatermarkData(
        videoAssetId,
        { id: userId, fullName: req.user!.fullName || req.user!.email || 'User', role },
        reqIp
      );
      return successResponse(res, result, 'Watermark config fetched successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async getInstructorAssets(req: Request, res: Response, next: NextFunction) {
    try {
      const { userId, role } = req.user!;
      const assets = await mediaService.getInstructorAssets(userId, role);
      return successResponse(res, assets, 'Instructor media assets fetched successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async deleteVideoAsset(req: Request, res: Response, next: NextFunction) {
    try {
      const { videoAssetId } = req.params;
      const { userId, role } = req.user!;
      const result = await mediaService.deleteVideoAsset(videoAssetId, userId, role);
      return successResponse(res, result, 'Video asset deleted successfully', 200);
    } catch (error) {
      next(error);
    }
  }
}

export const mediaController = new MediaController();
