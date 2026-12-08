import { Request, Response, NextFunction } from 'express';
import { forumService } from './forum.service';
import { successResponse } from '../../utils/apiResponse';

export class ForumController {
  async createThread(req: Request, res: Response, next: NextFunction) {
    try {
      const { courseId } = req.params;
      const { userId, role } = req.user!;
      const thread = await forumService.createThread(courseId, userId, role, req.body);
      return successResponse(res, thread, 'Thread created successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  async getCourseThreads(req: Request, res: Response, next: NextFunction) {
    try {
      const { courseId } = req.params;
      const { userId, role } = req.user!;
      const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 10;
      const result = await forumService.getCourseThreads(courseId, userId, role, page, limit);
      return successResponse(res, result, 'Course threads retrieved successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async getThreadById(req: Request, res: Response, next: NextFunction) {
    try {
      const { threadId } = req.params;
      const { userId, role } = req.user!;
      const thread = await forumService.getThreadById(threadId, userId, role);
      return successResponse(res, thread, 'Thread details retrieved successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async createReply(req: Request, res: Response, next: NextFunction) {
    try {
      const { threadId } = req.params;
      const { userId, role } = req.user!;
      const reply = await forumService.createReply(threadId, userId, role, req.body);
      return successResponse(res, reply, 'Reply posted successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  async deleteThread(req: Request, res: Response, next: NextFunction) {
    try {
      const { threadId } = req.params;
      const { userId, role } = req.user!;
      const result = await forumService.deleteThread(threadId, userId, role);
      return successResponse(res, result, 'Thread deleted successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async deleteReply(req: Request, res: Response, next: NextFunction) {
    try {
      const { replyId } = req.params;
      const { userId, role } = req.user!;
      const result = await forumService.deleteReply(replyId, userId, role);
      return successResponse(res, result, 'Reply deleted successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  async togglePinThread(req: Request, res: Response, next: NextFunction) {
    try {
      const { threadId } = req.params;
      const { userId, role } = req.user!;
      const thread = await forumService.togglePinThread(threadId, userId, role);
      return successResponse(res, thread, 'Thread pin status updated', 200);
    } catch (error) {
      next(error);
    }
  }

  async getInstructorThreads(req: Request, res: Response, next: NextFunction) {
    try {
      const { userId, role } = req.user!;
      const courseId = req.query.courseId as string | undefined;
      const threads = await forumService.getInstructorThreads(userId, role, courseId);
      return successResponse(res, threads, 'Instructor course discussions retrieved successfully', 200);
    } catch (error) {
      next(error);
    }
  }
}

export const forumController = new ForumController();
