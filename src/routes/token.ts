import { Router, type Request, type Response } from 'express';
import { type OpenAPIV3 } from 'openapi-types';
import { config } from '../config.js';
import { credentialsSchema, servicesWithoutScope } from '../credentials.js';
import { VALID_SCOPES } from '../scopes.js';
import { issueToken } from '../token-codec.js';

const MAX_EXPIRY_DAYS = 365;
const EXPIRY_PATTERN = /^(\d+)(s|m|h|d)$/;

function isValidExpiry(value: string): boolean {
  const match = EXPIRY_PATTERN.exec(value);
  if (!match) return false;
  const amount = parseInt(match[1] ?? '', 10);
  const unit = match[2];
  const days =
    unit === 'd'
      ? amount
      : unit === 'h'
        ? amount / 24
        : unit === 'm'
          ? amount / 1440
          : amount / 86400;
  return days <= MAX_EXPIRY_DAYS;
}

export const openApiPaths: OpenAPIV3.PathsObject = {
  '/token': {
    post: {
      tags: ['Auth'],
      summary: 'Issue an encrypted API token',
      description:
        'Issues an encrypted JWT (JWE). Share credentials (shareId, server URL, reader token, key) are embedded encrypted in the token, so callers only need to send `Authorization: Bearer <token>` — the share key never appears in a request after this.',
      security: [],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: {
              type: 'object',
              required: ['masterSecret', 'scopes'],
              properties: {
                masterSecret: { type: 'string' },
                scopes: {
                  type: 'array',
                  items: { type: 'string', enum: [...VALID_SCOPES] },
                  description: 'Scopes to grant',
                  example: [...VALID_SCOPES],
                },
                sub: {
                  type: 'string',
                  description: 'Token subject (identifier)',
                  default: 'api-client',
                },
                expiresIn: {
                  type: 'string',
                  description: 'Expiry (e.g. 90d, 1h, 30m)',
                  default: '90d',
                },
                credentials: { $ref: '#/components/schemas/TokenCredentials' },
              },
            },
          },
        },
      },
      responses: {
        200: {
          description: 'Encrypted token',
          content: {
            'application/json': {
              schema: { type: 'object', properties: { token: { type: 'string' } } },
            },
          },
        },
        400: {
          description: 'Bad request',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
        },
        401: { description: 'Wrong master secret' },
      },
    },
  },
};

export function createTokenRouter(): Router {
  const router = Router();

  router.post('/', async (req: Request, res: Response) => {
    const {
      masterSecret,
      scopes,
      sub = 'api-client',
      expiresIn = '90d',
      credentials: rawCredentials = {},
    } = req.body as {
      masterSecret?: string;
      scopes?: string[];
      sub?: string;
      expiresIn?: string;
      credentials?: unknown;
    };

    if (
      masterSecret === undefined ||
      masterSecret === '' ||
      !Array.isArray(scopes) ||
      scopes.length === 0
    ) {
      res.status(400).json({ error: 'Fields "masterSecret" and "scopes" are required' });
      return;
    }

    if (masterSecret !== config.tokenMasterSecret) {
      res.status(401).json({ error: 'Invalid master secret' });
      return;
    }

    const invalid = scopes.filter((s) => !(VALID_SCOPES as readonly string[]).includes(s));
    if (invalid.length > 0) {
      res.status(400).json({ error: `Unknown scopes: ${invalid.join(', ')}` });
      return;
    }

    if (!isValidExpiry(expiresIn)) {
      res
        .status(400)
        .json({ error: 'Invalid "expiresIn" — use format like 30m, 1h, 7d (max 365d)' });
      return;
    }

    const parsed = credentialsSchema.safeParse(rawCredentials);
    if (!parsed.success) {
      res.status(400).json({
        error: `Invalid "credentials": ${parsed.error.issues
          .map((i) => `${i.path.join('.')}: ${i.message}`)
          .join('; ')}`,
      });
      return;
    }

    const unscoped = servicesWithoutScope(parsed.data, scopes);
    if (unscoped.length > 0) {
      res.status(400).json({
        error: `Credentials given for services without a matching scope: ${unscoped.join(', ')}`,
      });
      return;
    }

    const token = await issueToken({ sub, scopes, credentials: parsed.data }, expiresIn);
    res.json({ token });
  });

  return router;
}
