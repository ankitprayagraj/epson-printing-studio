import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { getEnvConfig } from './config/env.js';
import { createAuthController } from './controllers/authController.js';
import { createPrintingController } from './controllers/printingController.js';
import { openApiSpecification } from './docs/openapi.js';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js';
import { createApiRouter } from './routes/index.js';
import { createAuthRoutes } from './routes/authRoutes.js';
import { createPrintingRoutes } from './routes/printingRoutes.js';
import { createEpsonAuthService } from './services/epsonAuthService.js';
import { createEpsonHttpClient } from './services/epsonHttpClient.js';
import { createPrintingService } from './services/printingService.js';
import { createTokenStore } from './utils/tokenStore.js';

/**
 * Assemble the Express application with injectable dependencies for clean testing.
 * @param {{
 *   config?: ReturnType<import('./config/env.js').parseEnvConfig>,
 *   tokenStore?: ReturnType<import('./utils/tokenStore.js').createTokenStore>,
 *   fetchImpl?: typeof globalThis.fetch
 * }} [overrides]
 */
export function createApp(overrides = {}) {
  const config = overrides.config ?? getEnvConfig();
  const tokenStore =
    overrides.tokenStore ??
    createTokenStore({
      filePath: config.epsonTokenStorePath,
      persist: config.nodeEnv !== 'test'
    });
  const fetchImpl = overrides.fetchImpl ?? globalThis.fetch;

  const authService = createEpsonAuthService({ config, tokenStore, fetchImpl });
  const httpClient = createEpsonHttpClient({ config, authService, fetchImpl });
  const printingService = createPrintingService({ httpClient, tokenStore });

  const authController = createAuthController(authService, {
    frontendUrl: config.frontendUrl
  });
  const printingController = createPrintingController(printingService);

  const authRoutes = createAuthRoutes(authController);
  const printingRoutes = createPrintingRoutes(printingController);
  const apiRouter = createApiRouter({ authRoutes, printingRoutes });

  const app = express();

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false }));

  app.get('/', (_req, res) => {
    res.redirect('/api-docs');
  });

  app.get('/api-docs.json', (_req, res) => {
    res.status(200).json(openApiSpecification);
  });

  app.use(
    '/api-docs',
    swaggerUi.serve,
    swaggerUi.setup(openApiSpecification, {
      explorer: true,
      customSiteTitle: 'Epson Connect V2 API — Swagger UI'
    })
  );

  app.use('/api', apiRouter);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
