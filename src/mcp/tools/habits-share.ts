import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { requireMcpCredentials, requireMcpScope } from '../auth-context.js';
import type { HabitsShareService } from '../../routes/habits-share/index.js';
import type {
  HabitEntriesResult,
  HabitEntryItem,
  HabitListItem,
} from '../../routes/habits-share/habits-share.types.js';

const DEFAULT_LIST_FIELDS: (keyof HabitListItem)[] = [
  'shareId',
  'label',
  'status',
  'name',
  'currentStatus',
  'currentStreakDays',
];
const DEFAULT_ENTRY_FIELDS: (keyof HabitEntryItem)[] = ['date', 'state', 'value'];

const fieldsInput = z
  .array(z.string())
  .optional()
  .describe('Fields (columns) to return. Omit for a small default set.');

function cell(value: unknown): string {
  if (value === undefined) return '';
  return String(value);
}

function toTsv<T extends Record<string, unknown>>(rows: T[], fields: string[]): string {
  const header = fields.join('\t');
  const body = rows.map((row) => fields.map((field) => cell(row[field])).join('\t'));
  return [header, ...body].join('\n');
}

export function registerHabitsShareTools(server: McpServer, service: HabitsShareService): void {
  server.registerTool(
    'habits_share_list',
    {
      description: 'List habits across every share embedded in this token, with a status summary',
      inputSchema: {
        fields: fieldsInput,
      },
    },
    async ({ fields }) => {
      requireMcpScope('habits-share:read');
      const { shares } = requireMcpCredentials('habitsShare');
      const habits = await service.listShares(shares);
      return {
        content: [
          {
            type: 'text' as const,
            text: toTsv(habits, fields ?? DEFAULT_LIST_FIELDS),
          },
        ],
      };
    },
  );

  server.registerTool(
    'habits_share_get_entries',
    {
      description: 'Get decrypted entries and a status summary for one share',
      inputSchema: {
        habit: z.string().describe('A share id, or its label from the token credentials'),
        since: z
          .number()
          .int()
          .optional()
          .describe('Only return entries with a higher revision than this'),
        fields: fieldsInput,
      },
    },
    async ({ habit, since, fields }) => {
      requireMcpScope('habits-share:read');
      const { shares } = requireMcpCredentials('habitsShare');

      let result: HabitEntriesResult | undefined;
      try {
        result = await service.getEntries(shares, habit, since);
      } catch (err) {
        return {
          content: [
            {
              type: 'text' as const,
              text: `Share '${habit}' could not be reached or decrypted: ${
                err instanceof Error ? err.message : 'Unknown error'
              }`,
            },
          ],
          isError: true,
        };
      }

      if (result === undefined) {
        return {
          content: [{ type: 'text' as const, text: `Unknown share '${habit}'` }],
          isError: true,
        };
      }

      const summary = [
        `shareId\tlabel\tstatus\trevision\tcurrentStatus\tlastCheckInDate\tcurrentStreakDays\tcompletionRateLast30Days`,
        [
          result.shareId,
          result.label,
          result.status,
          result.revision,
          result.currentStatus,
          cell(result.lastCheckInDate),
          result.currentStreakDays,
          result.completionRateLast30Days,
        ].join('\t'),
      ].join('\n');

      return {
        content: [
          { type: 'text' as const, text: summary },
          { type: 'text' as const, text: toTsv(result.entries, fields ?? DEFAULT_ENTRY_FIELDS) },
        ],
      };
    },
  );
}
