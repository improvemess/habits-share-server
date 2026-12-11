import { Router, type Request, type Response } from 'express';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { HabitOverviewService } from '@improvemess/lib-habits-share';
import { createMcpServer } from './mcp-server.js';
import { runWithAuth } from './auth-context.js';

export function createMcpRouter(habitsShareService: HabitOverviewService): Router {
  const router = Router();

  router.post('/', async (req: Request, res: Response) => {
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });

    const server = createMcpServer(habitsShareService);

    await server.connect(transport);

    await runWithAuth({ scopes: req.scopes, credentials: req.credentials }, () =>
      transport.handleRequest(req, res, req.body),
    );
  });

  router.get('/', async (req: Request, res: Response) => {
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });

    const server = createMcpServer(habitsShareService);

    await server.connect(transport);

    await runWithAuth({ scopes: req.scopes, credentials: req.credentials }, () =>
      transport.handleRequest(req, res),
    );
  });

  router.delete('/', async (req: Request, res: Response) => {
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });

    const server = createMcpServer(habitsShareService);

    await server.connect(transport);

    await runWithAuth({ scopes: req.scopes, credentials: req.credentials }, () =>
      transport.handleRequest(req, res),
    );
  });

  return router;
}
