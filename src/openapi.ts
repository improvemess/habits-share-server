import type { OpenAPIV3 } from 'openapi-types';
import { z } from 'zod';
import { credentialsSchema } from './credentials.js';
import { openApiPaths as tokenPaths } from './routes/token.js';
import { openApiPaths as habitsSharePaths } from './routes/habits-share/index.js';

export const openApiSpec: OpenAPIV3.Document = {
  openapi: '3.0.3',
  info: {
    title: 'habits-share-server API',
    version: process.env.APP_VERSION ?? 'dev',
    description:
      'Reads end-to-end encrypted Improvemess Habits shares. The server never sees a share key as ' +
      'plaintext except inside the per-request token; it decrypts share data locally and ' +
      'returns only plaintext results.',
  },
  servers: [{ url: '/api/v1' }],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: [
          'Encrypted JWT (JWE) issued by `POST /token`, carrying a `scopes` claim and the',
          'embedded `habitsShare` credentials. Available scopes: `habits-share:read`.',
        ].join(' '),
      },
    },
    schemas: {
      Error: { type: 'object', properties: { error: { type: 'string' } } },
      TokenCredentials: {
        ...(z.toJSONSchema(credentialsSchema, {
          target: 'openapi-3.0',
          io: 'input',
        }) as OpenAPIV3.SchemaObject),
        description:
          'Share credentials embedded (encrypted) in the token. Requires the ' +
          '`habits-share:read` scope.',
      },
    },
  },
  security: [{ BearerAuth: [] }],
  paths: Object.assign({}, tokenPaths, habitsSharePaths) as OpenAPIV3.PathsObject,
};
