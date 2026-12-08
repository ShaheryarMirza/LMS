import { z } from 'zod';

export const uploadVideoSchema = z.object({
  params: z.object({
    lessonId: z.string().uuid('Invalid lesson ID format'),
  }),
});

export const getPlaybackTokenSchema = z.object({
  params: z.object({
    videoAssetId: z.string().uuid('Invalid video asset ID format'),
  }),
});

export const getDecryptionKeySchema = z.object({
  params: z.object({
    keyId: z.string().uuid('Invalid key ID format'),
  }),
  query: z.object({
    token: z.string().optional(),
  }),
});

export const getWatermarkSchema = z.object({
  params: z.object({
    videoAssetId: z.string().uuid('Invalid video asset ID format'),
  }),
});

export const updateProgressSchema = z.object({
  body: z.object({
    lessonId: z.string().uuid('Invalid lesson ID format'),
    currentTime: z.number().min(0, 'currentTime must be non-negative'),
    duration: z.number().positive('duration must be positive'),
  }),
});

export type UpdateProgressInput = z.infer<typeof updateProgressSchema>['body'];
