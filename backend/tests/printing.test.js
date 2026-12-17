import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../src/app.js';
import { MAX_UPLOAD_FILE_BYTES } from '../src/config/epsonConstants.js';
import { createTokenStore } from '../src/utils/tokenStore.js';
import { buildMultipartBody, createTestConfig, invokeApp } from './helpers/invokeApp.js';

function createMockJsonResponse(status, body) {
  return new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' }
  });
}

test('GET /api/health and /api-docs.json return expected contracts', async () => {
  const app = createApp({
    config: createTestConfig(),
    tokenStore: createTokenStore({ persist: false })
  });

  const healthRes = await invokeApp(app, { method: 'GET', url: '/api/health' });
  assert.equal(healthRes.statusCode, 200);
  assert.equal(healthRes.json.success, true);
  assert.equal(healthRes.json.data.activePhase, 'phase-1-printing');

  const openApiRes = await invokeApp(app, { method: 'GET', url: '/api-docs.json' });
  assert.equal(openApiRes.statusCode, 200);
  assert.equal(openApiRes.json.openapi, '3.0.3');
  assert.ok(openApiRes.json.paths['/api/printing/print']);
  assert.ok(openApiRes.json.paths['/api/printing/jobs']);

  const swaggerHtmlRes = await invokeApp(app, { method: 'GET', url: '/api-docs/' });
  assert.equal(swaggerHtmlRes.statusCode, 200);
  assert.ok(swaggerHtmlRes.text.includes('Swagger UI'));
});

test('GET /api/printing/device auto-refreshes expired device token on 401 and retries', async () => {
  const config = createTestConfig();
  const tokenStore = createTokenStore({ persist: false });
  tokenStore.setDeviceToken({
    accessToken: 'stale-device-token',
    refreshToken: 'valid-refresh-token',
    expiresIn: 3600
  });

  let deviceCallAttempt = 0;
  const fetchImpl = async (url, options) => {
    if (url === 'https://api.epsonconnect.com/api/2/printing/devices/info') {
      deviceCallAttempt += 1;
      assert.equal(options.headers['x-api-key'], config.epsonApiKey);
      if (deviceCallAttempt === 1) {
        assert.equal(options.headers.Authorization, 'Bearer stale-device-token');
        return createMockJsonResponse(401, { error: 'unauthorized' });
      }
      assert.equal(options.headers.Authorization, 'Bearer fresh-device-token');
      return createMockJsonResponse(200, {
        productName: 'EPSON ET-2850',
        serialNumber: 'SN12345',
        multiByteDisplay: false,
        connected: true
      });
    }

    if (url === 'https://auth.epsonconnect.com/auth/token') {
      return createMockJsonResponse(200, {
        access_token: 'fresh-device-token',
        refresh_token: 'fresh-refresh-token',
        expires_in: 3600
      });
    }

    throw new Error(`Unexpected fetch URL: ${url}`);
  };

  const app = createApp({ config, tokenStore, fetchImpl });
  const response = await invokeApp(app, { method: 'GET', url: '/api/printing/device' });

  assert.equal(response.statusCode, 200);
  assert.equal(deviceCallAttempt, 2);
  assert.equal(response.json.data.productName, 'EPSON ET-2850');
  assert.equal(tokenStore.getDeviceToken().accessToken, 'fresh-device-token');
});

test('GET /api/printing/capabilities supports document, photo, and default modes', async () => {
  const requestedPaths = [];
  const tokenStore = createTokenStore({ persist: false });
  tokenStore.setDeviceToken({ accessToken: 'valid-device-token', expiresIn: 3600 });

  const fetchImpl = async (url) => {
    requestedPaths.push(url);
    if (url.endsWith('/printing/capability/default')) {
      return createMockJsonResponse(200, {
        printSettings: { paperSize: 'ps_a4', colorMode: 'color' }
      });
    }
    return createMockJsonResponse(200, {
      colorModes: ['color', 'mono'],
      resolutions: [300, 600],
      paperSizes: []
    });
  };

  const app = createApp({ config: createTestConfig(), tokenStore, fetchImpl });

  const docRes = await invokeApp(app, { method: 'GET', url: '/api/printing/capabilities?mode=document' });
  assert.equal(docRes.statusCode, 200);

  const photoRes = await invokeApp(app, { method: 'GET', url: '/api/printing/capabilities?mode=photo' });
  assert.equal(photoRes.statusCode, 200);

  const defaultRes = await invokeApp(app, { method: 'GET', url: '/api/printing/capabilities?mode=default' });
  assert.equal(defaultRes.statusCode, 200);
  assert.equal(defaultRes.json.data.printSettings.paperSize, 'ps_a4');

  assert.deepEqual(requestedPaths, [
    'https://api.epsonconnect.com/api/2/printing/capability/document',
    'https://api.epsonconnect.com/api/2/printing/capability/photo',
    'https://api.epsonconnect.com/api/2/printing/capability/default'
  ]);
});

