import { Request, Response, NextFunction } from 'express';
import { quizzesService } from './quizzes.service';
import { successResponse } from '../../utils/apiResponse';

export class QuizzesController {
  async createQuiz(req: Request, res: Response, next: NextFunction) {
    try {
      const { userId, role } = req.user!;
      const quiz = await quizzesService.createQuiz(userId, role, req.body);
      return successResponse(res, quiz, 'Quiz created successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  async addQuestions(req: Request, res: Response, next: NextFunction) {
    try {
      const { quizId } = req.params;
      const { userId, role } = req.user!;
      const questions = await quizzesService.addQuestions(quizId, userId, role, req.body);
      return successResponse(res, questions, 'Questions added to quiz successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  async getQuizDetails(req: Request, res: Response, next: NextFunction) {
    try {
      const { quizId } = req.params;
      const { userId, role } = req.user!;
      const quiz = await quizzesService.getQuizDetails(quizId, userId, role);
      return successResponse(res, quiz, 'Quiz details retrieved successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async submitQuiz(req: Request, res: Response, next: NextFunction) {
    try {
      const { quizId } = req.params;
      const { userId, role } = req.user!;
      const result = await quizzesService.submitQuiz(quizId, userId, role, req.body);
      return successResponse(res, result, 'Quiz submitted and graded successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async getAttempts(req: Request, res: Response, next: NextFunction) {
    try {
      const { quizId } = req.params;
      const { userId, role } = req.user!;
      const attempts = await quizzesService.getAttempts(quizId, userId, role);
      return successResponse(res, attempts, 'Quiz attempts retrieved successfully', 200);
    } catch (error) {
      next(error);
    }
  }
}

export const quizzesController = new QuizzesController();
