import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_TOKEN_TTL_SECONDS
} from '../config/epsonConstants.js';

const MAX_CACHED_JOB_URIS = 200;
const JOB_EXPIRATION_MS = 3 * 24 * 60 * 60 * 1000;

/**
 * Create an isolated token and job upload-URI store with optional JSON file persistence.
 * @param {{ filePath?: string, persist?: boolean, nowFn?: () => number }} [options]
 */
export function createTokenStore({
  filePath = '.tokens.json',
  persist = true,
  nowFn = () => Date.now()
} = {}) {
  let loadedFromDisk = false;
  let state = {
    deviceToken: null,
    applicationToken: null
  };
  const jobUploadUris = new Map();

  function loadIfNeeded() {
    if (loadedFromDisk || !persist || !filePath) {
      loadedFromDisk = true;
      return;
    }
    loadedFromDisk = true;

    try {
      const resolvedPath = path.resolve(filePath);
      if (!fs.existsSync(resolvedPath)) {
        return;
      }
      const raw = fs.readFileSync(resolvedPath, 'utf8');
      const parsed = JSON.parse(raw);
      state = {
        deviceToken: parsed?.deviceToken ?? null,
        applicationToken: parsed?.applicationToken ?? null
      };
    } catch {
      state = { deviceToken: null, applicationToken: null };
    }
  }

  function saveToDisk() {
    if (!persist || !filePath) {
      return;
    }

    const resolvedPath = path.resolve(filePath);
    fs.writeFileSync(resolvedPath, JSON.stringify(state, null, 2), {
      encoding: 'utf8',
      mode: 0o600
    });
  }

  function setDeviceToken({
    accessToken,
    refreshToken = null,
    expiresIn = DEFAULT_ACCESS_TOKEN_TTL_SECONDS,
    tokenType = 'Bearer',
    scope = 'device'
  }) {
    loadIfNeeded();
    const now = nowFn();
    const previousRefreshToken = state.deviceToken?.refreshToken ?? null;
    const effectiveRefreshToken = refreshToken || previousRefreshToken;

    state.deviceToken = {
      accessToken,
      refreshToken: effectiveRefreshToken,
      tokenType,
      scope,
      expiresAt: now + Number(expiresIn || DEFAULT_ACCESS_TOKEN_TTL_SECONDS) * 1000,
      refreshExpiresAt: refreshToken
        ? now + REFRESH_TOKEN_TTL_SECONDS * 1000
        : state.deviceToken?.refreshExpiresAt ?? null,
      updatedAt: new Date(now).toISOString()
    };

    saveToDisk();
    return getDeviceToken();
  }

  function getDeviceToken() {
    loadIfNeeded();
    return state.deviceToken ? { ...state.deviceToken } : null;
  }

  function setApplicationToken({
    accessToken,
    expiresIn = DEFAULT_ACCESS_TOKEN_TTL_SECONDS,
    tokenType = 'Bearer',
    scope = ''
  }) {
    loadIfNeeded();
    const now = nowFn();
    state.applicationToken = {
      accessToken,
      tokenType,
      scope,
      expiresAt: now + Number(expiresIn || DEFAULT_ACCESS_TOKEN_TTL_SECONDS) * 1000,
      updatedAt: new Date(now).toISOString()
    };

    saveToDisk();
    return getApplicationToken();
  }

  function getApplicationToken() {
    loadIfNeeded();
    return state.applicationToken ? { ...state.applicationToken } : null;
  }

  function clearTokens(target = 'all') {
    loadIfNeeded();
    if (target === 'device' || target === 'all') {
      state.deviceToken = null;
    }
    if (target === 'application' || target === 'all') {
      state.applicationToken = null;
    }
    saveToDisk();
  }

  function saveJobUploadUri(jobId, uploadUri) {
    if (!jobId || !uploadUri) {
      return;
    }

    if (jobUploadUris.size >= MAX_CACHED_JOB_URIS) {
      const oldestKey = jobUploadUris.keys().next().value;
      if (oldestKey) {
        jobUploadUris.delete(oldestKey);
      }
    }

    jobUploadUris.set(jobId, {
      uploadUri,
      expiresAt: nowFn() + JOB_EXPIRATION_MS
    });
  }

  function getJobUploadUri(jobId) {
    const entry = jobUploadUris.get(jobId);
    if (!entry) {
      return null;
    }
    if (entry.expiresAt <= nowFn()) {
      jobUploadUris.delete(jobId);
      return null;
    }
    return entry.uploadUri;
  }

  function deleteJobUploadUri(jobId) {
    jobUploadUris.delete(jobId);
  }

  return Object.freeze({
    setDeviceToken,
    getDeviceToken,
    setApplicationToken,
    getApplicationToken,
    clearTokens,
    saveJobUploadUri,
    getJobUploadUri,
    deleteJobUploadUri
  });
}
