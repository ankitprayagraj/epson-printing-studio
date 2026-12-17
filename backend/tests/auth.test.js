import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../src/app.js';
import { createTokenStore } from '../src/utils/tokenStore.js';
import { createTestConfig, invokeApp } from './helpers/invokeApp.js';

function createMockJsonResponse(status, body) {
  return new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' }
  });
}

test('GET /api/auth/authorize generates OAuth2 authorization URL with device scope', async () => {
  const config = createTestConfig();
  const tokenStore = createTokenStore({ persist: false });
  const app = createApp({ config, tokenStore });

  const response = await invokeApp(app, {
    method: 'GET',
    url: '/api/auth/authorize?state=custom-state-123'
  });

  assert.equal(response.statusCode, 200);
  assert.equal(response.json.success, true);
  const parsed = new URL(response.json.data.authorizeUrl);
  assert.equal(parsed.origin + parsed.pathname, 'https://auth.epsonconnect.com/auth/authorize');
  assert.equal(parsed.searchParams.get('response_type'), 'code');
  assert.equal(parsed.searchParams.get('client_id'), config.epsonClientId);
  assert.equal(parsed.searchParams.get('redirect_uri'), config.epsonRedirectUri);
  assert.equal(parsed.searchParams.get('scope'), 'device');
  assert.equal(parsed.searchParams.get('state'), 'custom-state-123');
});

test('GET /api/auth/authorize?redirect=true issues 302 redirect', async () => {
  const app = createApp({
    config: createTestConfig(),
    tokenStore: createTokenStore({ persist: false })
  });

  const response = await invokeApp(app, {
    method: 'GET',
    url: '/api/auth/authorize?redirect=true'
  });

  assert.equal(response.statusCode, 302);
  assert.ok(String(response.headers.location).startsWith('https://auth.epsonconnect.com/auth/authorize'));
});

test('GET /api/auth/callback exchanges authorization code and masks secrets in status', async () => {
  const recordedCalls = [];
  const config = createTestConfig();
  const tokenStore = createTokenStore({ persist: false });

  const fetchImpl = async (url, options) => {
    recordedCalls.push({ url, options });
    return createMockJsonResponse(200, {
      access_token: 'device-token-secret-value-1234',
      refresh_token: 'refresh-token-secret-value-5678',
      token_type: 'Bearer',
      expires_in: 3600,
      scope: 'device'
    });
  };

  const app = createApp({ config, tokenStore, fetchImpl });

  const callbackResponse = await invokeApp(app, {
    method: 'GET',
    url: '/api/auth/callback?code=auth-code-xyz&state=abc'
  });

  assert.equal(callbackResponse.statusCode, 200);
  assert.equal(callbackResponse.json.success, true);
  assert.equal(callbackResponse.json.data.deviceAuth.authenticated, true);
  assert.equal(callbackResponse.json.data.deviceAuth.hasRefreshToken, true);
  assert.equal(callbackResponse.json.data.deviceAuth.accessTokenMasked, 'devi...1234');
  assert.equal(JSON.stringify(callbackResponse.json).includes('device-token-secret-value-1234'), false);
  assert.equal(JSON.stringify(callbackResponse.json).includes(config.epsonClientSecret), false);

  assert.equal(recordedCalls.length, 1);
  assert.equal(recordedCalls[0].url, 'https://auth.epsonconnect.com/auth/token');
  const expectedBasic = Buffer.from(
    `${config.epsonClientId}:${config.epsonClientSecret}`
  ).toString('base64');
  assert.equal(recordedCalls[0].options.headers.Authorization, `Basic ${expectedBasic}`);

  const sentForm = new URLSearchParams(recordedCalls[0].options.body);
  assert.equal(sentForm.get('grant_type'), 'authorization_code');
  assert.equal(sentForm.get('code'), 'auth-code-xyz');
  assert.equal(sentForm.get('redirect_uri'), config.epsonRedirectUri);
  assert.equal(sentForm.get('client_id'), config.epsonClientId);
});

