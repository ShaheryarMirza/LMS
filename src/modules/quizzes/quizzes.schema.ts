import { z } from 'zod';
import { QuestionType } from '@prisma/client';

export const createQuizSchema = z.object({
  body: z.object({
    lessonId: z.string().uuid('Invalid lesson ID format'),
    title: z.string().min(3, 'Quiz title must be at least 3 characters long'),
    passingScore: z.number().int().min(1, 'Passing score must be at least 1 point'),
    timeLimitMinutes: z.number().int().positive().optional().nullable(),
    maxAttempts: z.number().int().positive().optional().default(3),
    shuffleQuestions: z.boolean().optional().default(false),
  }),
});

export const optionSchema = z.object({
  text: z.string().min(1, 'Option text cannot be empty'),
  isCorrect: z.boolean(),
});

export const questionSchema = z.object({
  prompt: z.string().min(3, 'Question prompt must be at least 3 characters long'),
  points: z.number().int().positive().default(1),
  type: z.nativeEnum(QuestionType).optional().default(QuestionType.MCQ_SINGLE),
  options: z
    .array(optionSchema)
    .min(2, 'Each question must have at least 2 options')
    .refine(
      (options) => options.some((opt) => opt.isCorrect === true),
      'At least one option must be marked as correct (isCorrect: true)'
    ),
});

export const createQuestionsSchema = z.object({
  params: z.object({
    quizId: z.string().uuid('Invalid quiz ID format'),
  }),
  body: z.object({
    questions: z.array(questionSchema).min(1, 'Must provide at least one question'),
  }),
});

export const submitQuizSchema = z.object({
  params: z.object({
    quizId: z.string().uuid('Invalid quiz ID format'),
  }),
  body: z.object({
    tabSwitchCount: z.number().int().min(0).optional().default(0),
    answers: z
      .array(
        z.object({
          questionId: z.string().uuid('Invalid question ID format'),
          selectedOptionId: z.string().uuid('Invalid selected option ID format').optional(),
          selectedOptionIds: z.array(z.string().uuid()).optional(),
        })
      )
      .min(1, 'Must submit at least one answer'),
  }),
});

export type CreateQuizInput = z.infer<typeof createQuizSchema>['body'];
export type CreateQuestionsInput = z.infer<typeof createQuestionsSchema>['body'];
export type SubmitQuizInput = z.infer<typeof submitQuizSchema>['body'];
