import { Role, QuestionType } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/apiResponse';
import { checkCourseAccess } from '../../utils/enrollmentCheck';
import { checkPrerequisiteAccess } from '../../utils/prerequisiteCheck';
import {
  CreateQuizInput,
  CreateQuestionsInput,
  SubmitQuizInput,
} from './quizzes.schema';

function shuffleArray<T>(array: T[]): T[] {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export class QuizzesService {
  async createQuiz(userId: string, role: Role, input: CreateQuizInput) {
    const lesson = await prisma.lesson.findUnique({
      where: { id: input.lessonId },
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
      throw new AppError('Forbidden: You can only add quizzes to your own course lessons', 403);
    }

    const existingQuiz = await prisma.quiz.findUnique({
      where: { lessonId: input.lessonId },
    });

    if (existingQuiz) {
      throw new AppError('A quiz already exists for this lesson', 409);
    }

    const quiz = await prisma.quiz.create({
      data: {
        lessonId: input.lessonId,
        title: input.title,
        passingScore: input.passingScore,
        timeLimitMinutes: input.timeLimitMinutes,
        maxAttempts: input.maxAttempts ?? 3,
        shuffleQuestions: input.shuffleQuestions ?? false,
      },
    });

    return quiz;
  }

  async addQuestions(
    quizId: string,
    userId: string,
    role: Role,
    input: CreateQuestionsInput
  ) {
    const quiz = await prisma.quiz.findUnique({
      where: { id: quizId },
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

    if (!quiz) {
      throw new AppError('Quiz not found', 404);
    }

    if (role !== Role.SUPER_ADMIN && quiz.lesson.module.course.instructorId !== userId) {
      throw new AppError('Forbidden: You can only modify your own course quizzes', 403);
    }

    const createdQuestions = await prisma.$transaction(
      input.questions.map((q) =>
        prisma.question.create({
          data: {
            quizId,
            prompt: q.prompt,
            points: q.points,
            type: q.type ?? QuestionType.MCQ_SINGLE,
            options: {
              create: q.options.map((opt) => ({
                text: opt.text,
                isCorrect: opt.isCorrect,
              })),
            },
          },
          include: {
            options: true,
          },
        })
      )
    );

    return createdQuestions;
  }

  async getQuizDetails(quizId: string, userId: string, role: Role) {
    const quiz = await prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        lesson: {
          include: {
            module: true,
          },
        },
        questions: {
          include: {
            options: true,
          },
        },
      },
    });

    if (!quiz) {
      throw new AppError('Quiz not found', 404);
    }

    await checkCourseAccess(userId, role, quiz.lesson.module.courseId);
    await checkPrerequisiteAccess(userId, role, quiz.lessonId);

    const attemptsCount = await prisma.quizAttempt.count({
      where: { quizId, userId },
    });

    if (role === Role.STUDENT) {
      let questionsToReturn = quiz.questions.map((q) => ({
        ...q,
        options: quiz.shuffleQuestions ? shuffleArray(q.options) : q.options,
      }));

      if (quiz.shuffleQuestions) {
        questionsToReturn = shuffleArray(questionsToReturn);
      }

      const sanitizedQuestions = questionsToReturn.map((q) => ({
        ...q,
        options: q.options.map(({ isCorrect, ...rest }) => rest),
      }));

      return {
        ...quiz,
        attemptsRemaining: Math.max(0, quiz.maxAttempts - attemptsCount),
        questions: sanitizedQuestions,
      };
    }

    return {
      ...quiz,
      attemptsRemaining: Math.max(0, quiz.maxAttempts - attemptsCount),
    };
  }

  async submitQuiz(
    quizId: string,
    userId: string,
    role: Role,
    input: SubmitQuizInput
  ) {
    const quiz = await prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        lesson: {
          include: {
            module: true,
          },
        },
        questions: {
          include: {
            options: true,
          },
        },
      },
    });

    if (!quiz) {
      throw new AppError('Quiz not found', 404);
    }

    await checkCourseAccess(userId, role, quiz.lesson.module.courseId);
    await checkPrerequisiteAccess(userId, role, quiz.lessonId);

    // Enforce maxAttempts check
    const previousAttempts = await prisma.quizAttempt.count({
      where: { quizId, userId },
    });

    if (previousAttempts >= quiz.maxAttempts) {
      throw new AppError(`Maximum quiz attempt limit (${quiz.maxAttempts}) reached`, 400);
    }

    let earnedScore = 0;
    let maxPossibleScore = 0;

    // Create lookup map from questionId to array of selected option IDs
    const answerMap = new Map<string, string[]>();
    input.answers.forEach((ans) => {
      let selectedIds: string[] = [];
      if (ans.selectedOptionIds && ans.selectedOptionIds.length > 0) {
        selectedIds = ans.selectedOptionIds;
      } else if (ans.selectedOptionId) {
        selectedIds = [ans.selectedOptionId];
      }
      answerMap.set(ans.questionId, selectedIds);
    });

    const breakdown: Array<{
      questionId: string;
      prompt: string;
      selectedOptionIds: string[];
      correctOptionIds: string[];
      isCorrect: boolean;
      pointsEarned: number;
      maxPoints: number;
    }> = [];

    const attemptAnswersToCreate: Array<{ questionId: string; selectedOptionId: string }> = [];

    quiz.questions.forEach((q) => {
      maxPossibleScore += q.points;
      const userSelectedIds = answerMap.get(q.id) || [];
      const correctOptions = q.options.filter((opt) => opt.isCorrect);
      const correctOptionIds = correctOptions.map((opt) => opt.id);

      let isAnswerCorrect = false;

      if (q.type === QuestionType.MCQ_MULTI) {
        // Multi-select: all correct options must be selected, no extra incorrect ones
        const selectedSet = new Set(userSelectedIds);
        const correctSet = new Set(correctOptionIds);
        isAnswerCorrect =
          selectedSet.size === correctSet.size &&
          [...selectedSet].every((id) => correctSet.has(id));
      } else {
        // MCQ_SINGLE or TRUE_FALSE
        isAnswerCorrect =
          userSelectedIds.length === 1 &&
          correctOptionIds.length === 1 &&
          userSelectedIds[0] === correctOptionIds[0];
      }

      let pointsEarned = 0;
      if (isAnswerCorrect) {
        pointsEarned = q.points;
        earnedScore += q.points;
      }

      userSelectedIds.forEach((selectedOptionId) => {
        attemptAnswersToCreate.push({
          questionId: q.id,
          selectedOptionId,
        });
      });

      breakdown.push({
        questionId: q.id,
        prompt: q.prompt,
        selectedOptionIds: userSelectedIds,
        correctOptionIds,
        isCorrect: isAnswerCorrect,
        pointsEarned,
        maxPoints: q.points,
      });
    });

    const passed = earnedScore >= quiz.passingScore;
    const percentage = maxPossibleScore > 0 ? (earnedScore / maxPossibleScore) * 100 : 0;

    const tabSwitchCount = input.tabSwitchCount || 0;

    const result = await prisma.$transaction(async (tx) => {
      const attempt = await tx.quizAttempt.create({
        data: {
          quizId,
          userId,
          score: earnedScore,
          passed,
          tabSwitchCount,
        },
      });

      if (attemptAnswersToCreate.length > 0) {
        await tx.attemptAnswer.createMany({
          data: attemptAnswersToCreate.map((ans) => ({
            attemptId: attempt.id,
            questionId: ans.questionId,
            selectedOptionId: ans.selectedOptionId,
          })),
        });
      }

      return attempt;
    });

    // Notify user of graded attempt
    await prisma.notification.create({
      data: {
        userId,
        title: 'Quiz Graded',
        message: `You scored ${earnedScore}/${maxPossibleScore} (${Math.round(percentage)}%) on "${quiz.title}". Status: ${passed ? 'PASSED' : 'FAILED'}.`,
      },
    });

    return {
      attemptId: result.id,
      quizId: result.quizId,
      userId: result.userId,
      score: earnedScore,
      maxScore: maxPossibleScore,
      percentage: Math.round(percentage * 100) / 100,
      passingScore: quiz.passingScore,
      passed,
      tabSwitchCount: result.tabSwitchCount,
      completedAt: result.completedAt,
      breakdown,
    };
  }

  async getAttempts(quizId: string, userId: string, role: Role) {
    const quiz = await prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        lesson: {
          include: {
            module: true,
          },
        },
      },
    });

    if (!quiz) {
      throw new AppError('Quiz not found', 404);
    }

    await checkCourseAccess(userId, role, quiz.lesson.module.courseId);

    if (role === Role.STUDENT) {
      return prisma.quizAttempt.findMany({
        where: {
          quizId,
          userId,
        },
        include: {
          answers: {
            include: {
              question: true,
              selectedOption: true,
            },
          },
        },
        orderBy: { completedAt: 'desc' },
      });
    }

    return prisma.quizAttempt.findMany({
      where: { quizId },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
        answers: {
          include: {
            question: true,
            selectedOption: true,
          },
        },
      },
      orderBy: { completedAt: 'desc' },
    });
  }
}

export const quizzesService = new QuizzesService();
