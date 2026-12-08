import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { HabitsShareService } from '../routes/habits-share/index.js';
import { registerHabitsShareTools } from './tools/habits-share.js';

export function createMcpServer(habitsShareService: HabitsShareService): McpServer {
  const server = new McpServer({
    name: 'habits-share-server',
    version: process.env.APP_VERSION ?? 'dev',
  });

  registerHabitsShareTools(server, habitsShareService);

  return server;
}
