import { Router } from 'express';
import { certificatesController } from './certificates.controller';
import { authenticate } from '../../middlewares/authMiddleware';

const courseCertificatesRouter = Router({ mergeParams: true });
const certificatesRouter = Router();

// Student certificate retrieval: /api/v1/courses/:courseId/certificate
courseCertificatesRouter.get(
  '/',
  authenticate,
  certificatesController.getCourseCertificate
);

// Public verification: /api/v1/certificates/verify/:credentialId
certificatesRouter.get(
  '/verify/:credentialId',
  certificatesController.verifyCertificate
);

export { courseCertificatesRouter, certificatesRouter };
