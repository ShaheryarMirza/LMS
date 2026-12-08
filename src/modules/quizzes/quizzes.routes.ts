import { Router } from 'express';
import { quizzesController } from './quizzes.controller';
import { validateRequest } from '../../middlewares/validateRequest';
import {
  createQuizSchema,
  createQuestionsSchema,
  submitQuizSchema,
} from './quizzes.schema';
import { authenticate, requireRole } from '../../middlewares/authMiddleware';
import { Role } from '@prisma/client';

const router = Router();

router.post(
  '/',
  authenticate,
  requireRole([Role.INSTRUCTOR, Role.SUPER_ADMIN]),
  validateRequest(createQuizSchema),
  quizzesController.createQuiz
);

router.post(
  '/:quizId/questions',
  authenticate,
  requireRole([Role.INSTRUCTOR, Role.SUPER_ADMIN]),
  validateRequest(createQuestionsSchema),
  quizzesController.addQuestions
);

router.get('/:quizId', authenticate, quizzesController.getQuizDetails);

router.post(
  '/:quizId/submit',
  authenticate,
  requireRole([Role.STUDENT]),
  validateRequest(submitQuizSchema),
  quizzesController.submitQuiz
);

router.get('/:quizId/attempts', authenticate, quizzesController.getAttempts);

export const quizzesRouter = router;
