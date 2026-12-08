import { describe, expect, it } from 'vitest';
import supertest from 'supertest';
import { createApp } from '../app.js';
import { config } from '../config.js';
import { verifyToken } from '../token-codec.js';

describe('POST /api/v1/token', () => {
  it('issues a token for valid scopes', async () => {
    const app = createApp();
    const res = await supertest(app)
      .post('/api/v1/token')
      .send({ masterSecret: config.tokenMasterSecret, scopes: ['habits-share:read'] });

    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
    const claims = await verifyToken(res.body.token);
    expect(claims.scopes).toEqual(['habits-share:read']);
  });

  it('embeds and validates credentials', async () => {
    const app = createApp();
    const credentials = {
      habitsShare: {
        shares: [
          {
            shareId: 'share-1',
            label: 'Anna',
            serverBaseUrl: 'https://example.com',
            readerToken: 'rt_abc',
            key: 'AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8',
          },
        ],
      },
    };
    const res = await supertest(app)
      .post('/api/v1/token')
      .send({ masterSecret: config.tokenMasterSecret, scopes: ['habits-share:read'], credentials });

    expect(res.status).toBe(200);
    const claims = await verifyToken(res.body.token);
    expect(claims.credentials).toEqual(credentials);
  });

  it('rejects a missing masterSecret or scopes', async () => {
    const app = createApp();
    const res = await supertest(app)
      .post('/api/v1/token')
      .send({ scopes: ['habits-share:read'] });
    expect(res.status).toBe(400);
  });

  it('rejects an empty scopes array', async () => {
    const app = createApp();
    const res = await supertest(app)
      .post('/api/v1/token')
      .send({ masterSecret: config.tokenMasterSecret, scopes: [] });
    expect(res.status).toBe(400);
  });

  it('rejects a wrong masterSecret', async () => {
    const app = createApp();
    const res = await supertest(app)
      .post('/api/v1/token')
      .send({ masterSecret: 'wrong', scopes: ['habits-share:read'] });
    expect(res.status).toBe(401);
  });

  it('rejects an unknown scope', async () => {
    const app = createApp();
    const res = await supertest(app)
      .post('/api/v1/token')
      .send({ masterSecret: config.tokenMasterSecret, scopes: ['not-a-real-scope'] });
    expect(res.status).toBe(400);
  });

  it('rejects an invalid expiresIn', async () => {
    const app = createApp();
    const res = await supertest(app)
      .post('/api/v1/token')
      .send({
        masterSecret: config.tokenMasterSecret,
        scopes: ['habits-share:read'],
        expiresIn: 'not-a-duration',
      });
    expect(res.status).toBe(400);
  });

  it('rejects an expiresIn beyond the maximum', async () => {
    const app = createApp();
    const res = await supertest(app)
      .post('/api/v1/token')
      .send({
        masterSecret: config.tokenMasterSecret,
        scopes: ['habits-share:read'],
        expiresIn: '9999d',
      });
    expect(res.status).toBe(400);
  });

  it('rejects malformed credentials', async () => {
    const app = createApp();
    const res = await supertest(app)
      .post('/api/v1/token')
      .send({
        masterSecret: config.tokenMasterSecret,
        scopes: ['habits-share:read'],
        credentials: { habitsShare: { shares: [{ shareId: 'share-1' }] } },
      });
    expect(res.status).toBe(400);
  });
});
