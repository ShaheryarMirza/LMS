import { AccessToken, RoomServiceClient } from 'livekit-server-sdk';
import path from 'path';
import fs from 'fs';
import { prisma } from '../../config/prisma';
import { env } from '../../config/env';
import { Role, LiveSessionStatus, VideoStatus, EnrollmentStatus } from '@prisma/client';
import { AppError } from '../../utils/apiResponse';
import { checkCourseAccess } from '../../utils/enrollmentCheck';
import { MediaService } from '../media/media.service';
import { emailService } from '../notifications/email.service';

export class LiveService {
  private getRoomServiceClient(): RoomServiceClient {
    return new RoomServiceClient(env.LIVEKIT_URL, env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET);
  }

  private async getEnrolledStudentsWithEmail(courseId: string) {
    const now = new Date();
    const enrollments = await prisma.enrollment.findMany({
      where: {
        courseId,
        status: EnrollmentStatus.ACTIVE,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      include: {
        user: {
          select: {
            email: true,
            fullName: true,
            studentId: true,
          },
        },
      },
    });
    return enrollments.map((e) => e.user);
  }

  /**
   * Create a new live broadcast session (immediate or scheduled)
   * POST /api/v1/live/sessions
   */
  async createSession(
    instructorId: string,
    userRole: Role,
    data: {
      courseId: string;
      title: string;
      scheduledAt?: string | Date | null;
      startImmediately?: boolean;
    }
  ) {
    const { courseId, title, scheduledAt, startImmediately } = data;

    if (!courseId || !title?.trim()) {
      throw new AppError('Course ID and session title are required', 400);
    }

    const course = await prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true, instructorId: true, title: true, courseCode: true },
    });

    if (!course) {
      throw new AppError('Course not found', 404);
    }

    // Only Course Instructor or Super Admin can create live sessions
    if (userRole !== Role.SUPER_ADMIN && course.instructorId !== instructorId) {
      throw new AppError('Forbidden: Only the assigned instructor can start a live class for this course', 403);
    }

    const isImmediate = startImmediately === true || !scheduledAt;
    let parsedScheduledAt: Date | null = null;

    if (!isImmediate && scheduledAt) {
      parsedScheduledAt = new Date(scheduledAt);
      if (Number.isNaN(parsedScheduledAt.getTime())) {
        throw new AppError('Invalid scheduledAt date/time', 400);
      }
    }

    if (isImmediate) {
      // End any previously LIVE session for this course to prevent orphan rooms
      await prisma.liveSession.updateMany({
        where: {
          courseId,
          status: LiveSessionStatus.LIVE,
        },
        data: {
          status: LiveSessionStatus.ENDED,
          endedAt: new Date(),
        },
      });
    }

    const roomName = `room_${courseId}_${Date.now()}`;

    const session = await prisma.liveSession.create({
      data: {
        courseId,
        instructorId,
        title: title.trim(),
        roomName,
        status: isImmediate ? LiveSessionStatus.LIVE : LiveSessionStatus.SCHEDULED,
        scheduledAt: parsedScheduledAt,
        startedAt: isImmediate ? new Date() : null,
      },
      include: {
        course: {
          select: { id: true, title: true, courseCode: true },
        },
        instructor: {
          select: { id: true, fullName: true, email: true },
        },
      },
    });

    // Dispatch Resend notifications asynchronously
    void this.getEnrolledStudentsWithEmail(courseId)
      .then((students) => {
        if (isImmediate) {
          return emailService.sendLiveClassStartedEmail(students, course, session);
        }
        return emailService.sendLiveClassScheduledEmail(students, course, session);
      })
      .catch((err) => {
        console.error('[LiveService] Failed to send live session notification emails:', err);
      });

    return session;
  }

  /**
   * Transition a SCHEDULED live session to LIVE
   * POST /api/v1/live/sessions/:sessionId/start
   */
  async startSession(sessionId: string, userId: string, userRole: Role) {
    const session = await prisma.liveSession.findUnique({
      where: { id: sessionId },
      include: {
        course: {
          select: { id: true, instructorId: true, title: true, courseCode: true },
        },
        instructor: {
          select: { id: true, fullName: true, email: true },
        },
      },
    });

    if (!session) {
      throw new AppError('Live session not found', 404);
    }

    const isAuthorized =
      session.instructorId === userId ||
      session.course.instructorId === userId ||
      userRole === Role.SUPER_ADMIN;

    if (!isAuthorized) {
      throw new AppError('Forbidden: Only the instructor or Super Admin can start this live class', 403);
    }

    if (session.status === LiveSessionStatus.ENDED) {
      throw new AppError('Cannot start an already ended live session', 400);
    }

    if (session.status === LiveSessionStatus.LIVE) {
      return session;
    }

    // End any other LIVE session for this course
    await prisma.liveSession.updateMany({
      where: {
        courseId: session.courseId,
        status: LiveSessionStatus.LIVE,
        id: { not: session.id },
      },
      data: {
        status: LiveSessionStatus.ENDED,
        endedAt: new Date(),
      },
    });

    const startedSession = await prisma.liveSession.update({
      where: { id: sessionId },
      data: {
        status: LiveSessionStatus.LIVE,
        startedAt: new Date(),
      },
      include: {
        course: {
          select: { id: true, title: true, courseCode: true },
        },
        instructor: {
          select: { id: true, fullName: true, email: true },
        },
      },
    });

    void this.getEnrolledStudentsWithEmail(session.courseId)
      .then((students) =>
        emailService.sendLiveClassStartedEmail(students, session.course, startedSession)
      )
      .catch((err) => {
        console.error('[LiveService] Failed to send live class started emails:', err);
      });

    return startedSession;
  }

  /**
   * Generate LiveKit WebRTC AccessToken to join live session
   * POST /api/v1/live/sessions/:sessionId/join
   */
  async joinSession(
    sessionId: string,
    user: { id: string; fullName: string; role: Role },
    clientIp?: string
  ) {
    const session = await prisma.liveSession.findUnique({
      where: { id: sessionId },
      include: {
        course: {
          select: { id: true, title: true, instructorId: true, courseCode: true },
        },
        instructor: {
          select: { id: true, fullName: true, email: true },
        },
      },
    });

    if (!session) {
      throw new AppError('Live session not found', 404);
    }

    // Explicitly verify session.status is LIVE
    if (session.status !== LiveSessionStatus.LIVE) {
      if (session.status === LiveSessionStatus.ENDED) {
        throw new AppError('This live session has ended', 400);
      }
      throw new AppError('This live session is not currently active', 400);
    }

    // Check course enrollment access for students/instructors
    await checkCourseAccess(user.id, user.role, session.courseId);

    const isCourseInstructor =
      session.instructorId === user.id ||
      session.course.instructorId === user.id ||
      user.role === Role.SUPER_ADMIN;

    // Create LiveKit Access Token with participant metadata and two-way permissions
    const at = new AccessToken(env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET, {
      identity: user.id,
      name: user.fullName || 'Participant',
      metadata: JSON.stringify({
        role: isCourseInstructor ? 'INSTRUCTOR' : 'STUDENT',
        userRole: user.role,
        fullName: user.fullName || 'Participant',
        isInstructor: isCourseInstructor,
      }),
    });

    // Both instructor and student have two-way communication grants
    at.addGrant({
      roomJoin: true,
      room: session.roomName,
      canPublish: true, // Allow microphone & camera participation
      canSubscribe: true,
      canPublishData: true, // Allow live in-room text chat
    });

    const token = await at.toJwt();

    return {
      token,
      url: env.LIVEKIT_URL || 'ws://localhost:7880',
      session,
      isInstructor: isCourseInstructor,
      clientIp: clientIp || '127.0.0.1',
    };
  }

  /**
   * End live session and close WebRTC room
   * POST /api/v1/live/sessions/:sessionId/end
   */
  async endSession(
    sessionId: string,
    userId: string,
    userRole: Role
  ) {
    const session = await prisma.liveSession.findUnique({
      where: { id: sessionId },
      include: {
        course: {
          select: { id: true, instructorId: true, title: true },
        },
      },
    });

    if (!session) {
      throw new AppError('Live session not found', 404);
    }

    const isAuthorized =
      session.instructorId === userId ||
      session.course.instructorId === userId ||
      userRole === Role.SUPER_ADMIN;

    if (!isAuthorized) {
      throw new AppError('Forbidden: Only the instructor or Super Admin can end this live class', 403);
    }

    if (session.status === LiveSessionStatus.ENDED) {
      return session;
    }

    // 1. Update Database Status
    const endedSession = await prisma.liveSession.update({
      where: { id: sessionId },
      data: {
        status: LiveSessionStatus.ENDED,
        endedAt: new Date(),
      },
    });

    // 2. Close LiveKit Room via RoomServiceClient
    try {
      const roomClient = this.getRoomServiceClient();
      await roomClient.deleteRoom(session.roomName);
    } catch (err: any) {
      console.warn(`[LiveKit SFU] Notice closing room ${session.roomName}:`, err.message || err);
    }

    // 3. Egress / Auto-lesson creation hook
    try {
      let archiveModule = await prisma.module.findFirst({
        where: {
          courseId: session.courseId,
          title: 'Live Class Archives',
        },
      });

      if (!archiveModule) {
        const highestModule = await prisma.module.findFirst({
          where: { courseId: session.courseId },
          orderBy: { orderIndex: 'desc' },
        });

        archiveModule = await prisma.module.create({
          data: {
            courseId: session.courseId,
            title: 'Live Class Archives',
            orderIndex: (highestModule?.orderIndex ?? 0) + 1,
          },
        });
      }

      const highestLesson = await prisma.lesson.findFirst({
        where: { moduleId: archiveModule.id },
        orderBy: { orderIndex: 'desc' },
      });

      const lesson = await prisma.lesson.create({
        data: {
          moduleId: archiveModule.id,
          title: `Recording: ${session.title} (${new Date().toLocaleDateString()})`,
          type: 'VIDEO',
          orderIndex: (highestLesson?.orderIndex ?? 0) + 1,
        },
      });

      // Automatically attach and transcode the DRM video asset for students
      const rawDir = path.join(process.cwd(), 'uploads', 'videos', 'raw');
      let sourceVideoPath: string | null = null;

      if (fs.existsSync(rawDir)) {
        const rawFiles = fs.readdirSync(rawDir).filter((f) => f.endsWith('.mp4') || f.endsWith('.webm'));
        if (rawFiles.length > 0) {
          sourceVideoPath = path.join(rawDir, rawFiles[rawFiles.length - 1]);
        }
      }

      const videoAsset = await prisma.videoAsset.create({
        data: {
          lessonId: lesson.id,
          rawUrl: sourceVideoPath ? `/uploads/videos/raw/${path.basename(sourceVideoPath)}` : null,
          status: sourceVideoPath ? VideoStatus.PROCESSING : VideoStatus.READY,
          hlsManifestUrl: sourceVideoPath ? null : '/uploads/videos/hls/test/master.m3u8',
        },
      });

      if (sourceVideoPath) {
        const mediaService = new MediaService();
        mediaService.processVideoEncryption(videoAsset.id, sourceVideoPath).catch((err) => {
          console.warn('[Auto-Archive Live Recording Transcode Error]:', err);
        });
      }
    } catch (archiveErr: any) {
      console.warn('[LiveKit Egress Hook] Auto-lesson archive note:', archiveErr?.message || archiveErr);
    }

    return endedSession;
  }

  /**
   * Retrieve session by ID
   * GET /api/v1/live/sessions/:sessionId
   */
  async getSessionById(sessionId: string) {
    const session = await prisma.liveSession.findUnique({
      where: { id: sessionId },
      include: {
        course: {
          select: { id: true, title: true, courseCode: true, instructorId: true },
        },
        instructor: {
          select: { id: true, fullName: true, email: true },
        },
      },
    });

    if (!session) {
      throw new AppError('Live session not found', 404);
    }

    return session;
  }

  /**
   * Get active live sessions for the current authenticated user
   * GET /api/v1/live/sessions/active
   */
  async getActiveSessionsForUser(userId: string, role: Role) {
    if (role === Role.ADMIN) {
      return [];
    }

    if (role === Role.SUPER_ADMIN) {
      return prisma.liveSession.findMany({
        where: { status: LiveSessionStatus.LIVE },
        include: {
          course: { select: { id: true, title: true, courseCode: true } },
          instructor: { select: { id: true, fullName: true } },
        },
        orderBy: { startedAt: 'desc' },
      });
    }

    if (role === Role.INSTRUCTOR) {
      return prisma.liveSession.findMany({
        where: {
          status: LiveSessionStatus.LIVE,
          course: { instructorId: userId },
        },
        include: {
          course: { select: { id: true, title: true, courseCode: true } },
          instructor: { select: { id: true, fullName: true } },
        },
        orderBy: { startedAt: 'desc' },
      });
    }

    // Role: STUDENT - check enrolled courses
    const enrollments = await prisma.enrollment.findMany({
      where: {
        userId,
        status: 'ACTIVE',
      },
      select: { courseId: true },
    });

    const enrolledCourseIds = enrollments.map((e) => e.courseId);

    if (enrolledCourseIds.length === 0) {
      return [];
    }

    return prisma.liveSession.findMany({
      where: {
        status: LiveSessionStatus.LIVE,
        courseId: { in: enrolledCourseIds },
      },
      include: {
        course: { select: { id: true, title: true, courseCode: true } },
        instructor: { select: { id: true, fullName: true } },
      },
      orderBy: { startedAt: 'desc' },
    });
  }

  /**
   * Get scheduled live sessions for the current authenticated user
   * GET /api/v1/live/sessions/scheduled
   */
  async getScheduledSessionsForUser(userId: string, role: Role) {
    if (role === Role.ADMIN) {
      return [];
    }

    if (role === Role.SUPER_ADMIN) {
      return prisma.liveSession.findMany({
        where: { status: LiveSessionStatus.SCHEDULED },
        include: {
          course: { select: { id: true, title: true, courseCode: true } },
          instructor: { select: { id: true, fullName: true } },
        },
        orderBy: { scheduledAt: 'asc' },
      });
    }

    if (role === Role.INSTRUCTOR) {
      return prisma.liveSession.findMany({
        where: {
          status: LiveSessionStatus.SCHEDULED,
          course: { instructorId: userId },
        },
        include: {
          course: { select: { id: true, title: true, courseCode: true } },
          instructor: { select: { id: true, fullName: true } },
        },
        orderBy: { scheduledAt: 'asc' },
      });
    }

    const enrollments = await prisma.enrollment.findMany({
      where: {
        userId,
        status: EnrollmentStatus.ACTIVE,
      },
      select: { courseId: true },
    });

    const enrolledCourseIds = enrollments.map((e) => e.courseId);

    if (enrolledCourseIds.length === 0) {
      return [];
    }

    return prisma.liveSession.findMany({
      where: {
        status: LiveSessionStatus.SCHEDULED,
        courseId: { in: enrolledCourseIds },
      },
      include: {
        course: { select: { id: true, title: true, courseCode: true } },
        instructor: { select: { id: true, fullName: true } },
      },
      orderBy: { scheduledAt: 'asc' },
    });
  }

  /**
   * Get active live session for a specific course
   * GET /api/v1/live/courses/:courseId/active
   */
  async getActiveSessionForCourse(courseId: string) {
    return prisma.liveSession.findFirst({
      where: {
        courseId,
        status: LiveSessionStatus.LIVE,
      },
      include: {
        instructor: { select: { id: true, fullName: true } },
      },
      orderBy: { startedAt: 'desc' },
    });
  }
}

export const liveService = new LiveService();
