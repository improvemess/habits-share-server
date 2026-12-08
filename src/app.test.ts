import { describe, expect, it } from 'vitest';
import supertest from 'supertest';
import { createApp } from './app.js';

describe('createApp', () => {
  it('reports health', async () => {
    const res = await supertest(createApp()).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('reports a version', async () => {
    const res = await supertest(createApp()).get('/version');
    expect(res.status).toBe(200);
    expect(typeof res.body.version).toBe('string');
  });

  it('serves the OpenAPI docs', async () => {
    const res = await supertest(createApp()).get('/docs/');
    expect(res.status).toBe(200);
  });

  it('redirects the root to the docs', async () => {
    const res = await supertest(createApp()).get('/');
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/docs');
  });

  it('returns a JSON 404 for an unknown route', async () => {
    const res = await supertest(createApp()).get('/no-such-route');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Not found' });
  });
});
