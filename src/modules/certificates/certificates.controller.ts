import { Request, Response, NextFunction } from 'express';
import { Role } from '@prisma/client';
import { certificatesService } from './certificates.service';
import { successResponse } from '../../utils/apiResponse';

export class CertificatesController {
  async getCourseCertificate(req: Request, res: Response, next: NextFunction) {
    try {
      const { courseId } = req.params;
      const { userId, role } = req.user!;
      const certificate = await certificatesService.getOrGenerateCertificate(courseId, userId, role as Role);
      return successResponse(res, certificate, 'Certificate fetched successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async verifyCertificate(req: Request, res: Response, next: NextFunction) {
    try {
      const { credentialId } = req.params;
      const verification = await certificatesService.verifyCertificate(credentialId);
      return successResponse(res, verification, 'Certificate verified successfully', 200);
    } catch (error) {
      next(error);
    }
  }
}

export const certificatesController = new CertificatesController();
