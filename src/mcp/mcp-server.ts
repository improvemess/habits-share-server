import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { HabitOverviewService } from '@improvemess/lib-habits-share';
import { registerHabitsShareTools } from './tools/habits-share.js';

export function createMcpServer(habitsShareService: HabitOverviewService): McpServer {
  const server = new McpServer({
    name: 'habits-share-server',
    version: process.env.APP_VERSION ?? 'dev',
  });

  registerHabitsShareTools(server, habitsShareService);

  return server;
}
