import { Router } from 'express';
import { sendSuccess } from '../utils/apiResponse.js';

/**
 * Mount version-agnostic `/api/*` module routers.
 * Future phases mount `/scheduling` (Phase 2) and `/scanning` (Phase 3) here.
 * @param {{
 *   authRoutes: import('express').Router,
 *   printingRoutes: import('express').Router
 * }} routers
 */
export function createApiRouter({ authRoutes, printingRoutes }) {
  const router = Router();

  router.get('/health', (_req, res) => {
    return sendSuccess(res, {
      message: 'Epson Connect V2 API wrapper is running.',
      data: {
        status: 'ok',
        activePhase: 'phase-1-printing',
        roadmap: {
          phase1Printing: 'active',
          phase2SchedulePrinting: 'planned',
          phase3Scanning: 'planned'
        },
        uptimeSeconds: Math.floor(process.uptime()),
        timestamp: new Date().toISOString()
      }
    });
  });

  router.use('/auth', authRoutes);
  router.use('/printing', printingRoutes);

  return router;
}
