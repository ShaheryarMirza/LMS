import { Request, Response, NextFunction } from 'express';
import { liveService } from './live.service';
import { successResponse, AppError } from '../../utils/apiResponse';
import { Role } from '@prisma/client';

export class LiveController {
  /**
   * POST /api/v1/live/sessions
   * Instructor / Super Admin creates a live class
   */
  async createSession(req: Request, res: Response, next: NextFunction) {
    try {
      const user = req.user!;
      const { courseId, title, scheduledAt, startImmediately } = req.body;

      if (!courseId || !title) {
        throw new AppError('courseId and title are required', 400);
      }

      const session = await liveService.createSession(user.id || user.userId, user.role, {
        courseId,
        title,
        scheduledAt,
        startImmediately,
      });

      return successResponse(
        res,
        session,
        session.status === 'SCHEDULED'
          ? 'Live session scheduled successfully'
          : 'Live session created successfully',
        201
      );
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/live/sessions/:sessionId/start
   * Instructor / Super Admin starts a scheduled live class
   */
  async startSession(req: Request, res: Response, next: NextFunction) {
    try {
      const user = req.user!;
      const { sessionId } = req.params;

      const session = await liveService.startSession(
        sessionId,
        user.id || user.userId,
        user.role
      );

      return successResponse(res, session, 'Live session started successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/live/sessions/:sessionId/join
   * Authenticated student or instructor joins a live session
   */
  async joinSession(req: Request, res: Response, next: NextFunction) {
    try {
      const user = req.user!;
      const { sessionId } = req.params;
      const clientIp = (req.headers['x-forwarded-for'] as string) || req.ip || req.socket.remoteAddress || '127.0.0.1';

      const result = await liveService.joinSession(
        sessionId,
        {
          id: user.id || user.userId,
          fullName: user.fullName,
          role: user.role,
        },
        clientIp
      );

      return successResponse(res, result, 'Live session token acquired', 200);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/live/sessions/:sessionId/end
   * Instructor ends live session and triggers auto-recording hook
   */
  async endSession(req: Request, res: Response, next: NextFunction) {
    try {
      const user = req.user!;
      const { sessionId } = req.params;

      const endedSession = await liveService.endSession(
        sessionId,
        user.id || user.userId,
        user.role
      );

      return successResponse(res, endedSession, 'Live session ended successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/live/sessions/:sessionId
   * Fetch session metadata
   */
  async getSession(req: Request, res: Response, next: NextFunction) {
    try {
      const { sessionId } = req.params;
      const session = await liveService.getSessionById(sessionId);
      return successResponse(res, session, 'Live session details fetched', 200);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/live/sessions/active
   * Fetch active sessions for current user (student/instructor)
   */
  async getActiveSessions(req: Request, res: Response, next: NextFunction) {
    try {
      const user = req.user!;
      const activeSessions = await liveService.getActiveSessionsForUser(
        user.id || user.userId,
        user.role
      );
      return successResponse(res, activeSessions, 'Active live sessions fetched', 200);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/live/sessions/scheduled
   * Fetch scheduled sessions for current user (student/instructor)
   */
  async getScheduledSessions(req: Request, res: Response, next: NextFunction) {
    try {
      const user = req.user!;
      const scheduledSessions = await liveService.getScheduledSessionsForUser(
        user.id || user.userId,
        user.role
      );
      return successResponse(res, scheduledSessions, 'Scheduled live sessions fetched', 200);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/live/courses/:courseId/active
   * Fetch active live session for a course
   */
  async getCourseActiveSession(req: Request, res: Response, next: NextFunction) {
    try {
      const { courseId } = req.params;
      const activeSession = await liveService.getActiveSessionForCourse(courseId);
      return successResponse(res, activeSession, 'Course active session fetched', 200);
    } catch (error) {
      next(error);
    }
  }
}

export const liveController = new LiveController();
