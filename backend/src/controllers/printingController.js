import { sendAccepted, sendCreated, sendSuccess } from '../utils/apiResponse.js';

/**
 * Create Express route handlers for Epson Connect V2 Immediate Printing.
 * @param {ReturnType<import('../services/printingService.js').createPrintingService>} printingService
 */
export function createPrintingController(printingService) {
  async function getDeviceInfo(_req, res, next) {
    try {
      const device = await printingService.getDeviceInfo();
      return sendSuccess(res, {
        message: 'Printer device information retrieved.',
        data: device
      });
    } catch (err) {
      return next(err);
    }
  }

  async function getCapabilities(req, res, next) {
    try {
      const { mode } = req.validated.query;
      const capabilities = await printingService.getCapabilities(mode);
      return sendSuccess(res, {
        message: `Printing capabilities (${mode}) retrieved.`,
        data: capabilities
      });
    } catch (err) {
      return next(err);
    }
  }

  async function getNotificationSettings(req, res, next) {
    try {
      const includeEvents = req.validated.query.includeEvents === 'true';
      const settings = await printingService.getNotificationSettings({ includeEvents });
      return sendSuccess(res, {
        message: 'Print notification settings retrieved.',
        data: settings
      });
    } catch (err) {
      return next(err);
    }
  }

  async function updateNotificationSettings(req, res, next) {
    try {
      const updated = await printingService.updateNotificationSettings(req.validated.body);
      return sendSuccess(res, {
        message: 'Print notification settings updated.',
        data: updated
      });
    } catch (err) {
      return next(err);
    }
  }

  function receiveWebhookNotification(req, res) {
    const recordedEvent = printingService.recordWebhookNotification(req.validated.body);
    return sendSuccess(res, {
      message: 'Epson print job webhook notification recorded.',
      data: recordedEvent
    });
  }

  async function printOneShot(req, res, next) {
    try {
      const result = await printingService.printFileInOneStep({
        file: req.file,
        ...req.validated.body
      });
      return sendAccepted(res, {
        message: 'File uploaded and submitted to Epson Connect for printing.',
        data: result
      });
    } catch (err) {
      return next(err);
    }
  }

  async function createOrCopyJob(req, res, next) {
    try {
      const result = await printingService.createPrintJob(req.validated.body);
      const isDuplicate = 'fromJobId' in req.validated.body;
      return sendCreated(res, {
        message: isDuplicate
          ? 'Print job duplicated successfully.'
          : 'Print job created. Upload file using uploadUri or POST /api/printing/jobs/:jobId/upload.',
        data: result
      });
    } catch (err) {
      return next(err);
    }
  }

  async function getPrintJobStatus(req, res, next) {
    try {
      const { jobId } = req.validated.params;
      const job = await printingService.getPrintJobStatus(jobId);
      return sendSuccess(res, {
        message: 'Print job status retrieved.',
        data: job
      });
    } catch (err) {
      return next(err);
    }
  }

  async function uploadJobFile(req, res, next) {
    try {
      const { jobId } = req.validated.params;
      const { uploadUri } = req.validated.body;
      const result = await printingService.uploadPrintFile({
        jobId,
        uploadUri,
        file: req.file
      });
      return sendSuccess(res, {
        message: 'Print file uploaded to Epson upload server.',
        data: result
      });
    } catch (err) {
      return next(err);
    }
  }

  async function executeJobAction(req, res, next) {
    try {
      const { jobId } = req.validated.params;
      const { action } = req.validated.body;
      const result = await printingService.executeJobAction(jobId, action);

      if (action === 'print') {
        return sendAccepted(res, {
          message: result.message,
          data: result
        });
      }

      return sendSuccess(res, {
        message: result.message,
        data: result
      });
    } catch (err) {
      return next(err);
    }
  }

  return Object.freeze({
    getDeviceInfo,
    getCapabilities,
    getNotificationSettings,
    updateNotificationSettings,
    receiveWebhookNotification,
    printOneShot,
    createOrCopyJob,
    getPrintJobStatus,
    uploadJobFile,
    executeJobAction
  });
}
