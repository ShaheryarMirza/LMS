import express, { Request, Response } from 'express';
import path from 'path';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';

import { authRouter } from './modules/auth/auth.routes';
import { adminRouter } from './modules/admin/admin.routes';
import { coursesRouter, modulesRouter, lessonsRouter } from './modules/courses/courses.routes';
import { quizzesRouter } from './modules/quizzes/quizzes.routes';
import { courseForumRouter, forumRouter } from './modules/forum/forum.routes';
import { resourcesRouter, singleResourceRouter } from './modules/resources/resources.routes';
import { lessonVideoRouter, mediaRouter } from './modules/media/media.routes';
import { courseCertificatesRouter, certificatesRouter } from './modules/certificates/certificates.routes';
import { analyticsRouter } from './modules/analytics/analytics.routes';
import { notificationsRouter } from './modules/notifications/notifications.routes';
import { studentRouter } from './modules/student/student.routes';
import { usersRouter } from './modules/users/users.routes';
import { zoomRouter } from './modules/integrations/zoom/zoom.routes';
import { liveRouter } from './modules/live/live.routes';

import { errorHandler } from './middlewares/errorHandler';
import { errorResponse, successResponse } from './utils/apiResponse';

const app = express();

// Security and standard parsing middlewares
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: true, credentials: true }));
app.use(
  express.json({
    verify: (req: any, _res, buf) => {
      req.rawBody = buf.toString('utf8');
    },
  })
);
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Static file serving for uploads (lesson resource downloads, manual quiz PDFs, HLS video streams)
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

// Health check endpoint
app.get('/health', (req: Request, res: Response) => {
  return successResponse(res, { status: 'healthy', timestamp: new Date() }, 'LMS API Service is running');
});

// API Routes
const API_PREFIX = '/api/v1';

app.use(`${API_PREFIX}/auth`, authRouter);
app.use(`${API_PREFIX}/admin`, adminRouter);
app.use(`${API_PREFIX}/courses`, coursesRouter);
app.use(`${API_PREFIX}/courses/:courseId/certificate`, courseCertificatesRouter);
app.use(`${API_PREFIX}/certificates`, certificatesRouter);
app.use(`${API_PREFIX}/modules`, modulesRouter);
app.use(`${API_PREFIX}/lessons`, lessonsRouter);

app.use(`${API_PREFIX}/courses/:courseId/forum`, courseForumRouter);
app.use(`${API_PREFIX}/forum`, forumRouter);
app.use(`${API_PREFIX}/quizzes`, quizzesRouter);
app.use(`${API_PREFIX}/lessons/:lessonId/resources`, resourcesRouter);
app.use(`${API_PREFIX}/resources`, singleResourceRouter);

app.use(`${API_PREFIX}/lessons/:lessonId/videos`, lessonVideoRouter);
app.use(`${API_PREFIX}/media`, mediaRouter);

app.use(`${API_PREFIX}/analytics`, analyticsRouter);
app.use(`${API_PREFIX}/notifications`, notificationsRouter);
app.use(`${API_PREFIX}/student`, studentRouter);
app.use(`${API_PREFIX}/users`, usersRouter);
app.use(`${API_PREFIX}/integrations/zoom`, zoomRouter);
app.use(`${API_PREFIX}/live`, liveRouter);

// 404 Handler
app.use((req: Request, res: Response) => {
  return errorResponse(res, `Route ${req.originalUrl} not found`, 404);
});

// Centralized Error Handler Middleware
app.use(errorHandler);

export default app;
