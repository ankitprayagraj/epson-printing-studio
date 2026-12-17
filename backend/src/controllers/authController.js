import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/apiResponse.js';

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderOAuthCallbackPage({ success, title, message, frontendUrl, payload }) {
  const safePayload = JSON.stringify(payload).replace(/</g, '\\u003c');
  const accentColor = success ? '#1d5fa7' : '#b91c1c';
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #eef2f6; color: #1e293b; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; }
    .card { background: #fff; border: 1px solid #cbd5e1; border-radius: 8px; padding: 28px; max-width: 440px; box-shadow: 0 8px 24px rgba(15, 23, 42, 0.08); }
    h1 { font-size: 18px; margin: 0 0 10px; color: ${accentColor}; }
    p { font-size: 14px; line-height: 1.5; margin: 0 0 18px; color: #475569; }
    .actions { display: flex; gap: 10px; }
    a, button { padding: 8px 14px; border-radius: 6px; font-size: 13px; font-weight: 600; cursor: pointer; text-decoration: none; border: 1px solid #cbd5e1; }
    .primary { background: #1d5fa7; color: #fff; border-color: #1d5fa7; }
    .secondary { background: #f8fafc; color: #1e293b; }
  </style>
</head>
<body>
  <div class="card">
    <h1>${escapeHtml(title)}</h1>
    <p>${escapeHtml(message)}</p>
    <div class="actions">
      <a class="primary" href="${escapeHtml(frontendUrl)}">Open Web RIP Studio</a>
      <button class="secondary" onclick="window.close()">Close Window</button>
    </div>
  </div>
  <script>
    if (window.opener) {
      window.opener.postMessage(${safePayload}, '*');
    }
  </script>
</body>
</html>`;
}

/**
 * Create Express route handlers for OAuth 2.0 authentication and token lifecycle.
 * @param {ReturnType<import('../services/epsonAuthService.js').createEpsonAuthService>} authService
 * @param {{ frontendUrl?: string }} [options]
 */
export function createAuthController(authService, options = {}) {
  const frontendUrl = options.frontendUrl || 'http://localhost:3001';

  function authorize(req, res) {
    const { state, redirect_uri: redirectUri, redirect } = req.validated.query;
    const result = authService.buildAuthorizationUrl({ state, redirectUri });

    if (redirect === 'true') {
      return res.redirect(302, result.authorizeUrl);
    }

    return sendSuccess(res, {
      message:
        'Open authorizeUrl in a browser to sign in to Epson Connect and authorize your printer.',
      data: result
    });
  }

  async function callback(req, res, next) {
    const {
      code,
      error,
      error_description: errorDescription,
      format
    } = req.validated.query;
    const wantsHtml =
      format === 'html' ||
      (format !== 'json' && String(req.headers.accept || '').includes('text/html'));

    try {
      if (error) {
        const message =
          error === 'not_registered'
            ? 'No printer or scanner is registered on this Epson Connect account.'
            : errorDescription || `Epson authorization failed: ${error}`;
        throw new ApiError(400, error, message);
      }

      if (!code) {
        throw new ApiError(
          400,
          'missing_authorization_code',
          'Query parameter "code" was not provided in OAuth callback.'
        );
      }

      const status = await authService.exchangeAuthorizationCode({ code });

      if (wantsHtml) {
        return res
          .status(200)
          .type('html')
          .send(
            renderOAuthCallbackPage({
              success: true,
              title: 'Epson Connect Printer Authorized',
              message:
                'Your Epson Connect device token has been stored. You may close this window and return to Web RIP Studio.',
              frontendUrl,
              payload: { type: 'epson-auth-complete', success: true }
            })
          );
      }

      return sendSuccess(res, {
        message: 'Epson device authorized and tokens stored successfully.',
        data: status
      });
    } catch (err) {
      if (wantsHtml) {
        const statusCode = err instanceof ApiError ? err.statusCode : 500;
        return res
          .status(statusCode)
          .type('html')
          .send(
            renderOAuthCallbackPage({
              success: false,
              title: 'Epson Authorization Failed',
              message: err.message || 'Authorization failed.',
              frontendUrl,
              payload: {
                type: 'epson-auth-complete',
                success: false,
                error: err.errorCode || 'auth_failed'
              }
            })
          );
      }
      return next(err);
    }
  }

  async function issueOrSetToken(req, res, next) {
    try {
      const payload = req.validated.body;

      switch (payload.mode) {
        case 'authorization_code': {
          const status = await authService.exchangeAuthorizationCode({
            code: payload.code,
            redirectUri: payload.redirectUri
          });
          return sendSuccess(res, {
            message: 'Authorization code exchanged for Epson device token.',
            data: status
          });
        }
        case 'refresh_token': {
          await authService.refreshDeviceToken(payload.refreshToken);
          return sendSuccess(res, {
            message: 'Device token refreshed and rotated successfully.',
            data: authService.getAuthStatus()
          });
        }
        case 'client_credentials': {
          await authService.fetchApplicationToken();
          return sendSuccess(res, {
            message: 'Application token acquired via client_credentials flow.',
            data: authService.getAuthStatus()
          });
        }
        case 'manual': {
          const status = authService.setManualTokens(payload);
          return sendSuccess(res, {
            message: 'Manual token(s) stored in active session.',
            data: status
          });
        }
        default:
          throw new ApiError(400, 'unsupported_token_mode', 'Unsupported token mode.');
      }
    } catch (err) {
      return next(err);
    }
  }

  function getStatus(_req, res) {
    return sendSuccess(res, {
      message: 'Authentication status retrieved.',
      data: authService.getAuthStatus()
    });
  }

  async function revoke(req, res, next) {
    try {
      const result = await authService.revokeTokens(req.validated.body);
      return sendSuccess(res, {
        message: 'Epson Connect token(s) revoked successfully.',
        data: result
      });
    } catch (err) {
      return next(err);
    }
  }

  return Object.freeze({
    authorize,
    callback,
    issueOrSetToken,
    getStatus,
    revoke
  });
}
