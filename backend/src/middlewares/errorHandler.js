import multer from 'multer';
import { ApiError } from '../utils/ApiError.js';

/**
 * 404 fallback middleware for unmatched routes.
 */
export function notFoundHandler(req, _res, next) {
  next(
    new ApiError(
      404,
      'route_not_found',
      `Endpoint ${req.method} ${req.originalUrl} does not exist.`
    )
  );
}

/**
 * Global error handler converting operational, Multer, JSON, and unexpected errors
 * into a consistent JSON response envelope.
 */
export function errorHandler(error, _req, res, _next) {
  if (error instanceof ApiError) {
    const payload = {
      success: false,
      message: error.message,
      error: {
        code: error.errorCode
      }
    };
    if (error.details !== undefined) {
      payload.error.details = error.details;
    }
    return res.status(error.statusCode).json(payload);
  }

  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({
        success: false,
        message: 'Uploaded file exceeds Epson Connect maximum file size of 20 MB.',
        error: { code: 'payload_too_large' }
      });
    }
    return res.status(400).json({
      success: false,
      message: error.message,
      error: { code: 'upload_error' }
    });
  }

  if (error instanceof SyntaxError && error.status === 400) {
    return res.status(400).json({
      success: false,
      message: 'Malformed JSON request body.',
      error: { code: 'invalid_json' }
    });
  }

  return res.status(500).json({
    success: false,
    message: 'An unexpected internal server error occurred.',
    error: { code: 'internal_server_error' }
  });
}