test('GET /api/auth/callback handles Epson not_registered error cleanly', async () => {
  const app = createApp({
    config: createTestConfig(),
    tokenStore: createTokenStore({ persist: false })
  });

  const response = await invokeApp(app, {
    method: 'GET',
    url: '/api/auth/callback?error=not_registered'
  });

  assert.equal(response.statusCode, 400);
  assert.equal(response.json.success, false);
  assert.equal(response.json.error.code, 'not_registered');
});

test('GET /api/auth/callback renders HTML postMessage page for browser Accept: text/html', async () => {
  const app = createApp({
    config: createTestConfig({ frontendUrl: 'http://localhost:3001' }),
    tokenStore: createTokenStore({ persist: false }),
    fetchImpl: async () =>
      createMockJsonResponse(200, {
        access_token: 'html-flow-token-1234',
        refresh_token: 'html-flow-refresh-5678',
        expires_in: 3600
      })
  });

  const response = await invokeApp(app, {
    method: 'GET',
    url: '/api/auth/callback?code=browser-code',
    headers: { accept: 'text/html,application/xhtml+xml' }
  });

  assert.equal(response.statusCode, 200);
  assert.ok(String(response.headers['content-type']).includes('text/html'));
  assert.ok(response.text.includes('epson-auth-complete'));
  assert.ok(response.text.includes('http://localhost:3001'));
});

test('POST /api/auth/token handles client_credentials, refresh_token, manual, and revoke', async () => {
  const calls = [];
  const tokenStore = createTokenStore({ persist: false });

  const fetchImpl = async (url, options) => {
    const params = new URLSearchParams(options.body);
    calls.push({ url, grantType: params.get('grant_type'), token: params.get('token') });

    if (url.endsWith('/token') && params.get('grant_type') === 'client_credentials') {
      return createMockJsonResponse(200, {
        access_token: 'app-token-abcdef123456',
        expires_in: 3600,
        token_type: 'Bearer'
      });
    }

    if (url.endsWith('/token') && params.get('grant_type') === 'refresh_token') {
      return createMockJsonResponse(200, {
        access_token: 'rotated-device-token-9999',
        refresh_token: 'rotated-refresh-token-8888',
        expires_in: 3600,
        token_type: 'Bearer'
      });
    }

    if (url.endsWith('/revoke')) {
      return new Response(null, { status: 200 });
    }

    return createMockJsonResponse(400, { error: 'unexpected_call' });
  };

  const app = createApp({ config: createTestConfig(), tokenStore, fetchImpl });

  const appTokenRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/auth/token',
    body: { mode: 'client_credentials' }
  });
  assert.equal(appTokenRes.statusCode, 200);
  assert.equal(appTokenRes.json.data.applicationAuth.authenticated, true);

  const manualRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/auth/token',
    body: {
      mode: 'manual',
      deviceToken: 'initial-device-token-1111',
      refreshToken: 'initial-refresh-token-2222'
    }
  });
  assert.equal(manualRes.statusCode, 200);
  assert.equal(manualRes.json.data.deviceAuth.authenticated, true);

  const refreshRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/auth/token',
    body: { mode: 'refresh_token' }
  });
  assert.equal(refreshRes.statusCode, 200);
  assert.equal(tokenStore.getDeviceToken().accessToken, 'rotated-device-token-9999');
  assert.equal(tokenStore.getDeviceToken().refreshToken, 'rotated-refresh-token-8888');

  const revokeRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/auth/revoke',
    body: { target: 'all' }
  });
  assert.equal(revokeRes.statusCode, 200);
  assert.equal(revokeRes.json.data.revokedTokens, 3);
  assert.equal(tokenStore.getDeviceToken(), null);
  assert.equal(tokenStore.getApplicationToken(), null);
});
