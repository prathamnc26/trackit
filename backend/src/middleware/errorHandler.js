import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

export function notFoundHandler(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'));
}

export function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || 500;
  let code = err.code || 'INTERNAL_ERROR';
  let message = err.message || 'An unexpected error occurred';
  let details = err.details || null;

  if (err.name === 'CastError') {
    statusCode = 400;
    code = 'INVALID_ID';
    message = `Invalid identifier for ${err.path}`;
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = 'Database validation failed';
    details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  } else if (err.code === 11000) {
    statusCode = 409;
    code = 'DUPLICATE_ENTRY';
    const fields = Object.keys(err.keyPattern || {});
    message = fields.length
      ? `A record with this ${fields.join(', ')} already exists`
      : 'Duplicate record exists';
  }

  if (statusCode >= 500 && !env.isTest) {
    console.error('[Error]', err);
  }

  const payload = {
    success: false,
    error: {
      code,
      message: statusCode >= 500 && env.isProd ? 'Internal server error' : message,
    },
  };

  if (details) {
    payload.error.details = details;
  }

  res.status(statusCode).json(payload);
}
