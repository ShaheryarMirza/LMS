import { Router } from 'express';
import { usersController } from './users.controller';
import { authenticate } from '../../middlewares/authMiddleware';
import { validateRequest } from '../../middlewares/validateRequest';
import { updateProfileSchema, changePasswordSchema } from './users.schema';

const router = Router();

router.use(authenticate);

// Profile endpoints
router.get('/profile', usersController.getProfile);
router.patch('/profile', validateRequest(updateProfileSchema), usersController.updateProfile);
router.post('/change-password', validateRequest(changePasswordSchema), usersController.changePassword);

export const usersRouter = router;
