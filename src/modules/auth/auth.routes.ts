import { Router } from 'express';
import { authController } from './auth.controller';
import { validateRequest } from '../../middlewares/validateRequest';
import { loginSchema } from './auth.schema';
import { authenticate } from '../../middlewares/authMiddleware';

const router = Router();

// Public registration endpoints disabled: return 403 Forbidden
router.post('/register', authController.publicRegistrationDisabled);
router.post('/apply-instructor', authController.publicRegistrationDisabled);

// Specialized login endpoint (Student ID or Instructor/Admin Email)
router.post('/login', validateRequest(loginSchema), authController.login);

// Current user profile
router.get('/me', authenticate, authController.getMe);

// Change password endpoint
import { usersController } from '../users/users.controller';
import { changePasswordSchema } from '../users/users.schema';
router.post('/change-password', authenticate, validateRequest(changePasswordSchema), usersController.changePassword);

export const authRouter = router;
