import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError, errorResponse } from '../utils/apiResponse';
import { Prisma } from '@prisma/client';

export const errorHandler = (
  err: Error,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  console.error('Error encountered:', err);

  // AppError (custom operational errors)
  if (err instanceof AppError) {
    return errorResponse(res, err.message, err.statusCode, err.details);
  }

  // Zod validation errors
  if (err instanceof ZodError) {
    const formattedErrors = err.errors.map((e) => ({
      field: e.path.join('.'),
      message: e.message,
    }));
    return errorResponse(res, 'Validation failed', 400, formattedErrors);
  }

  // Prisma unique constraint error
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const target = (err.meta?.target as string[])?.join(', ') || 'field';
      return errorResponse(res, `A record with this ${target} already exists`, 409);
    }
    if (err.code === 'P2025') {
      return errorResponse(res, 'Requested record not found', 404);
    }
  }

  // Fallback internal server error
  return errorResponse(
    res,
    process.env.NODE_ENV === 'production'
      ? 'An unexpected internal error occurred'
      : err.message,
    500
  );
};
