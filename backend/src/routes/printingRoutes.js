import { Router } from 'express';
import { uploadSinglePrintFile } from '../middlewares/uploadMiddleware.js';
import { validateRequest } from '../middlewares/validateRequest.js';
import {
  capabilitiesQuerySchema,
  createOrCopyJobSchema,
  jobActionBodySchema,
  jobIdParamsSchema,
  notificationsQuerySchema,
  oneShotPrintBodySchema,
  updateNotificationSchema,
  uploadJobFileBodySchema,
  webhookNotificationSchema
} from '../validators/printingValidator.js';

/**
 * Create router for `/api/printing`.
 * @param {ReturnType<import('../controllers/printingController.js').createPrintingController>} printingController
 */
export function createPrintingRoutes(printingController) {
  const router = Router();

  router.get('/device', printingController.getDeviceInfo);

  router.get(
    '/capabilities',
    validateRequest({ query: capabilitiesQuerySchema }),
    printingController.getCapabilities
  );

  router.get(
    '/notifications',
    validateRequest({ query: notificationsQuerySchema }),
    printingController.getNotificationSettings
  );

  router.put(
    '/notifications',
    validateRequest({ body: updateNotificationSchema }),
    printingController.updateNotificationSettings
  );

  router.post(
    '/notifications/webhook',
    validateRequest({ body: webhookNotificationSchema }),
    printingController.receiveWebhookNotification
  );

  router.post(
    '/print',
    uploadSinglePrintFile,
    validateRequest({ body: oneShotPrintBodySchema }),
    printingController.printOneShot
  );

  router.post(
    '/jobs',
    validateRequest({ body: createOrCopyJobSchema }),
    printingController.createOrCopyJob
  );

  router.get(
    '/jobs/:jobId',
    validateRequest({ params: jobIdParamsSchema }),
    printingController.getPrintJobStatus
  );

  router.post(
    '/jobs/:jobId/upload',
    validateRequest({ params: jobIdParamsSchema }),
    uploadSinglePrintFile,
    validateRequest({ body: uploadJobFileBodySchema }),
    printingController.uploadJobFile
  );

  router.post(
    '/jobs/:jobId/action',
    validateRequest({ params: jobIdParamsSchema, body: jobActionBodySchema }),
    printingController.executeJobAction
  );

  return router;
}
