import crypto from 'node:crypto';
import {
  DEFAULT_ACCESS_TOKEN_TTL_SECONDS,
  TOKEN_REFRESH_BUFFER_MS
} from '../config/epsonConstants.js';
import { ApiError } from '../utils/ApiError.js';
import { maskSecret } from '../utils/apiResponse.js';

const EPSON_AUTH_ERROR_MESSAGES = Object.freeze({
  not_registered: 'No registered Epson device is linked to this Epson Connect account.',
  invalid_grant: 'Authorization code or refresh token is invalid or expired.',
  invalid_client: 'Epson Client ID or Client Secret authentication failed.',
  access_denied: 'User denied authorization in Epson Connect.'
});

/**
 * Parse JSON or raw text safely from an upstream HTTP response.
 * @param {Response} response
 */
async function readResponsePayload(response) {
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
 * Create Epson Connect V2 OAuth 2.0 authentication service.
 * @param {{
 *   config: {
 *     epsonClientId: string,
 *     epsonClientSecret: string,
 *     epsonApiKey: string,
 *     epsonAuthBaseUrl: string,
 *     epsonRedirectUri: string,
 *     epsonRequestTimeoutMs: number
 *   },
 *   tokenStore: ReturnType<import('../utils/tokenStore.js').createTokenStore>,
 *   fetchImpl?: typeof globalThis.fetch,
 *   nowFn?: () => number
 * }} dependencies
 */
export function createEpsonAuthService({
  config,
  tokenStore,
  fetchImpl = globalThis.fetch,
  nowFn = () => Date.now()
}) {
  let activeDeviceRefreshPromise = null;
  let activeApplicationTokenPromise = null;

  function buildBasicAuthHeader() {
    const encoded = Buffer.from(
      `${config.epsonClientId}:${config.epsonClientSecret}`,
      'utf8'
    ).toString('base64');
    return `Basic ${encoded}`;
  }

  async function postAuthForm(endpointPath, formEntries) {
    const url = `${config.epsonAuthBaseUrl}${endpointPath}`;
    const body = new URLSearchParams(formEntries);

    let response;
    try {
      response = await fetchImpl(url, {
        method: 'POST',
        headers: {
          Authorization: buildBasicAuthHeader(),
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json'
        },
        body: body.toString(),
        signal: AbortSignal.timeout(config.epsonRequestTimeoutMs)
      });
    } catch (error) {
      throw new ApiError(
        502,
        'epson_auth_unreachable',
        `Failed to reach Epson authorization server: ${error.message}`
      );
    }

    const payload = await readResponsePayload(response);
    if (!response.ok) {
      const errorCode = payload?.error || 'epson_auth_error';
      const fallbackMessage =
        EPSON_AUTH_ERROR_MESSAGES[errorCode] ||
        payload?.error_description ||
        `Epson authorization request failed with status ${response.status}.`;
      throw new ApiError(response.status, errorCode, fallbackMessage, payload);
    }

    return payload;
  }

  function buildAuthorizationUrl({ state, redirectUri } = {}) {
    const effectiveRedirectUri = redirectUri || config.epsonRedirectUri;
    const effectiveState = state || crypto.randomBytes(16).toString('hex');
    const url = new URL(`${config.epsonAuthBaseUrl}/authorize`);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('client_id', config.epsonClientId);
    url.searchParams.set('redirect_uri', effectiveRedirectUri);
    url.searchParams.set('scope', 'device');
    url.searchParams.set('state', effectiveState);

    return {
      authorizeUrl: url.toString(),
      redirectUri: effectiveRedirectUri,
      scope: 'device',
      state: effectiveState
    };
  }

  async function exchangeAuthorizationCode({ code, redirectUri } = {}) {
    if (!code) {
      throw new ApiError(400, 'missing_authorization_code', 'Authorization code is required.');
    }

    const effectiveRedirectUri = redirectUri || config.epsonRedirectUri;
    const tokenPayload = await postAuthForm('/token', {
      grant_type: 'authorization_code',
      code,
      redirect_uri: effectiveRedirectUri,
      client_id: config.epsonClientId
    });

    if (!tokenPayload?.access_token) {
      throw new ApiError(
        502,
        'invalid_token_response',
        'Epson token endpoint did not return an access_token.',
        tokenPayload
      );
    }

    tokenStore.setDeviceToken({
      accessToken: tokenPayload.access_token,
      refreshToken: tokenPayload.refresh_token ?? null,
      expiresIn: tokenPayload.expires_in ?? DEFAULT_ACCESS_TOKEN_TTL_SECONDS,
      tokenType: tokenPayload.token_type ?? 'Bearer',
      scope: tokenPayload.scope ?? 'device'
    });

    return getAuthStatus();
  }

  async function refreshDeviceToken(overrideRefreshToken) {
    const stored = tokenStore.getDeviceToken();
    const refreshToken = overrideRefreshToken || stored?.refreshToken;
    if (!refreshToken) {
      throw new ApiError(
        401,
        'refresh_token_missing',
        'No refresh token is stored. Re-authorize the printer via GET /api/auth/authorize.'
      );
    }

    if (activeDeviceRefreshPromise) {
      return activeDeviceRefreshPromise;
    }

    activeDeviceRefreshPromise = (async () => {
      try {
        const tokenPayload = await postAuthForm('/token', {
          grant_type: 'refresh_token',
          refresh_token: refreshToken
        });

        if (!tokenPayload?.access_token) {
          throw new ApiError(
            502,
            'invalid_token_response',
            'Epson refresh response did not return an access_token.',
            tokenPayload
          );
        }

        const updated = tokenStore.setDeviceToken({
          accessToken: tokenPayload.access_token,
          refreshToken: tokenPayload.refresh_token ?? refreshToken,
          expiresIn: tokenPayload.expires_in ?? DEFAULT_ACCESS_TOKEN_TTL_SECONDS,
          tokenType: tokenPayload.token_type ?? 'Bearer',
          scope: tokenPayload.scope ?? 'device'
        });

        return updated.accessToken;
      } finally {
        activeDeviceRefreshPromise = null;
      }
    })();

    return activeDeviceRefreshPromise;
  }

  async function fetchApplicationToken() {
    if (activeApplicationTokenPromise) {
      return activeApplicationTokenPromise;
    }

    activeApplicationTokenPromise = (async () => {
      try {
        const tokenPayload = await postAuthForm('/token', {
          grant_type: 'client_credentials'
        });

        if (!tokenPayload?.access_token) {
          throw new ApiError(
            502,
            'invalid_token_response',
            'Epson client_credentials response did not return an access_token.',
            tokenPayload
          );
        }

        const saved = tokenStore.setApplicationToken({
          accessToken: tokenPayload.access_token,
          expiresIn: tokenPayload.expires_in ?? DEFAULT_ACCESS_TOKEN_TTL_SECONDS,
          tokenType: tokenPayload.token_type ?? 'Bearer',
          scope: tokenPayload.scope ?? ''
        });

        return saved.accessToken;
      } finally {
        activeApplicationTokenPromise = null;
      }
    })();

    return activeApplicationTokenPromise;
  }

  async function ensureDeviceToken({ forceRefresh = false } = {}) {
    const stored = tokenStore.getDeviceToken();
    const now = nowFn();

    if (
      !forceRefresh &&
      stored?.accessToken &&
      stored.expiresAt > now + TOKEN_REFRESH_BUFFER_MS
    ) {
      return stored.accessToken;
    }

    if (stored?.refreshToken) {
      return refreshDeviceToken(stored.refreshToken);
    }

    throw new ApiError(
      401,
      'device_not_authenticated',
      'No valid Epson device token is configured. Complete OAuth authorization via GET /api/auth/authorize or supply a token via POST /api/auth/token.'
    );
  }

  async function ensureApplicationToken({ forceRefresh = false } = {}) {
    const stored = tokenStore.getApplicationToken();
    const now = nowFn();

    if (
      !forceRefresh &&
      stored?.accessToken &&
      stored.expiresAt > now + TOKEN_REFRESH_BUFFER_MS
    ) {
      return stored.accessToken;
    }

    return fetchApplicationToken();
  }

  function setManualTokens({
    deviceToken,
    refreshToken = null,
    applicationToken,
    expiresInSeconds = DEFAULT_ACCESS_TOKEN_TTL_SECONDS
  }) {
    if (deviceToken) {
      tokenStore.setDeviceToken({
        accessToken: deviceToken,
        refreshToken,
        expiresIn: expiresInSeconds
      });
    }

    if (applicationToken) {
      tokenStore.setApplicationToken({
        accessToken: applicationToken,
        expiresIn: expiresInSeconds
      });
    }

    return getAuthStatus();
  }

  async function revokeTokens({ token, tokenTypeHint, target = 'all' } = {}) {
    const revocations = [];

    if (token) {
      revocations.push({
        token,
        tokenTypeHint: tokenTypeHint || 'access_token'
      });
    } else {
      const device = tokenStore.getDeviceToken();
      const application = tokenStore.getApplicationToken();

      if ((target === 'device' || target === 'all') && device?.refreshToken) {
        revocations.push({ token: device.refreshToken, tokenTypeHint: 'refresh_token' });
      }
      if ((target === 'device' || target === 'all') && device?.accessToken) {
        revocations.push({ token: device.accessToken, tokenTypeHint: 'access_token' });
      }
      if ((target === 'application' || target === 'all') && application?.accessToken) {
        revocations.push({ token: application.accessToken, tokenTypeHint: 'access_token' });
      }
    }

    const revokedCount = revocations.length;
    for (const item of revocations) {
      await postAuthForm('/revoke', {
        token: item.token,
        token_type_hint: item.tokenTypeHint
      });
    }

    if (!token) {
      tokenStore.clearTokens(target);
    }

    return {
      revokedTokens: revokedCount,
      status: getAuthStatus()
    };
  }

  function getAuthStatus() {
    const now = nowFn();
    const device = tokenStore.getDeviceToken();
    const application = tokenStore.getApplicationToken();

    return {
      configured: Boolean(
        config.epsonClientId && config.epsonClientSecret && config.epsonApiKey
      ),
      apiBaseUrl: config.epsonApiBaseUrl,
      authBaseUrl: config.epsonAuthBaseUrl,
      redirectUri: config.epsonRedirectUri,
      clientIdMasked: maskSecret(config.epsonClientId),
      apiKeyMasked: maskSecret(config.epsonApiKey),
      deviceAuth: {
        authenticated: Boolean(device?.accessToken && device.expiresAt > now),
        hasAccessToken: Boolean(device?.accessToken),
        accessTokenMasked: maskSecret(device?.accessToken),
        expiresAt: device?.expiresAt ? new Date(device.expiresAt).toISOString() : null,
        expiresInSeconds: device?.expiresAt
          ? Math.max(0, Math.floor((device.expiresAt - now) / 1000))
          : 0,
        hasRefreshToken: Boolean(device?.refreshToken),
        refreshExpiresAt: device?.refreshExpiresAt
          ? new Date(device.refreshExpiresAt).toISOString()
          : null,
        updatedAt: device?.updatedAt ?? null
      },
      applicationAuth: {
        authenticated: Boolean(application?.accessToken && application.expiresAt > now),
        hasAccessToken: Boolean(application?.accessToken),
        accessTokenMasked: maskSecret(application?.accessToken),
        expiresAt: application?.expiresAt
          ? new Date(application.expiresAt).toISOString()
          : null,
        expiresInSeconds: application?.expiresAt
          ? Math.max(0, Math.floor((application.expiresAt - now) / 1000))
          : 0,
        updatedAt: application?.updatedAt ?? null
      }
    };
  }

  return Object.freeze({
    buildAuthorizationUrl,
    exchangeAuthorizationCode,
    refreshDeviceToken,
    fetchApplicationToken,
    ensureDeviceToken,
    ensureApplicationToken,
    setManualTokens,
    revokeTokens,
    getAuthStatus
  });
}
