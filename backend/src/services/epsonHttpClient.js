import { ApiError } from '../utils/ApiError.js';

const EPSON_ERROR_MESSAGES = Object.freeze({
  invalid_resource: 'Epson API rejected the request resource or payload.',
  not_supported: 'This Epson device does not support the requested function.',
  unauthorized: 'Epson device or application token is invalid or expired.',
  internal_server_error: 'Epson Connect reported an internal server error.',
  device_not_found: 'The target Epson device could not be found.',
  job_not_found: 'The specified Epson print job ID could not be found.',
  invalid_print_settings: 'The Epson device does not support the specified print settings.',
  invalid_print_data: 'The uploaded print file is missing or invalid.',
  job_limit_exceeded: 'The number of print jobs waiting to be printed exceeds Epson limits.',
  operation_not_allowed: 'The print job can no longer be canceled because printing has started.'
});

const UPLOAD_STATUS_MESSAGES = Object.freeze({
  400: 'Invalid upload query key, filename, or request format.',
  404: 'Print job upload target was not found or expired.',
  405: 'Upload HTTP method is not allowed.',
  409: 'A file with the same name has already been uploaded to this print job.',
  413: 'Uploaded file exceeds Epson Connect size (20 MB) or file count limits.',
  415: 'Unsupported media type for Epson Connect upload.',
  500: 'Epson upload service encountered an internal server error.'
});

/**
 * Parse JSON or text body safely from a fetch Response.
 * @param {Response} response
 */
async function parseBodySafe(response) {
  if (response.status === 204) {
    return null;
  }
  const rawText = await response.text();
  if (!rawText) {
    return null;
  }
  try {
    return JSON.parse(rawText);
  } catch {
    return { raw: rawText };
  }
}

/**
 * Create authenticated HTTP client for Epson Connect V2 API & upload host.
 * @param {{
 *   config: {
 *     epsonApiBaseUrl: string,
 *     epsonApiKey: string,
 *     epsonRequestTimeoutMs: number
 *   },
 *   authService: ReturnType<import('./epsonAuthService.js').createEpsonAuthService>,
 *   fetchImpl?: typeof globalThis.fetch
 * }} dependencies
 */
export function createEpsonHttpClient({
  config,
  authService,
  fetchImpl = globalThis.fetch
}) {
  async function resolveToken(tokenType, forceRefresh = false) {
    if (tokenType === 'application') {
      return authService.ensureApplicationToken({ forceRefresh });
    }
    return authService.ensureDeviceToken({ forceRefresh });
  }

  async function request({
    path,
    method = 'GET',
    body,
    tokenType = 'device',
    retryOnUnauthorized = true
  }) {
    const token = await resolveToken(tokenType, false);
    const response = await executeApiCall({ path, method, body, token });

    if (response.status === 401 && retryOnUnauthorized) {
      try {
        const refreshedToken = await resolveToken(tokenType, true);
        const retryResponse = await executeApiCall({
          path,
          method,
          body,
          token: refreshedToken
        });
        return handleApiResponse(retryResponse);
      } catch (refreshError) {
        if (refreshError instanceof ApiError) {
          throw refreshError;
        }
      }
    }

    return handleApiResponse(response);
  }

  async function executeApiCall({ path, method, body, token }) {
    const url = `${config.epsonApiBaseUrl}${path}`;
    const headers = {
      Authorization: `Bearer ${token}`,
      'x-api-key': config.epsonApiKey,
      Accept: 'application/json'
    };

    const requestOptions = {
      method,
      headers,
      signal: AbortSignal.timeout(config.epsonRequestTimeoutMs)
    };

    if (body !== undefined) {
      headers['Content-Type'] = 'application/json; charset=utf-8';
      requestOptions.body = JSON.stringify(body);
    }

    try {
      return await fetchImpl(url, requestOptions);
    } catch (error) {
      throw new ApiError(
        502,
        'epson_api_unreachable',
        `Failed to reach Epson Connect API: ${error.message}`
      );
    }
  }

  async function handleApiResponse(response) {
    const payload = await parseBodySafe(response);
    if (response.ok) {
      return { statusCode: response.status, data: payload };
    }

    const epsonErrorCode = payload?.error || `epson_http_${response.status}`;
    const message =
      EPSON_ERROR_MESSAGES[epsonErrorCode] ||
      `Epson Connect API request failed with HTTP ${response.status}.`;

    throw new ApiError(response.status, epsonErrorCode, message, payload);
  }

  /**
   * Upload binary print data to the dynamic uploadUri returned by Epson Connect.
   * Appends `File=1.<ext>` per Epson Connect V2 `/data` specification.
   * @param {{
   *   uploadUri: string,
   *   epsonFileName: string,
   *   buffer: Buffer,
   *   contentType: string
   * }} params
   */
  async function uploadBinaryToUri({ uploadUri, epsonFileName, buffer, contentType }) {
    let targetUrl;
    try {
      targetUrl = new URL(uploadUri);
    } catch {
      throw new ApiError(400, 'invalid_upload_uri', 'Provided uploadUri is not a valid URL.');
    }

    targetUrl.searchParams.set('File', epsonFileName);

    let response;
    try {
      response = await fetchImpl(targetUrl.toString(), {
        method: 'POST',
        headers: {
          'Content-Type': contentType,
          'Content-Length': String(buffer.length)
        },
        body: buffer,
        signal: AbortSignal.timeout(config.epsonRequestTimeoutMs)
      });
    } catch (error) {
      throw new ApiError(
        502,
        'epson_upload_unreachable',
        `Failed to upload file to Epson upload server: ${error.message}`
      );
    }

    if (!response.ok) {
      const details = await parseBodySafe(response);
      const message =
        UPLOAD_STATUS_MESSAGES[response.status] ||
        `Epson upload server rejected the file with status ${response.status}.`;
      throw new ApiError(
        response.status,
        `upload_http_${response.status}`,
        message,
        details
      );
    }

    return {
      statusCode: response.status,
      uploadedTo: targetUrl.toString()
    };
  }

  return Object.freeze({
    request,
    uploadBinaryToUri
  });
}
