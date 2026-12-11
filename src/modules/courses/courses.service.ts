import { Role, CourseAccessType, CourseStatus, EnrollmentStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/apiResponse';
import { emailService } from '../notifications/email.service';
import {
  CreateCourseInput,
  UpdateCourseInput,
  CreateModuleInput,
  CreateLessonInput,
  EnrollStudentInput,
  EnrollBatchInput,
} from './courses.schema';

export class CoursesService {
  async createCourse(instructorId: string, input: CreateCourseInput) {
    if (input.courseCode) {
      const existing = await prisma.course.findUnique({
        where: { courseCode: input.courseCode },
      });
      if (existing) {
        throw new AppError(`Course code "${input.courseCode}" is already in use`, 409);
      }
    }

    const course = await prisma.course.create({
      data: {
        title: input.title,
        description: input.description,
        courseCode: input.courseCode || null,
        accessType: input.accessType ?? CourseAccessType.FREE,
        status: input.isPublished ? CourseStatus.PUBLISHED : CourseStatus.DRAFT,
        isPublished: input.isPublished ?? false,
        instructorId,
      },
      include: {
        instructor: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
    });

    return course;
  }

  async updateCourse(
    courseId: string,
    instructorId: string,
    role: Role,
    input: UpdateCourseInput
  ) {
    const course = await prisma.course.findUnique({
      where: { id: courseId },
    });

    if (!course) {
      throw new AppError('Course not found', 404);
    }

    if (role !== Role.SUPER_ADMIN && course.instructorId !== instructorId) {
      throw new AppError('Forbidden: You can only edit your own courses', 403);
    }

    if (input.courseCode && input.courseCode !== course.courseCode) {
      const existing = await prisma.course.findUnique({
        where: { courseCode: input.courseCode },
      });
      if (existing) {
        throw new AppError(`Course code "${input.courseCode}" is already in use`, 409);
      }
    }

    const updateData: any = {};
    if (input.title !== undefined) updateData.title = input.title;
    if (input.description !== undefined) updateData.description = input.description;
    if (input.courseCode !== undefined) updateData.courseCode = input.courseCode || null;
    if (input.accessType !== undefined) updateData.accessType = input.accessType;
    if (input.isPublished !== undefined) {
      updateData.isPublished = input.isPublished;
      if (input.isPublished) {
        updateData.status = CourseStatus.PUBLISHED;
      }
    }

    const updated = await prisma.course.update({
      where: { id: courseId },
      data: updateData,
      include: {
        instructor: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
    });

    return updated;
  }

  async getCourses(userId?: string, role?: Role) {
    let whereClause: any = {
      OR: [
        { isPublished: true },
        { status: CourseStatus.PUBLISHED },
      ],
    };

    if (role === Role.ADMIN) {
      throw new AppError('Access denied. Admins cannot view or modify course content.', 403);
    }

    if (role === Role.INSTRUCTOR && userId) {
      whereClause = { instructorId: userId };
    } else if (role === Role.SUPER_ADMIN) {
      whereClause = {};
    }

    const courses = await prisma.course.findMany({
      where: whereClause,
      include: {
        instructor: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
        modules: {
          orderBy: { orderIndex: 'asc' },
          include: {
            lessons: {
              orderBy: { orderIndex: 'asc' },
              select: {
                id: true,
                title: true,
                type: true,
                orderIndex: true,
                prerequisiteLessonId: true,
                videoAsset: {
                  select: {
                    id: true,
                    status: true,
                    rawUrl: true,
                    hlsManifestUrl: true,
                  },
                },
              },
            },
          },
        },
        _count: {
          select: {
            enrollments: true,
            modules: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    let enrolledCourseIds = new Set<string>();
    if (userId) {
      const userEnrollments = await prisma.enrollment.findMany({
        where: { userId },
        select: { courseId: true },
      });
      enrolledCourseIds = new Set(userEnrollments.map((e) => e.courseId));
    }

    return courses.map((course) => ({
      ...course,
      isEnrolled: enrolledCourseIds.has(course.id),
    }));
  }

  async getPublishedCourses() {
    return this.getCourses();
  }

  async getCourseById(courseId: string) {
    const course = await prisma.course.findUnique({
      where: { id: courseId },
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
          orderBy: { orderIndex: 'asc' },
          include: {
            lessons: {
              orderBy: { orderIndex: 'asc' },
              select: {
                id: true,
                title: true,
                type: true,
                orderIndex: true,
                prerequisiteLessonId: true,
                videoAsset: {
                  select: {
                    id: true,
                    status: true,
                    rawUrl: true,
                    hlsManifestUrl: true,
                  },
                },
              },
            },
          },
        },
        _count: {
          select: {
            enrollments: true,
            modules: true,
          },
        },
      },
    });

    if (!course) {
      throw new AppError('Course not found', 404);
    }

    return course;
  }

  async updateCourseStatus(
    courseId: string,
    newStatus: CourseStatus,
    requesterUserId: string,
    requesterRole: Role
  ) {
    const course = await prisma.course.findUnique({
      where: { id: courseId },
    });

    if (!course) {
      throw new AppError('Course not found', 404);
    }

    const isSuperAdmin = requesterRole === Role.SUPER_ADMIN;
    const isOwner = course.instructorId === requesterUserId;

    if (!isSuperAdmin && !isOwner) {
      throw new AppError('Forbidden: Access denied to course lifecycle status update', 403);
    }

    // Instructors can directly update their own course status to PUBLISHED or DRAFT
    if (!isSuperAdmin && isOwner) {
      const allowedStatuses: CourseStatus[] = [
        CourseStatus.DRAFT,
        CourseStatus.PUBLISHED,
        CourseStatus.UNDER_REVIEW,
      ];
      if (!allowedStatuses.includes(newStatus)) {
        throw new AppError('Instructors can only update course status to DRAFT, PUBLISHED, or UNDER_REVIEW', 403);
      }
    }

    const updated = await prisma.course.update({
      where: { id: courseId },
      data: {
        status: newStatus,
        isPublished: newStatus === CourseStatus.PUBLISHED,
      },
    });

    return updated;
  }

  async addModule(courseId: string, instructorId: string, role: Role, input: CreateModuleInput) {
    const course = await prisma.course.findUnique({
      where: { id: courseId },
    });

    if (!course) {
      throw new AppError('Course not found', 404);
    }

    if (role !== Role.SUPER_ADMIN && course.instructorId !== instructorId) {
      throw new AppError('Forbidden: You can only modify your own courses', 403);
    }

    const newModule = await prisma.module.create({
      data: {
        courseId,
        title: input.title,
        orderIndex: input.orderIndex,
      },
    });

    return newModule;
  }

  async addLesson(moduleId: string, instructorId: string, role: Role, input: CreateLessonInput) {
    const targetModule = await prisma.module.findUnique({
      where: { id: moduleId },
      include: {
        course: true,
      },
    });

    if (!targetModule) {
      throw new AppError('Module not found', 404);
    }

    if (role !== Role.SUPER_ADMIN && targetModule.course.instructorId !== instructorId) {
      throw new AppError('Forbidden: You can only modify your own course modules', 403);
    }

    if (input.prerequisiteLessonId) {
      const prereq = await prisma.lesson.findUnique({
        where: { id: input.prerequisiteLessonId },
      });
      if (!prereq) {
        throw new AppError('Prerequisite lesson not found', 404);
      }
    }

    const lesson = await prisma.lesson.create({
      data: {
        moduleId,
        title: input.title,
        type: input.type,
        orderIndex: input.orderIndex,
        prerequisiteLessonId: input.prerequisiteLessonId || null,
      },
    });

    // Notify active enrolled students with email addresses
    const now = new Date();
    void prisma.enrollment
      .findMany({
        where: {
          courseId: targetModule.courseId,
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
      })
      .then((enrollments) => {
        const students = enrollments.map((e) => e.user);
        return emailService.sendNewLessonEmail(students, targetModule.course, lesson);
      })
      .catch((err) => {
        console.error('[CoursesService] Failed to send new lesson emails:', err);
      });

    return lesson;
  }

  async enrollStudent(courseId: string, userId: string) {
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      include: {
        instructor: {
          select: { email: true, fullName: true },
        },
      },
    });

    if (!course) {
      throw new AppError('Course not found', 404);
    }

    if (course.accessType === CourseAccessType.INVITE_ONLY) {
      throw new AppError('Course is invite-only', 403);
    }

    const existingEnrollment = await prisma.enrollment.findUnique({
      where: {
        userId_courseId: {
          userId,
          courseId,
        },
      },
    });

    if (existingEnrollment) {
      return existingEnrollment;
    }

    const enrollment = await prisma.enrollment.create({
      data: {
        userId,
        courseId,
      },
      include: {
        user: {
          select: { email: true, fullName: true, studentId: true },
        },
      },
    });

    void Promise.allSettled([
      emailService.sendStudentEnrollmentEmail(enrollment.user, course, enrollment),
      emailService.sendInstructorEnrollmentAlert(course.instructor, enrollment.user, course),
    ]);

    return enrollment;
  }

  async adminEnrollStudent(
    courseId: string,
    requesterUserId: string,
    requesterRole: Role,
    input: EnrollStudentInput
  ) {
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      include: {
        instructor: {
          select: { email: true, fullName: true },
        },
      },
    });

    if (!course) {
      throw new AppError('Course not found', 404);
    }

    if (requesterRole !== Role.ADMIN && requesterRole !== Role.SUPER_ADMIN && course.instructorId !== requesterUserId) {
      throw new AppError('Forbidden: Only admins or course instructors can enroll students into invite-only courses', 403);
    }

    let targetUserId = input.userId;
    if (!targetUserId && input.email) {
      const targetUser = await prisma.user.findUnique({
        where: { email: input.email },
      });
      if (!targetUser) {
        throw new AppError(`User with email ${input.email} not found`, 404);
      }
      targetUserId = targetUser.id;
    }

    if (!targetUserId) {
      throw new AppError('Either email or userId must be provided for enrollment', 400);
    }

    const existingEnrollment = await prisma.enrollment.findUnique({
      where: {
        userId_courseId: {
          userId: targetUserId,
          courseId,
        },
      },
    });

    if (existingEnrollment) {
      return existingEnrollment;
    }

    const expiresAt = input.expiresAt ? new Date(input.expiresAt) : null;

    const enrollment = await prisma.enrollment.create({
      data: {
        userId: targetUserId,
        courseId,
        expiresAt,
      },
      include: {
        user: {
          select: { email: true, fullName: true, studentId: true },
        },
      },
    });

    void Promise.allSettled([
      emailService.sendStudentEnrollmentEmail(enrollment.user, course, enrollment),
      emailService.sendInstructorEnrollmentAlert(course.instructor, enrollment.user, course),
    ]);

    return enrollment;
  }

  async adminEnrollBatch(
    courseId: string,
    requesterUserId: string,
    requesterRole: Role,
    input: EnrollBatchInput
  ) {
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      include: {
        instructor: {
          select: { email: true, fullName: true },
        },
      },
    });

    if (!course) {
      throw new AppError('Course not found', 404);
    }

    if (requesterRole !== Role.ADMIN && requesterRole !== Role.SUPER_ADMIN && course.instructorId !== requesterUserId) {
      throw new AppError('Forbidden: Only admins or course instructors can batch enroll students', 403);
    }

    const users = await prisma.user.findMany({
      where: {
        email: { in: input.emails },
      },
    });

    const expiresAt = input.expiresAt ? new Date(input.expiresAt) : null;

    const results = await prisma.$transaction(async (tx) => {
      const records = [];
      for (const user of users) {
        const res = await tx.enrollment.upsert({
          where: {
            userId_courseId: {
              userId: user.id,
              courseId,
            },
          },
          update: { expiresAt },
          create: {
            userId: user.id,
            courseId,
            expiresAt,
          },
        });
        records.push(res);
      }
      return records;
    });

    const skippedEmails = input.emails.filter((e) => !users.some((u) => u.email === e));

    void Promise.allSettled(
      users.flatMap((student) => [
        emailService.sendStudentEnrollmentEmail(student, course, { expiresAt }),
        emailService.sendInstructorEnrollmentAlert(course.instructor, student, course),
      ])
    );

    return {
      enrolledCount: results.length,
      requestedEmailsCount: input.emails.length,
      foundUsersCount: users.length,
      skippedEmails,
    };
  }

  async revokeEnrollment(courseId: string, userId: string, requesterUserId: string, requesterRole: Role) {
    const course = await prisma.course.findUnique({
      where: { id: courseId },
    });

    if (!course) {
      throw new AppError('Course not found', 404);
    }

    if (requesterRole !== Role.ADMIN && requesterRole !== Role.SUPER_ADMIN && course.instructorId !== requesterUserId) {
      throw new AppError('Forbidden: Only admins or course instructors can revoke enrollments', 403);
    }

    const enrollment = await prisma.enrollment.findUnique({
      where: {
        userId_courseId: {
          userId,
          courseId,
        },
      },
    });

    if (!enrollment) {
      throw new AppError('Enrollment record not found', 404);
    }

    await prisma.enrollment.delete({
      where: {
        userId_courseId: {
          userId,
          courseId,
        },
      },
    });

    return { courseId, userId, revoked: true };
  }

  async getCourseRoster(courseId: string, requesterUserId: string, requesterRole: Role) {
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      include: {
        modules: {
          include: {
            lessons: true,
          },
        },
        enrollments: {
          include: {
            user: {
              select: {
                id: true,
                email: true,
                fullName: true,
                sessions: {
                  orderBy: { lastActiveAt: 'desc' },
                  take: 1,
                  select: { lastActiveAt: true },
                },
                lessonProgress: {
                  include: { lesson: true },
                },
                quizAttempts: {
                  orderBy: { completedAt: 'desc' },
                },
              },
            },
          },
          orderBy: { enrolledAt: 'desc' },
        },
      },
    });

    if (!course) {
      throw new AppError('Course not found', 404);
    }

    if (requesterRole !== Role.ADMIN && requesterRole !== Role.SUPER_ADMIN && course.instructorId !== requesterUserId) {
      throw new AppError('Forbidden: You can only view the roster for your own courses', 403);
    }

    const allLessons = course.modules.flatMap((m) => m.lessons);
    const totalLessonsCount = allLessons.length;

    const roster = course.enrollments.map((e) => {
      const student = e.user;
      const studentProgresses = student.lessonProgress.filter((lp) =>
        allLessons.some((l) => l.id === lp.lessonId)
      );

      const completedCount = studentProgresses.filter((lp) => lp.completed).length;
      const progressPercentage =
        totalLessonsCount > 0
          ? Math.round((completedCount / totalLessonsCount) * 100)
          : 0;

      const lastActiveAt = student.sessions[0]?.lastActiveAt || e.enrolledAt;

      const quizScores = student.quizAttempts.map((qa) => ({
        attemptId: qa.id,
        quizId: qa.quizId,
        score: qa.score,
        passed: qa.passed,
        completedAt: qa.completedAt,
      }));

      return {
        userId: student.id,
        fullName: student.fullName,
        email: student.email,
        enrolledAt: e.enrolledAt,
        expiresAt: e.expiresAt,
        completedLessonsCount: completedCount,
        totalLessonsCount,
        progressPercentage,
        lastActiveAt,
        quizScores,
      };
    });

    return {
      courseId: course.id,
      courseTitle: course.title,
      totalEnrolled: roster.length,
      roster,
    };
  }

  async deleteCourse(courseId: string, userId: string, role: Role) {
    const course = await prisma.course.findUnique({ where: { id: courseId } });
    if (!course) {
      throw new AppError('Course not found', 404);
    }
    if (role !== Role.SUPER_ADMIN && course.instructorId !== userId) {
      throw new AppError('Forbidden: you can only delete your own courses', 403);
    }
    await prisma.course.delete({ where: { id: courseId } });
    return { success: true, message: 'Course deleted successfully' };
  }

  async updateModule(
    moduleId: string,
    instructorId: string,
    role: Role,
    data: { title?: string; orderIndex?: number }
  ) {
    const targetModule = await prisma.module.findUnique({
      where: { id: moduleId },
      include: { course: true },
    });

    if (!targetModule) {
      throw new AppError('Module not found', 404);
    }

    if (role !== Role.SUPER_ADMIN && targetModule.course.instructorId !== instructorId) {
      throw new AppError('Forbidden: You can only modify your own course modules', 403);
    }

    const updatedModule = await prisma.module.update({
      where: { id: moduleId },
      data: {
        ...(data.title ? { title: data.title.trim() } : {}),
        ...(typeof data.orderIndex === 'number' ? { orderIndex: data.orderIndex } : {}),
      },
    });

    return updatedModule;
  }

  async deleteModule(moduleId: string, instructorId: string, role: Role) {
    const targetModule = await prisma.module.findUnique({
      where: { id: moduleId },
      include: { course: true },
    });

    if (!targetModule) {
      throw new AppError('Module not found', 404);
    }

    if (role !== Role.SUPER_ADMIN && targetModule.course.instructorId !== instructorId) {
      throw new AppError('Forbidden: You can only delete your own course modules', 403);
    }

    await prisma.module.delete({
      where: { id: moduleId },
    });

    return { success: true, message: 'Module deleted successfully' };
  }

  async updateLesson(
    lessonId: string,
    instructorId: string,
    role: Role,
    data: {
      title?: string;
      type?: any;
      prerequisiteLessonId?: string | null;
      orderIndex?: number;
    }
  ) {
    const targetLesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      include: {
        module: {
          include: { course: true },
        },
      },
    });

    if (!targetLesson) {
      throw new AppError('Lesson not found', 404);
    }

    if (role !== Role.SUPER_ADMIN && targetLesson.module.course.instructorId !== instructorId) {
      throw new AppError('Forbidden: You can only modify your own course lessons', 403);
    }

    if (data.prerequisiteLessonId) {
      const prereq = await prisma.lesson.findUnique({
        where: { id: data.prerequisiteLessonId },
        include: { module: true },
      });
      if (!prereq || prereq.module.courseId !== targetLesson.module.courseId) {
        throw new AppError('Prerequisite lesson must belong to the same course', 400);
      }
      if (data.prerequisiteLessonId === lessonId) {
        throw new AppError('A lesson cannot be its own prerequisite', 400);
      }
    }

    const updatedLesson = await prisma.lesson.update({
      where: { id: lessonId },
      data: {
        ...(data.title ? { title: data.title.trim() } : {}),
        ...(data.type ? { type: data.type } : {}),
        ...(data.prerequisiteLessonId !== undefined ? { prerequisiteLessonId: data.prerequisiteLessonId } : {}),
        ...(typeof data.orderIndex === 'number' ? { orderIndex: data.orderIndex } : {}),
      },
    });

    return updatedLesson;
  }

  async deleteLesson(lessonId: string, instructorId: string, role: Role) {
    const targetLesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      include: {
        module: {
          include: { course: true },
        },
      },
    });

    if (!targetLesson) {
      throw new AppError('Lesson not found', 404);
    }

    if (role !== Role.SUPER_ADMIN && targetLesson.module.course.instructorId !== instructorId) {
      throw new AppError('Forbidden: You can only delete your own course lessons', 403);
    }

    await prisma.lesson.delete({
      where: { id: lessonId },
    });

    return { success: true, message: 'Lesson deleted successfully' };
  }
}

export const coursesService = new CoursesService();
