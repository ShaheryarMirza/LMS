import { Role } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/apiResponse';
import { checkCourseAccess } from '../../utils/enrollmentCheck';
import { CreateThreadInput, CreateReplyInput } from './forum.schema';

export class ForumService {
  async createThread(
    courseId: string,
    authorId: string,
    role: Role,
    input: CreateThreadInput
  ) {
    await checkCourseAccess(authorId, role, courseId);

    const thread = await prisma.forumThread.create({
      data: {
        courseId,
        authorId,
        title: input.title,
        content: input.content,
      },
      include: {
        author: {
          select: {
            id: true,
            fullName: true,
            role: true,
          },
        },
      },
    });

    return thread;
  }

  async getCourseThreads(
    courseId: string,
    userId: string,
    role: Role,
    page: number = 1,
    limit: number = 10
  ) {
    await checkCourseAccess(userId, role, courseId);

    const skip = (page - 1) * limit;

    const [threads, totalCount] = await Promise.all([
      prisma.forumThread.findMany({
        where: { courseId },
        skip,
        take: limit,
        orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
        include: {
          author: {
            select: {
              id: true,
              fullName: true,
              role: true,
            },
          },
          _count: {
            select: { replies: true },
          },
        },
      }),
      prisma.forumThread.count({ where: { courseId } }),
    ]);

    return {
      threads: threads.map((t) => ({
        id: t.id,
        courseId: t.courseId,
        title: t.title,
        content: t.content,
        isPinned: t.isPinned,
        createdAt: t.createdAt,
        author: t.author,
        replyCount: t._count.replies,
      })),
      pagination: {
        total: totalCount,
        page,
        limit,
        totalPages: Math.ceil(totalCount / limit),
      },
    };
  }

  async getThreadById(threadId: string, userId: string, role: Role) {
    const thread = await prisma.forumThread.findUnique({
      where: { id: threadId },
      include: {
        author: {
          select: {
            id: true,
            fullName: true,
            role: true,
          },
        },
        replies: {
          orderBy: { createdAt: 'asc' },
          include: {
            author: {
              select: {
                id: true,
                fullName: true,
                role: true,
              },
            },
          },
        },
      },
    });

    if (!thread) {
      throw new AppError('Forum thread not found', 404);
    }

    await checkCourseAccess(userId, role, thread.courseId);

    return thread;
  }

  async createReply(
    threadId: string,
    authorId: string,
    role: Role,
    input: CreateReplyInput
  ) {
    const thread = await prisma.forumThread.findUnique({
      where: { id: threadId },
      select: { courseId: true, authorId: true, title: true },
    });

    if (!thread) {
      throw new AppError('Forum thread not found', 404);
    }

    await checkCourseAccess(authorId, role, thread.courseId);

    const reply = await prisma.forumReply.create({
      data: {
        threadId,
        authorId,
        content: input.content,
      },
      include: {
        author: {
          select: {
            id: true,
            fullName: true,
            role: true,
          },
        },
      },
    });

    // Notify thread author if reply was by someone else
    if (thread.authorId !== authorId) {
      await prisma.notification.create({
        data: {
          userId: thread.authorId,
          title: 'New Forum Reply',
          message: `${reply.author.fullName} replied to your thread "${thread.title}".`,
          link: `/forum/threads/${threadId}`,
        },
      });
    }

    return reply;
  }

  async deleteThread(threadId: string, userId: string, role: Role) {
    const thread = await prisma.forumThread.findUnique({
      where: { id: threadId },
      include: {
        course: {
          select: { instructorId: true },
        },
      },
    });

    if (!thread) {
      throw new AppError('Forum thread not found', 404);
    }

    const isAuthor = thread.authorId === userId;
    const isCourseInstructor = thread.course.instructorId === userId;
    const isAdmin = role === Role.ADMIN || role === Role.SUPER_ADMIN;

    if (!isAuthor && !isCourseInstructor && !isAdmin) {
      throw new AppError('Forbidden: You can only delete your own threads or course threads you instruct', 403);
    }

    await prisma.forumThread.delete({
      where: { id: threadId },
    });

    return { id: threadId };
  }

  async deleteReply(replyId: string, userId: string, role: Role) {
    const reply = await prisma.forumReply.findUnique({
      where: { id: replyId },
      include: {
        thread: {
          include: {
            course: {
              select: { instructorId: true },
            },
          },
        },
      },
    });

    if (!reply) {
      throw new AppError('Forum reply not found', 404);
    }

    const isAuthor = reply.authorId === userId;
    const isCourseInstructor = reply.thread.course.instructorId === userId;
    const isAdmin = role === Role.ADMIN || role === Role.SUPER_ADMIN;

    if (!isAuthor && !isCourseInstructor && !isAdmin) {
      throw new AppError('Forbidden: You can only delete your own replies or replies in your course', 403);
    }

    await prisma.forumReply.delete({
      where: { id: replyId },
    });

    return { id: replyId };
  }

  async togglePinThread(threadId: string, userId: string, role: Role) {
    const thread = await prisma.forumThread.findUnique({
      where: { id: threadId },
      include: {
        course: {
          select: { instructorId: true },
        },
      },
    });

    if (!thread) {
      throw new AppError('Forum thread not found', 404);
    }

    const isCourseInstructor = thread.course.instructorId === userId;
    const isAdmin = role === Role.ADMIN || role === Role.SUPER_ADMIN;

    if (!isCourseInstructor && !isAdmin) {
      throw new AppError('Forbidden: Only the course instructor or admins can pin threads', 403);
    }

    const updated = await prisma.forumThread.update({
      where: { id: threadId },
      data: { isPinned: !thread.isPinned },
    });

    return updated;
  }

  async getInstructorThreads(userId: string, role: Role, courseId?: string) {
    let courseFilter: any = {};
    if (courseId) {
      if (role === Role.INSTRUCTOR) {
        const course = await prisma.course.findUnique({
          where: { id: courseId },
          select: { instructorId: true },
        });
        if (!course || course.instructorId !== userId) {
          throw new AppError('Forbidden: Course does not belong to you', 403);
        }
      }
      courseFilter = { id: courseId };
    } else {
      if (role === Role.INSTRUCTOR) {
        courseFilter = { instructorId: userId };
      }
    }

    const threads = await prisma.forumThread.findMany({
      where: {
        course: courseFilter,
      },
      include: {
        course: {
          select: {
            id: true,
            title: true,
          },
        },
        author: {
          select: {
            id: true,
            fullName: true,
            email: true,
            role: true,
          },
        },
        _count: {
          select: {
            replies: true,
          },
        },
        replies: {
          include: {
            author: {
              select: {
                id: true,
                fullName: true,
                email: true,
                role: true,
              },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
    });

    return threads;
  }
}

export const forumService = new ForumService();