test('Step-by-step print lifecycle: create, upload binary with Appendix G Content-Type, print, status, copy, cancel', async () => {
  const fetchCalls = [];
  const tokenStore = createTokenStore({ persist: false });
  tokenStore.setDeviceToken({ accessToken: 'valid-device-token', expiresIn: 3600 });

  const fetchImpl = async (url, options) => {
    fetchCalls.push({ url, method: options.method, headers: options.headers, body: options.body });

    if (url.endsWith('/printing/jobs') && options.method === 'POST') {
      return createMockJsonResponse(201, {
        jobId: 'job-001',
        uploadUri: 'https://upload.epsonconnect.com/data?Key=upload-key-abc'
      });
    }

    if (url.startsWith('https://upload.epsonconnect.com/data')) {
      return new Response(null, { status: 200 });
    }

    if (url.endsWith('/printing/jobs/job-001/print')) {
      return new Response(null, { status: 202 });
    }

    if (url.endsWith('/printing/jobs/job-001') && options.method === 'GET') {
      return createMockJsonResponse(200, {
        status: 'completed',
        jobName: 'invoice.pdf',
        totalPages: 2
      });
    }

    if (url.endsWith('/printing/jobs/copy') && options.method === 'POST') {
      return createMockJsonResponse(201, { jobId: 'job-002' });
    }

    if (url.endsWith('/printing/jobs/job-002/cancel')) {
      return new Response(null, { status: 204 });
    }

    throw new Error(`Unexpected call ${options.method} ${url}`);
  };

  const app = createApp({ config: createTestConfig(), tokenStore, fetchImpl });

  const createRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/printing/jobs',
    body: {
      jobName: 'invoice.pdf',
      printMode: 'document',
      printSettings: {
        paperSize: 'ps_a4',
        paperType: 'pt_plainpaper',
        borderless: false,
        printQuality: 'normal',
        paperSource: 'auto',
        colorMode: 'mono',
        copies: 2
      }
    }
  });
  assert.equal(createRes.statusCode, 201);
  assert.equal(createRes.json.data.jobId, 'job-001');

  const pdfBytes = Buffer.from('%PDF-1.4\nmock pdf data');
  const multipart = buildMultipartBody({
    file: { filename: 'invoice.pdf', contentType: 'application/pdf', content: pdfBytes }
  });

  const uploadRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/printing/jobs/job-001/upload',
    headers: { 'content-type': multipart.contentType },
    body: multipart.body
  });
  assert.equal(uploadRes.statusCode, 200);
  assert.equal(uploadRes.json.data.epsonFileName, '1.pdf');
  assert.equal(uploadRes.json.data.contentType, 'application/pdf');

  const uploadCall = fetchCalls.find((call) => call.url.startsWith('https://upload.epsonconnect.com/data'));
  assert.equal(uploadCall.url, 'https://upload.epsonconnect.com/data?Key=upload-key-abc&File=1.pdf');
  assert.equal(uploadCall.headers['Content-Type'], 'application/pdf');
  assert.equal(uploadCall.headers['Content-Length'], String(pdfBytes.length));
  assert.equal(uploadCall.headers.Authorization, undefined);

  const printRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/printing/jobs/job-001/action',
    body: { action: 'print' }
  });
  assert.equal(printRes.statusCode, 202);

  const statusRes = await invokeApp(app, { method: 'GET', url: '/api/printing/jobs/job-001' });
  assert.equal(statusRes.statusCode, 200);
  assert.equal(statusRes.json.data.status, 'completed');

  const copyRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/printing/jobs',
    body: { fromJobId: 'job-001', printSettings: { colorMode: 'color' } }
  });
  assert.equal(copyRes.statusCode, 201);
  assert.equal(copyRes.json.data.jobId, 'job-002');
  assert.equal(copyRes.json.data.duplicatedFrom, 'job-001');

  const cancelRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/printing/jobs/job-002/action',
    body: { action: 'cancel' }
  });
  assert.equal(cancelRes.statusCode, 200);
});

