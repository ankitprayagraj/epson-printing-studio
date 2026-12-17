/**
 * Standardized operational API error with HTTP status code and machine-readable code.
 */
export class ApiError extends Error {
  /**
   * @param {number} statusCode
   * @param {string} errorCode
   * @param {string} message
   * @param {unknown} [details]
   */
  constructor(statusCode, errorCode, message, details = undefined) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace?.(this, ApiError);
  }
}
