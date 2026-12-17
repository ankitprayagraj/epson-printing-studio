/**
 * Send standardized JSON success envelope.
 * @param {import('express').Response} res
 * @param {{ statusCode?: number, message: string, data?: unknown }} payload
 */
export function sendSuccess(res, { statusCode = 200, message, data = null }) {
  const responseBody = {
    success: true,
    message
  };

  if (data !== undefined && data !== null) {
    responseBody.data = data;
  }

  return res.status(statusCode).json(responseBody);
}

/**
 * Send HTTP 201 Created envelope.
 */
export function sendCreated(res, { message, data }) {
  return sendSuccess(res, { statusCode: 201, message, data });
}

/**
 * Send HTTP 202 Accepted envelope.
 */
export function sendAccepted(res, { message, data }) {
  return sendSuccess(res, { statusCode: 202, message, data });
}

/**
 * Mask a credential or token string for safe status inspection.
 * @param {string | null | undefined} value
 */
export function maskSecret(value) {
  if (!value || typeof value !== 'string') {
    return null;
  }
  if (value.length <= 10) {
    return '****';
  }
  return `${value.slice(0, 4)}...${value.slice(-4)}`;
}
