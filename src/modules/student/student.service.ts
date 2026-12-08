import { EnrollmentStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';

export class StudentService {
  async getEnrolledCourses(userId: string) {
    const now = new Date();

    // Query strictly active, non-expired enrollments for this student
    const enrollments = await prisma.enrollment.findMany({
      where: {
        userId,
        status: EnrollmentStatus.ACTIVE,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      include: {
        course: {
          include: {
            instructor: {
              select: {
                id: true,
                fullName: true,
                email: true,
                bio: true,
              },
            },
            modules: {
              include: {
                lessons: {
                  select: { id: true },
                },
              },
            },
          },
        },
      },
      orderBy: { enrolledAt: 'desc' },
    });

    // Fetch completed lessons for this student
    const completedProgress = await prisma.lessonProgress.findMany({
      where: {
        userId,
        completed: true,
      },
      select: { lessonId: true },
    });

    const completedLessonIds = new Set(completedProgress.map((p) => p.lessonId));

    const courses = enrollments.map((enrollment) => {
      const course = enrollment.course;
      const allLessonIds = course.modules.flatMap((m) => m.lessons.map((l) => l.id));
      const totalLessons = allLessonIds.length;
      const completedLessons = allLessonIds.filter((id) => completedLessonIds.has(id)).length;
      const progressPercentage =
        totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

      let daysRemaining: number | null = null;
      if (enrollment.expiresAt) {
        const diffMs = enrollment.expiresAt.getTime() - now.getTime();
        daysRemaining = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
      }

      return {
        id: course.id,
        title: course.title,
        description: course.description,
        accessType: course.accessType,
        status: course.status,
        isPublished: course.isPublished,
        createdAt: course.createdAt,
        instructor: course.instructor,
        enrolledAt: enrollment.enrolledAt,
        expiresAt: enrollment.expiresAt,
        daysRemaining,
        enrollmentStatus: enrollment.status,
        progress: {
          totalLessons,
          completedLessons,
          progressPercentage,
        },
      };
    });

    return courses;
  }

  async getStudentStats(userId: string) {
    const courses = await this.getEnrolledCourses(userId);
    const activeCoursesCount = courses.length;
    const completedLecturesCount = courses.reduce(
      (acc, c) => acc + (c.progress.completedLessons || 0),
      0
    );
    const totalLessons = courses.reduce((acc, c) => acc + (c.progress.totalLessons || 0), 0);
    const overallProgress =
      totalLessons > 0 ? Math.round((completedLecturesCount / totalLessons) * 100) : 0;

    const quizzesPassedCount = await prisma.quizAttempt.count({
      where: {
        userId,
        passed: true,
      },
    });

    const boundDevicesCount = await prisma.registeredDevice.count({
      where: { userId },
    });

    return {
      activeCoursesCount,
      completedLecturesCount,
      totalLessons,
      overallProgress,
      quizzesPassedCount,
      boundDevicesCount,
      maxDevices: 2,
    };
  }
}

export const studentService = new StudentService();