test('POST /api/printing/print orchestrates 3-step print and rejects unsupported extensions & >20MB files', async () => {
  const tokenStore = createTokenStore({ persist: false });
  tokenStore.setDeviceToken({ accessToken: 'valid-device-token', expiresIn: 3600 });

  const sequence = [];
  const fetchImpl = async (url, options) => {
    sequence.push({ url, method: options.method, contentType: options.headers['Content-Type'] });
    if (url.endsWith('/printing/jobs')) {
      return createMockJsonResponse(201, {
        jobId: 'oneshot-1',
        uploadUri: 'https://upload.epsonconnect.com/data?Key=one-shot-key'
      });
    }
    if (url.startsWith('https://upload.epsonconnect.com/data')) {
      return new Response(null, { status: 200 });
    }
    if (url.endsWith('/printing/jobs/oneshot-1/print')) {
      return new Response(null, { status: 202 });
    }
    throw new Error(`Unexpected URL ${url}`);
  };

  const app = createApp({ config: createTestConfig(), tokenStore, fetchImpl });

  const docxPayload = buildMultipartBody({
    fields: {
      jobName: 'report.docx',
      printMode: 'document',
      printSettings: JSON.stringify({
        paperSize: 'ps_a4',
        paperType: 'pt_plainpaper',
        borderless: false,
        printQuality: 'normal',
        paperSource: 'auto',
        colorMode: 'color'
      })
    },
    file: {
      filename: 'report.docx',
      contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      content: Buffer.from('PK\x03\x04mock-docx-bytes')
    }
  });

  const oneShotRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/printing/print',
    headers: { 'content-type': docxPayload.contentType },
    body: docxPayload.body
  });

  assert.equal(oneShotRes.statusCode, 202);
  assert.equal(oneShotRes.json.data.jobId, 'oneshot-1');
  assert.equal(oneShotRes.json.data.epsonFileName, '1.docx');
  assert.equal(oneShotRes.json.data.contentType, 'application/octet-stream');
  assert.equal(sequence.length, 3);
  assert.equal(sequence[1].url, 'https://upload.epsonconnect.com/data?Key=one-shot-key&File=1.docx');
  assert.equal(sequence[1].contentType, 'application/octet-stream');

  const badExt = buildMultipartBody({
    file: { filename: 'script.txt', contentType: 'text/plain', content: 'not supported' }
  });
  const badExtRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/printing/print',
    headers: { 'content-type': badExt.contentType },
    body: badExt.body
  });
  assert.equal(badExtRes.statusCode, 415);
  assert.equal(badExtRes.json.error.code, 'unsupported_media_type');

  const hugeBuffer = Buffer.alloc(MAX_UPLOAD_FILE_BYTES + 1024, 0x41);
  const hugePayload = buildMultipartBody({
    file: { filename: 'huge.pdf', contentType: 'application/pdf', content: hugeBuffer }
  });
  const hugeRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/printing/print',
    headers: { 'content-type': hugePayload.contentType },
    body: hugePayload.body
  });
  assert.equal(hugeRes.statusCode, 413);
  assert.equal(hugeRes.json.error.code, 'payload_too_large');
});

