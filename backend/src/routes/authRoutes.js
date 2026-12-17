import { Router } from 'express';
import { validateRequest } from '../middlewares/validateRequest.js';
import {
  authorizeQuerySchema,
  callbackQuerySchema,
  revokeBodySchema,
  tokenBodySchema
} from '../validators/authValidator.js';

/**
 * Create router for `/api/auth`.
 * @param {ReturnType<import('../controllers/authController.js').createAuthController>} authController
 */
export function createAuthRoutes(authController) {
  const router = Router();

  router.get(
    '/authorize',
    validateRequest({ query: authorizeQuerySchema }),
    authController.authorize
  );

  router.get(
    '/callback',
    validateRequest({ query: callbackQuerySchema }),
    authController.callback
  );

  router.post(
    '/token',
    validateRequest({ body: tokenBodySchema }),
    authController.issueOrSetToken
  );

  router.get('/status', authController.getStatus);

  router.post(
    '/revoke',
    validateRequest({ body: revokeBodySchema }),
    authController.revoke
  );

  return router;
}
