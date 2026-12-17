import http from 'node:http';
import { PassThrough } from 'node:stream';

/**
 * Build a multipart/form-data buffer for testing upload endpoints without TCP sockets.
 * @param {{
 *   fields?: Record<string, string>,
 *   file?: { fieldName?: string, filename: string, contentType?: string, content: Buffer | string }
 * }} payload
 */
export function buildMultipartBody({ fields = {}, file } = {}) {
  const boundary = '----EpsonTestBoundary7MA4YWxkTrZu0gW';
  const chunks = [];

  for (const [name, value] of Object.entries(fields)) {
    chunks.push(
      Buffer.from(
        `--${boundary}\r\n` +
          `Content-Disposition: form-data; name="${name}"\r\n\r\n` +
          `${value}\r\n`,
        'utf8'
      )
    );
  }

  if (file) {
    const fieldName = file.fieldName || 'file';
    const contentType = file.contentType || 'application/octet-stream';
    const fileBuffer = Buffer.isBuffer(file.content)
      ? file.content
      : Buffer.from(file.content, 'utf8');

    chunks.push(
      Buffer.from(
        `--${boundary}\r\n` +
          `Content-Disposition: form-data; name="${fieldName}"; filename="${file.filename}"\r\n` +
          `Content-Type: ${contentType}\r\n\r\n`,
        'utf8'
      )
    );
    chunks.push(fileBuffer);
    chunks.push(Buffer.from('\r\n', 'utf8'));
  }

  chunks.push(Buffer.from(`--${boundary}--\r\n`, 'utf8'));

  return {
    contentType: `multipart/form-data; boundary=${boundary}`,
    body: Buffer.concat(chunks)
  };
}

/**
 * Invoke an Express app entirely in memory using IncomingMessage + ServerResponse + PassThrough.
 * @param {import('express').Express} app
 * @param {{
 *   method?: string,
 *   url?: string,
 *   headers?: Record<string, string>,
 *   body?: unknown
 * }} requestOptions
 */
export function invokeApp(app, { method = 'GET', url = '/', headers = {}, body = null } = {}) {
  return new Promise((resolve, reject) => {
    const socket = new PassThrough();
    const req = new http.IncomingMessage(socket);
    req.method = method;
    req.url = url;
    req.headers = {};

    for (const [key, value] of Object.entries(headers)) {
      req.headers[key.toLowerCase()] = value;
    }

    let payloadBuffer = null;
    if (Buffer.isBuffer(body)) {
      payloadBuffer = body;
    } else if (typeof body === 'string') {
      payloadBuffer = Buffer.from(body, 'utf8');
    } else if (body !== null && body !== undefined) {
      payloadBuffer = Buffer.from(JSON.stringify(body), 'utf8');
      if (!req.headers['content-type']) {
        req.headers['content-type'] = 'application/json';
      }
    }

    if (payloadBuffer) {
      req.headers['content-length'] = String(payloadBuffer.length);
    }

    const res = new http.ServerResponse(req);
    res.useChunkedEncodingByDefault = false;

    const outStream = new PassThrough();
    const responseChunks = [];
    outStream.on('data', (chunk) => responseChunks.push(chunk));
    res.assignSocket(outStream);

    res.on('finish', () => {
      const rawBuffer = Buffer.concat(responseChunks);
      const headerDelimiterIndex = rawBuffer.indexOf('\r\n\r\n');
      const bodyBuffer =
        headerDelimiterIndex >= 0
          ? rawBuffer.subarray(headerDelimiterIndex + 4)
          : rawBuffer;
      const text = bodyBuffer.toString('utf8');

      let json = null;
      if (text) {
        try {
          json = JSON.parse(text);
        } catch {
          json = null;
        }
      }

      resolve({
        statusCode: res.statusCode,
        headers: res.getHeaders(),
        text,
        json
      });
    });

    res.on('error', reject);
    app.handle(req, res, (err) => {
      if (err) {
        reject(err);
      }
    });

    if (payloadBuffer) {
      req.push(payloadBuffer);
    }
    req.complete = true;
    req.push(null);
  });
}

export function createTestConfig(overrides = {}) {
  return Object.freeze({
    port: 3000,
    nodeEnv: 'test',
    epsonClientId: 'test-client-id-1234',
    epsonClientSecret: 'test-client-secret-5678',
    epsonApiKey: 'test-api-key-9012',
    epsonApiBaseUrl: 'https://api.epsonconnect.com/api/2',
    epsonAuthBaseUrl: 'https://auth.epsonconnect.com/auth',
    epsonRedirectUri: 'https://epson-printing-studio.onrender.com/api/auth/callback',
    epsonTokenStorePath: '.test-tokens-unused.json',
    epsonRequestTimeoutMs: 5000,
    ...overrides
  });
}