test('Notification settings use applicationToken and webhook callback stores status updates', async () => {
  const tokenStore = createTokenStore({ persist: false });

  const fetchImpl = async (url, options) => {
    if (url === 'https://auth.epsonconnect.com/auth/token') {
      return createMockJsonResponse(200, {
        access_token: 'app-token-xyz',
        expires_in: 3600
      });
    }
    if (url.endsWith('/printing/settings/notification') && options.method === 'POST') {
      assert.equal(options.headers.Authorization, 'Bearer app-token-xyz');
      return new Response(null, { status: 204 });
    }
    if (url.endsWith('/printing/settings/notification') && options.method === 'GET') {
      return createMockJsonResponse(200, {
        notification: true,
        callbackUri: 'https://example.com/api/printing/notifications/webhook'
      });
    }
    throw new Error(`Unexpected URL ${url}`);
  };

  const app = createApp({ config: createTestConfig(), tokenStore, fetchImpl });

  const putRes = await invokeApp(app, {
    method: 'PUT',
    url: '/api/printing/notifications',
    body: {
      notification: true,
      callbackUri: 'https://example.com/api/printing/notifications/webhook'
    }
  });
  assert.equal(putRes.statusCode, 200);

  const webhookRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/printing/notifications/webhook',
    body: {
      Param: {
        Type: 'ImmediatePrint',
        JobId: 'job-001',
        JobStatus: 'completed',
        UpdateDate: '2026/12/17 01:05:00'
      }
    }
  });
  assert.equal(webhookRes.statusCode, 200);
  assert.equal(webhookRes.json.data.jobStatus, 'completed');

  const getRes = await invokeApp(app, {
    method: 'GET',
    url: '/api/printing/notifications?includeEvents=true'
  });
  assert.equal(getRes.statusCode, 200);
  assert.equal(getRes.json.data.notification, true);
  assert.equal(getRes.json.data.recentWebhookEvents.length, 1);
  assert.equal(getRes.json.data.recentWebhookEvents[0].jobId, 'job-001');
});

test('Validation and Epson upstream error normalization (400, 401, 403, 404, 409)', async () => {
  const tokenStore = createTokenStore({ persist: false });

  const unauthenticatedApp = createApp({
    config: createTestConfig(),
    tokenStore,
    fetchImpl: async () => {
      throw new Error('Should not call fetch without token');
    }
  });
  const unauthRes = await invokeApp(unauthenticatedApp, {
    method: 'GET',
    url: '/api/printing/device'
  });
  assert.equal(unauthRes.statusCode, 401);
  assert.equal(unauthRes.json.error.code, 'device_not_authenticated');

  tokenStore.setDeviceToken({ accessToken: 'valid-token', expiresIn: 3600 });

  const app = createApp({
    config: createTestConfig(),
    tokenStore,
    fetchImpl: async (url) => {
      if (url.endsWith('/printing/devices/info')) {
        return createMockJsonResponse(404, { error: 'device_not_found' });
      }
      if (url.endsWith('/printing/jobs/job-locked/cancel')) {
        return createMockJsonResponse(403, { error: 'operation_not_allowed' });
      }
      if (url.startsWith('https://upload.epsonconnect.com/data')) {
        return new Response(null, { status: 409 });
      }
      return createMockJsonResponse(400, { error: 'invalid_print_settings' });
    }
  });

  const invalidBodyRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/printing/jobs',
    body: {
      jobName: 'bad-copies.pdf',
      printMode: 'document',
      printSettings: {
        paperSize: 'ps_a4',
        paperType: 'pt_plainpaper',
        borderless: false,
        printQuality: 'normal',
        paperSource: 'auto',
        colorMode: 'color',
        copies: 100
      }
    }
  });
  assert.equal(invalidBodyRes.statusCode, 400);
  assert.equal(invalidBodyRes.json.error.code, 'validation_error');

  const deviceNotFoundRes = await invokeApp(app, {
    method: 'GET',
    url: '/api/printing/device'
  });
  assert.equal(deviceNotFoundRes.statusCode, 404);
  assert.equal(deviceNotFoundRes.json.error.code, 'device_not_found');

  const cancelLockedRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/printing/jobs/job-locked/action',
    body: { action: 'cancel' }
  });
  assert.equal(cancelLockedRes.statusCode, 403);
  assert.equal(cancelLockedRes.json.error.code, 'operation_not_allowed');

  const dupUploadMultipart = buildMultipartBody({
    fields: { uploadUri: 'https://upload.epsonconnect.com/data?Key=k1' },
    file: { filename: 'photo.jpg', contentType: 'image/jpeg', content: Buffer.from([0xff, 0xd8, 0xff]) }
  });
  const dupUploadRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/printing/jobs/job-1/upload',
    headers: { 'content-type': dupUploadMultipart.contentType },
    body: dupUploadMultipart.body
  });
  assert.equal(dupUploadRes.statusCode, 409);
  assert.equal(dupUploadRes.json.error.code, 'upload_http_409');
});
