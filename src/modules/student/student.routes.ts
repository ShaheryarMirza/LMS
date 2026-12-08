import { Router } from 'express';
import { studentController } from './student.controller';
import { authenticate } from '../../middlewares/authMiddleware';

const router = Router();

router.use(authenticate);

// Student Enrolled Courses Endpoint
router.get('/courses', studentController.getEnrolledCourses);
router.get('/stats', studentController.getStats);

export const studentRouter = router;
