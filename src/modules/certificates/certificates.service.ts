import crypto from 'crypto';
import { Role, LessonType } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/apiResponse';
import { checkCourseAccess } from '../../utils/enrollmentCheck';

export class CertificatesService {
  async getOrGenerateCertificate(courseId: string, userId: string, userRole: Role) {
    await checkCourseAccess(userId, userRole, courseId);

    const course = await prisma.course.findUnique({
      where: { id: courseId },
      include: {
        modules: {
          include: {
            lessons: {
              include: {
                quiz: true,
              },
            },
          },
        },
      },
    });

    if (!course) {
      throw new AppError('Course not found', 404);
    }

    // Check if certificate already exists
    const existingCert = await prisma.certificate.findFirst({
      where: {
        userId,
        courseId,
      },
      include: {
        user: { select: { fullName: true, email: true } },
        course: { select: { title: true } },
      },
    });

    if (existingCert) {
      return existingCert;
    }

    // Verify all lessons and quizzes completed
    const allLessons = course.modules.flatMap((m) => m.lessons);
    if (allLessons.length === 0) {
      throw new AppError('Course has no content lessons', 400);
    }

    for (const lesson of allLessons) {
      if (lesson.type === LessonType.VIDEO || lesson.type === LessonType.DOCUMENT) {
        const progress = await prisma.lessonProgress.findUnique({
          where: {
            userId_lessonId: {
              userId,
              lessonId: lesson.id,
            },
          },
        });
        if (!progress || !progress.completed) {
          throw new AppError('Course requirements not yet completed. Complete all video and document lessons first.', 400);
        }
      } else if (lesson.type === LessonType.QUIZ && lesson.quiz) {
        const passingAttempt = await prisma.quizAttempt.findFirst({
          where: {
            userId,
            quizId: lesson.quiz.id,
            passed: true,
          },
        });
        if (!passingAttempt) {
          throw new AppError('Course requirements not yet completed. Pass all module quizzes first.', 400);
        }
      }
    }

    // Generate new Certificate
    const credentialId = `CERT-${crypto.randomUUID().toUpperCase()}`;
    const qrCodeUrl = `/verify/${credentialId}`;

    const newCert = await prisma.certificate.create({
      data: {
        userId,
        courseId,
        credentialId,
        qrCodeUrl,
      },
      include: {
        user: { select: { fullName: true, email: true } },
        course: { select: { title: true } },
      },
    });

    // Notify user
    await prisma.notification.create({
      data: {
        userId,
        title: 'Certificate Issued!',
        message: `Congratulations! You earned a certificate of completion for "${course.title}".`,
        link: `/verify/${credentialId}`,
      },
    });

    return newCert;
  }

  async verifyCertificate(credentialId: string) {
    const cert = await prisma.certificate.findUnique({
      where: { credentialId },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
        course: {
          select: {
            id: true,
            title: true,
            description: true,
            instructor: {
              select: {
                fullName: true,
              },
            },
          },
        },
      },
    });

    if (!cert) {
      throw new AppError('Invalid or unverified certificate credential ID', 404);
    }

    return {
      isValid: true,
      credentialId: cert.credentialId,
      studentName: cert.user.fullName,
      courseTitle: cert.course.title,
      instructorName: cert.course.instructor.fullName,
      issuedAt: cert.issuedAt,
      qrCodeUrl: cert.qrCodeUrl,
      verificationUrl: `/verify/${cert.credentialId}`,
    };
  }
}

export const certificatesService = new CertificatesService();
