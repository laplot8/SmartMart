import { Request, Response, NextFunction } from 'express';
import { NODE_ENV } from '../config/constants';

interface MongoDuplicateKeyError extends Error {
  code: number;
  keyValue?: Record<string, unknown>;
}

export class AppError extends Error {
  public statusCode: number;
  public isOperational: boolean;
  public code?: string;

  constructor(message: string, statusCode: number, code?: string) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    this.code = code;

    Error.captureStackTrace(this, this.constructor);
  }
}

export const errorHandler = (
  err: Error | AppError,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  let statusCode = 500;
  let message = 'Internal Server Error';
  let code: string | undefined;

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
    code = err.code;
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = 'Invalid resource ID format';
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    message = err.message;
  } else if ((err as MongoDuplicateKeyError).code === 11000) {
    statusCode = 409;
    const keyValue = (err as MongoDuplicateKeyError).keyValue || {};
    const fields = Object.keys(keyValue).join(', ');
    message = `Duplicate value for: ${fields}`;
  } else if (err.name === 'MulterError') {
    statusCode = 400;
    const code = (err as Error & { code?: string }).code;
    message =
      code === 'LIMIT_FILE_SIZE'
        ? 'File is too large. Max size is 5MB.'
        : err.message || 'Invalid file upload.';
  }

  res.status(statusCode).json({
    success: false,
    error: {
      message,
      ...(code && { code }),
      ...(NODE_ENV === 'development' && { stack: err.stack }),
    },
  });
};

export const notFound = (req: Request, _res: Response, next: NextFunction): void => {
  const error = new AppError(`Not Found - ${req.method} ${req.originalUrl}`, 404);
  next(error);
};
