import path from 'node:path';
import {
  ALLOWED_PRINTABLE_EXTENSIONS,
  MAX_UPLOAD_FILE_BYTES,
  MAX_WEBHOOK_EVENTS_STORED,
  PRINTABLE_FILE_CONTENT_TYPES
} from '../config/epsonConstants.js';
import { ApiError } from '../utils/ApiError.js';

const JOB_ACTIONS = Object.freeze({
  print: {
    suffix: '/print',
    label: 'Print job submitted to Epson Connect.'
  },
  cancel: {
    suffix: '/cancel',
    label: 'Print job canceled.'
  }
});

/**
 * Resolve Appendix G file naming (`1.<ext>`) and Content-Type header from an uploaded filename.
 * @param {string} originalName
 */
export function resolvePrintableFileSpec(originalName) {
  const extension = path.extname(originalName || '').replace(/^\./, '').toLowerCase();
  const contentType = PRINTABLE_FILE_CONTENT_TYPES[extension];

  if (!contentType) {
    throw new ApiError(
      415,
      'unsupported_media_type',
      `File extension ".${extension || 'unknown'}" is not supported. Allowed: ${ALLOWED_PRINTABLE_EXTENSIONS.join(', ')}.`
    );
  }

  return {
    extension,
    epsonFileName: `1.${extension}`,
    contentType
  };
}

/**
 * Create Epson Connect V2 Immediate Printing service.
 * @param {{
 *   httpClient: ReturnType<import('./epsonHttpClient.js').createEpsonHttpClient>,
 *   tokenStore: ReturnType<import('../utils/tokenStore.js').createTokenStore>
 * }} dependencies
 */
export function createPrintingService({ httpClient, tokenStore }) {
  const recentWebhookEvents = [];

  async function getDeviceInfo() {
    const { data } = await httpClient.request({
      path: '/printing/devices/info',
      method: 'GET',
      tokenType: 'device'
    });
    return data;
  }

  async function getCapabilities(mode = 'document') {
    const targetPath =
      mode === 'default'
        ? '/printing/capability/default'
        : `/printing/capability/${encodeURIComponent(mode)}`;

    const { data } = await httpClient.request({
      path: targetPath,
      method: 'GET',
      tokenType: 'device'
    });
    return data;
  }

  async function getNotificationSettings({ includeEvents = false } = {}) {
    const { data } = await httpClient.request({
      path: '/printing/settings/notification',
      method: 'GET',
      tokenType: 'application'
    });

    if (!includeEvents) {
      return data;
    }

    return {
      ...data,
      recentWebhookEvents: [...recentWebhookEvents]
    };
  }

  async function updateNotificationSettings({ notification, callbackUri }) {
    const body = { notification };
    if (callbackUri) {
      body.callbackUri = callbackUri;
    }

    await httpClient.request({
      path: '/printing/settings/notification',
      method: 'POST',
      tokenType: 'application',
      body
    });

    return {
      notification,
      callbackUri: callbackUri ?? null
    };
  }

  function recordWebhookNotification(payload) {
    const event = {
      type: payload.Param.Type,
      jobId: payload.Param.JobId,
      jobStatus: payload.Param.JobStatus,
      updateDate: payload.Param.UpdateDate,
      receivedAt: new Date().toISOString()
    };

    recentWebhookEvents.unshift(event);
    if (recentWebhookEvents.length > MAX_WEBHOOK_EVENTS_STORED) {
      recentWebhookEvents.length = MAX_WEBHOOK_EVENTS_STORED;
    }

    return event;
  }

  async function createPrintJob(payload) {
    if ('fromJobId' in payload) {
      const { data } = await httpClient.request({
        path: '/printing/jobs/copy',
        method: 'POST',
        tokenType: 'device',
        body: payload
      });

      return {
        jobId: data.jobId,
        duplicatedFrom: payload.fromJobId
      };
    }

    const { data } = await httpClient.request({
      path: '/printing/jobs',
      method: 'POST',
      tokenType: 'device',
      body: payload
    });

    tokenStore.saveJobUploadUri(data.jobId, data.uploadUri);
    return data;
  }

  async function uploadPrintFile({ jobId, uploadUri, file }) {
    if (!file || !Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
      throw new ApiError(400, 'missing_file', 'A non-empty printable file is required.');
    }

    if (file.buffer.length > MAX_UPLOAD_FILE_BYTES) {
      throw new ApiError(
        413,
        'payload_too_large',
        'File exceeds Epson Connect 20 MB upload size limit.'
      );
    }

    const targetUploadUri = uploadUri || tokenStore.getJobUploadUri(jobId);
    if (!targetUploadUri) {
      throw new ApiError(
        400,
        'upload_uri_missing',
        `No uploadUri is cached for jobId "${jobId}". Pass uploadUri in the body or create a fresh job first.`
      );
    }

    const { epsonFileName, contentType } = resolvePrintableFileSpec(file.originalname);

    await httpClient.uploadBinaryToUri({
      uploadUri: targetUploadUri,
      epsonFileName,
      buffer: file.buffer,
      contentType
    });

    return {
      jobId,
      originalName: file.originalname,
      epsonFileName,
      contentType,
      sizeBytes: file.buffer.length,
      uploaded: true
    };
  }

  async function executeJobAction(jobId, action) {
    const actionMeta = JOB_ACTIONS[action];
    if (!actionMeta) {
      throw new ApiError(400, 'invalid_job_action', `Unsupported action "${action}".`);
    }

    const { statusCode } = await httpClient.request({
      path: `/printing/jobs/${encodeURIComponent(jobId)}${actionMeta.suffix}`,
      method: 'POST',
      tokenType: 'device'
    });

    tokenStore.deleteJobUploadUri(jobId);

    return {
      jobId,
      action,
      upstreamStatusCode: statusCode,
      message: actionMeta.label
    };
  }

  async function getPrintJobStatus(jobId) {
    const { data } = await httpClient.request({
      path: `/printing/jobs/${encodeURIComponent(jobId)}`,
      method: 'GET',
      tokenType: 'device'
    });
    return data;
  }

  async function printFileInOneStep({ file, jobName, printMode = 'document', printSettings }) {
    if (!file || !Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
      throw new ApiError(400, 'missing_file', 'A non-empty printable file is required.');
    }

    resolvePrintableFileSpec(file.originalname);

    const effectiveJobName = (jobName || file.originalname || 'print-job').slice(0, 256);
    const jobPayload = {
      jobName: effectiveJobName,
      printMode,
      ...(printSettings ? { printSettings } : {})
    };

    const createdJob = await createPrintJob(jobPayload);
    const uploadResult = await uploadPrintFile({
      jobId: createdJob.jobId,
      uploadUri: createdJob.uploadUri,
      file
    });
    await executeJobAction(createdJob.jobId, 'print');

    return {
      jobId: createdJob.jobId,
      jobName: effectiveJobName,
      printMode,
      originalName: uploadResult.originalName,
      epsonFileName: uploadResult.epsonFileName,
      contentType: uploadResult.contentType,
      sizeBytes: uploadResult.sizeBytes,
      status: 'submitted'
    };
  }

  return Object.freeze({
    getDeviceInfo,
    getCapabilities,
    getNotificationSettings,
    updateNotificationSettings,
    recordWebhookNotification,
    createPrintJob,
    uploadPrintFile,
    executeJobAction,
    getPrintJobStatus,
    printFileInOneStep
  });
}
