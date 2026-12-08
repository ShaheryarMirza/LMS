import { Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from './apiResponse';

export const checkPrerequisiteAccess = async (
  userId: string,
  userRole: Role,
  lessonId: string
): Promise<void> => {
  // Admins and Super Admins bypass prerequisite locks
  if (userRole === Role.ADMIN || userRole === Role.SUPER_ADMIN) {
    return;
  }

  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    select: {
      prerequisiteLessonId: true,
      module: {
        select: {
          course: {
            select: { instructorId: true },
          },
        },
      },
    },
  });

  if (!lesson) {
    throw new AppError('Lesson not found', 404);
  }

  // Course instructor bypasses prerequisite lock for their course
  if (userRole === Role.INSTRUCTOR && lesson.module.course.instructorId === userId) {
    return;
  }

  if (lesson.prerequisiteLessonId) {
    const prereqProgress = await prisma.lessonProgress.findUnique({
      where: {
        userId_lessonId: {
          userId,
          lessonId: lesson.prerequisiteLessonId,
        },
      },
    });

    if (!prereqProgress || !prereqProgress.completed) {
      throw new AppError('Prerequisite lesson incomplete', 403);
    }
  }
};
