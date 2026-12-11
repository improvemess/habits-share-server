import express, { type Request, type Response } from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { rateLimit } from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import { jwtAuth } from './middleware/jwt-auth.js';
import { errorHandler } from './middleware/error-handler.js';
import { createTokenRouter } from './routes/token.js';
import { HabitOverviewService } from '@improvemess/lib-habits-share';
import { createHabitsShareRouter } from './routes/habits-share/index.js';
import { createMcpRouter } from './mcp/mcp-router.js';
import { openApiSpec } from './openapi.js';

const tokenRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
});

export function createApp(habitsShareService?: HabitOverviewService): express.Application {
  const app = express();

  app.use(helmet());
  app.use(morgan('combined'));
  app.use(express.json({ limit: '1mb' }));

  app.get('/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', uptime: process.uptime() });
  });

  app.get('/version', (_req: Request, res: Response) => {
    res.json({ version: process.env.APP_VERSION ?? 'dev' });
  });

  app.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  const habitsShare = habitsShareService ?? HabitOverviewService.createInstance();

  app.use('/api/v1/token', tokenRateLimit, createTokenRouter());
  app.use('/api/v1/habits-share', jwtAuth, createHabitsShareRouter(habitsShare));
  app.use('/mcp', jwtAuth, createMcpRouter(habitsShare));

  app.get('/', (_req: Request, res: Response) => {
    res.redirect(302, '/docs');
  });

  app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use(errorHandler);

  return app;
}
