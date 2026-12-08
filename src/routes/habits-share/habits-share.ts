import { Router, type Request, type Response } from 'express';
import { type OpenAPIV3 } from 'openapi-types';
import { requireScope } from '../../middleware/require-scope.js';
import { HabitsShareService } from './habits-share.service.js';
import { parseFieldsParam, selectFields, selectFieldsList } from './fields.js';
import type { HabitEntriesResult, HabitListItem } from './habits-share.types.js';

export { HabitsShareService };

const DEFAULT_LIST_FIELDS: (keyof HabitListItem)[] = [
  'shareId',
  'label',
  'status',
  'name',
  'currentStatus',
];
const DEFAULT_ENTRIES_FIELDS: (keyof HabitEntriesResult)[] = [
  'shareId',
  'label',
  'status',
  'revision',
  'entries',
  'currentStatus',
  'currentStreakDays',
  'completionRateLast30Days',
];

const fieldsParam: OpenAPIV3.ParameterObject = {
  name: 'fields',
  in: 'query',
  required: false,
  schema: { type: 'string' },
  description: 'Comma-separated list of fields to return. Default: a small, fixed set.',
};

const shareIdParam: OpenAPIV3.ParameterObject = {
  name: 'shareId',
  in: 'path',
  required: true,
  schema: { type: 'string' },
  description: 'A share id, or its label from the token credentials.',
};

export const openApiPaths: OpenAPIV3.PathsObject = {
  '/habits-share': {
    get: {
      tags: ['Habits Share'],
      summary: 'List habits across all shares embedded in the token',
      parameters: [fieldsParam],
      responses: {
        200: { description: 'Habits, one per configured share' },
        401: { description: 'Unauthorized' },
        403: {
          description: 'Missing scope: habits-share:read',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
        },
      },
    },
  },
  '/habits-share/{shareId}/entries': {
    get: {
      tags: ['Habits Share'],
      summary: 'Get decrypted entries and a summary for one share',
      parameters: [
        shareIdParam,
        {
          name: 'since',
          in: 'query',
          required: false,
          schema: { type: 'integer' },
          description: 'Only return entries with a higher revision than this.',
        },
        fieldsParam,
      ],
      responses: {
        200: { description: 'Entries and summary' },
        401: { description: 'Unauthorized' },
        403: {
          description: 'Missing scope: habits-share:read',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
        },
        404: {
          description: 'Unknown share, or it could not be reached/decrypted',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
        },
      },
    },
  },
};

export function createHabitsShareRouter(service: HabitsShareService): Router {
  const router = Router();

  router.get('/', requireScope('habits-share:read'), async (req: Request, res: Response) => {
    const fields = parseFieldsParam(req.query['fields']);
    const shares = req.credentials.habitsShare?.shares ?? [];
    const habits = await service.listShares(shares);
    res.json({ habits: selectFieldsList(habits, fields, DEFAULT_LIST_FIELDS) });
  });

  router.get(
    '/:shareId/entries',
    requireScope('habits-share:read'),
    async (req: Request, res: Response) => {
      const { shareId } = req.params as { shareId: string };
      const fields = parseFieldsParam(req.query['fields']);
      const sinceParam = req.query['since'];
      const since =
        typeof sinceParam === 'string' && sinceParam !== '' ? Number(sinceParam) : undefined;
      const shares = req.credentials.habitsShare?.shares ?? [];

      let result: HabitEntriesResult | undefined;
      try {
        result = await service.getEntries(shares, shareId, since);
      } catch (err) {
        res.status(404).json({
          error: `Share '${shareId}' could not be reached or decrypted: ${
            err instanceof Error ? err.message : 'Unknown error'
          }`,
        });
        return;
      }

      if (result === undefined) {
        res.status(404).json({ error: `Unknown share '${shareId}'` });
        return;
      }

      res.json(selectFields(result, fields, DEFAULT_ENTRIES_FIELDS));
    },
  );

  return router;
}
