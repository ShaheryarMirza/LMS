import { Role } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/apiResponse';
import { checkCourseAccess } from '../../utils/enrollmentCheck';

export class ResourcesService {
  async uploadResource(
    lessonId: string,
    userId: string,
    role: Role,
    file: Express.Multer.File
  ) {
    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      include: {
        module: {
          include: {
            course: true,
          },
        },
      },
    });

    if (!lesson) {
      throw new AppError('Lesson not found', 404);
    }

    if (role !== Role.SUPER_ADMIN && lesson.module.course.instructorId !== userId) {
      throw new AppError('Forbidden: You can only upload resources to your own course lessons', 403);
    }

    // Relative file URL for downloading/accessing file
    const fileUrl = `/uploads/resources/${file.filename}`;

    const resource = await prisma.courseResource.create({
      data: {
        lessonId,
        fileName: file.originalname,
        fileUrl,
        fileType: file.mimetype,
      },
    });

    return resource;
  }

  async getLessonResources(lessonId: string, userId: string, role: Role) {
    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      include: {
        module: true,
      },
    });

    if (!lesson) {
      throw new AppError('Lesson not found', 404);
    }

    await checkCourseAccess(userId, role, lesson.module.courseId);

    const resources = await prisma.courseResource.findMany({
      where: { lessonId },
      orderBy: { createdAt: 'desc' },
    });

    return resources;
  }

  async deleteResource(resourceId: string, userId: string, role: Role) {
    const resource = await prisma.courseResource.findUnique({
      where: { id: resourceId },
      include: {
        lesson: {
          include: {
            module: {
              include: {
                course: true,
              },
            },
          },
        },
      },
    });

    if (!resource) {
      throw new AppError('Resource not found', 404);
    }

    if (role !== Role.SUPER_ADMIN && resource.lesson.module.course.instructorId !== userId) {
      throw new AppError('Forbidden: You can only delete resources from your own course lessons', 403);
    }

    await prisma.courseResource.delete({
      where: { id: resourceId },
    });

    return { id: resourceId };
  }
}

export const resourcesService = new ResourcesService();
