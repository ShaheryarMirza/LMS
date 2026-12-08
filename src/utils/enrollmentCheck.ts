import { Role, EnrollmentStatus } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from './apiResponse';

export const checkCourseAccess = async (
  userId: string,
  userRole: Role,
  courseId: string
): Promise<void> => {
  // Admins must NOT have access to course content
  if (userRole === Role.ADMIN) {
    throw new AppError('Access denied. Admins cannot view or modify course content.', 403);
  }

  // Super Admins have access to all courses
  if (userRole === Role.SUPER_ADMIN) {
    return;
  }

  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { instructorId: true },
  });

  if (!course) {
    throw new AppError('Course not found', 404);
  }

  // Instructors have access if they own the course
  if (userRole === Role.INSTRUCTOR && course.instructorId === userId) {
    return;
  }

  // Students (or non-owner instructors) must be enrolled
  const enrollment = await prisma.enrollment.findUnique({
    where: {
      userId_courseId: {
        userId,
        courseId,
      },
    },
  });

  if (!enrollment) {
    throw new AppError('Forbidden: You are not enrolled in this course', 403);
  }

  if (enrollment.status === EnrollmentStatus.REVOKED) {
    throw new AppError(
      'Forbidden: Your course enrollment has been revoked. Please contact administration.',
      403
    );
  }

  const now = new Date();
  if (enrollment.expiresAt && now > enrollment.expiresAt) {
    if (enrollment.status !== EnrollmentStatus.EXPIRED) {
      await prisma.enrollment.update({
        where: { id: enrollment.id },
        data: { status: EnrollmentStatus.EXPIRED },
      });
    }
    throw new AppError(
      'Your course access has expired. Please contact administration to renew.',
      403
    );
  }

  if (enrollment.status === EnrollmentStatus.EXPIRED) {
    throw new AppError(
      'Your course access has expired. Please contact administration to renew.',
      403
    );
  }

  if (enrollment.status !== EnrollmentStatus.ACTIVE) {
    throw new AppError('Forbidden: Course enrollment is not active', 403);
  }
};
