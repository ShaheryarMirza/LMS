import { Role, LessonType } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/apiResponse';

export class AnalyticsService {
  async getCourseAnalytics(courseId: string, userId: string, role: Role) {
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      include: {
        enrollments: {
          select: { userId: true },
        },
        modules: {
          orderBy: { orderIndex: 'asc' },
          include: {
            lessons: {
              orderBy: { orderIndex: 'asc' },
              include: {
                quiz: {
                  include: {
                    questions: {
                      include: {
                        options: true,
                        attemptAnswers: true,
                      },
                    },
                    quizAttempts: true,
                  },
                },
                lessonProgress: true,
              },
            },
          },
        },
      },
    });

    if (!course) {
      throw new AppError('Course not found', 404);
    }

    if (role !== Role.ADMIN && role !== Role.SUPER_ADMIN && course.instructorId !== userId) {
      throw new AppError('Forbidden: You can only view analytics for your own courses', 403);
    }

    const enrollmentCount = course.enrollments.length;
    const enrolledUserIds = course.enrollments.map((e) => e.userId);

    const allLessons = course.modules.flatMap((m) => m.lessons);

    // Calculate Completion Rate
    let completedStudentCount = 0;
    if (enrollmentCount > 0 && allLessons.length > 0) {
      for (const studentId of enrolledUserIds) {
        let isComplete = true;
        for (const lesson of allLessons) {
          if (lesson.type === LessonType.VIDEO || lesson.type === LessonType.DOCUMENT) {
            const prog = lesson.lessonProgress.find((p) => p.userId === studentId);
            if (!prog || !prog.completed) {
              isComplete = false;
              break;
            }
          } else if (lesson.type === LessonType.QUIZ && lesson.quiz) {
            const hasPassed = lesson.quiz.quizAttempts.some(
              (att) => att.userId === studentId && att.passed
            );
            if (!hasPassed) {
              isComplete = false;
              break;
            }
          }
        }
        if (isComplete) {
          completedStudentCount++;
        }
      }
    }

    const completionRate =
      enrollmentCount > 0
        ? Math.round((completedStudentCount / enrollmentCount) * 10000) / 100
        : 0;

    // Drop-Off Analysis per video lesson
    const dropOffAnalysis = allLessons
      .filter((l) => l.type === LessonType.VIDEO)
      .map((lesson) => {
        const progresses = lesson.lessonProgress;
        let avgWatchPct = 0;
        if (progresses.length > 0) {
          const totalWatchPct = progresses.reduce((sum, p) => {
            const pct = p.totalSeconds > 0 ? Math.min(100, (p.watchSeconds / p.totalSeconds) * 100) : 0;
            return sum + pct;
          }, 0);
          avgWatchPct = Math.round((totalWatchPct / (enrollmentCount || progresses.length)) * 100) / 100;
        }

        return {
          lessonId: lesson.id,
          title: lesson.title,
          orderIndex: lesson.orderIndex,
          trackedStudentsCount: progresses.length,
          averageWatchPercentage: avgWatchPct,
        };
      });

    // Quiz Difficulty Index
    const quizDifficultyIndex = allLessons
      .filter((l) => l.type === LessonType.QUIZ && l.quiz)
      .map((lesson) => {
        const quiz = lesson.quiz!;
        const attempts = quiz.quizAttempts;
        const totalAttempts = attempts.length;
        const passedAttempts = attempts.filter((a) => a.passed).length;
        const passRatePercentage =
          totalAttempts > 0
            ? Math.round((passedAttempts / totalAttempts) * 10000) / 100
            : 0;

        const questionStats = quiz.questions.map((q) => {
          const totalAnswers = q.attemptAnswers.length;
          const correctOptionIds = q.options.filter((o) => o.isCorrect).map((o) => o.id);

          const correctAnswers = q.attemptAnswers.filter((ans) =>
            correctOptionIds.includes(ans.selectedOptionId)
          ).length;

          const failureRate =
            totalAnswers > 0
              ? Math.round(((totalAnswers - correctAnswers) / totalAnswers) * 10000) / 100
              : 0;

          return {
            questionId: q.id,
            prompt: q.prompt,
            failureRatePercentage: failureRate,
            totalAnswersCount: totalAnswers,
          };
        });

        const mostFailedQuestions = questionStats
          .sort((a, b) => b.failureRatePercentage - a.failureRatePercentage)
          .slice(0, 3);

        return {
          quizId: quiz.id,
          lessonTitle: lesson.title,
          totalAttempts,
          passRatePercentage,
          mostFailedQuestions,
        };
      });

    return {
      courseId: course.id,
      courseTitle: course.title,
      enrollmentCount,
      completedStudentCount,
      completionRate,
      dropOffAnalysis,
      quizDifficultyIndex,
    };
  }
}

export const analyticsService = new AnalyticsService();
