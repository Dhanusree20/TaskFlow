export const notFound = (req, res, next) => {
  const error = new Error(`Not Found - ${req.originalUrl}`);
  res.status(404);
  next(error);
};

export const errorHandler = (err, req, res, next) => {
  let statusCode = res.statusCode && res.statusCode !== 200 ? res.statusCode : 500;
  let message = err.message || 'Internal Server Error';

  if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyPattern || {})[0] || 'record';
    message = `Duplicate value for ${field}.`;
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    message = Object.values(err.errors || {})
      .map((item) => item.message)
      .join(' ') || 'Validation failed.';
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = 'Invalid identifier format.';
  } else if (err.code === '23505') {
    // PostgreSQL unique_violation
    statusCode = 409;
    message = 'A record with this unique value already exists.';
  } else if (err.code === '23503') {
    // PostgreSQL foreign_key_violation
    statusCode = 400;
    message = 'Referenced record does not exist or violates workspace constraints.';
  } else if (err.code === '23514' || err.code === '22P02') {
    // PostgreSQL check_violation / invalid_text_representation (e.g. malformed UUID/enum)
    statusCode = 400;
    message = err.code === '22P02' ? 'Invalid identifier or value format.' : 'Input failed validation constraints.';
  } else if (err.code === '42501') {
    // PostgreSQL insufficient_privilege (including RLS denial)
    statusCode = 403;
    message = 'You do not have permission to perform this action.';
  } else if (err.code === 'P0001') {
    // PostgreSQL custom RAISE EXCEPTION from TaskFlow triggers
    const isPermissionError = /only (workspace admin|the current workspace owner)/i.test(message);
    statusCode = isPermissionError ? 403 : 400;
  }

  // Never leak stack traces or internal errors in production
  res.status(statusCode).json({
    status: 'error',
    message,
    stack: process.env.NODE_ENV === 'production' ? undefined : err.stack,
  });
};
