import { describe, expect, it, vi } from 'vitest';
import supertest from 'supertest';
import type { Application } from 'express';
import { createApp } from '../../app.js';
import { issueToken } from '../../token-codec.js';
import type { HabitsShareService } from './habits-share.service.js';
import type { HabitEntriesResult, HabitListItem } from './habits-share.types.js';

const shareEntry = {
  shareId: 'share-1',
  label: 'Anna',
  serverBaseUrl: 'https://example.com',
  readerToken: 'rt_abc',
  key: 'AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8',
};

async function tokenWithShares(): Promise<string> {
  return issueToken(
    {
      sub: 'test',
      scopes: ['habits-share:read'],
      credentials: { habitsShare: { shares: [shareEntry] } },
    },
    '1h',
  );
}

const habitListItem: HabitListItem = {
  shareId: 'share-1',
  label: 'Anna',
  status: 'active',
  name: 'Running',
  type: 'YES_NO',
  color: 1,
  unit: '',
  historyStart: '2026-01-01',
  currentStatus: 'YES',
  lastCheckInDate: '2026-12-01',
  currentStreakDays: 1,
  completionRateLast30Days: 0.1,
  error: undefined,
};

const habitEntries: HabitEntriesResult = {
  shareId: 'share-1',
  label: 'Anna',
  status: 'active',
  revision: 3,
  entries: [{ date: '2026-12-01', state: 'YES', value: undefined }],
  currentStatus: 'YES',
  lastCheckInDate: '2026-12-01',
  currentStreakDays: 1,
  completionRateLast30Days: 0.1,
};

function appWithMockService(service: Partial<HabitsShareService>): Application {
  return createApp(service as HabitsShareService);
}

describe('GET /api/v1/habits-share', () => {
  it('requires authentication', async () => {
    const app = appWithMockService({});
    const res = await supertest(app).get('/api/v1/habits-share');
    expect(res.status).toBe(401);
  });

  it('rejects a malformed token', async () => {
    const app = appWithMockService({});
    const res = await supertest(app)
      .get('/api/v1/habits-share')
      .set('Authorization', 'Bearer not-a-real-token');
    expect(res.status).toBe(401);
  });

  it('lists habits with default fields', async () => {
    const listShares = vi.fn().mockResolvedValue([habitListItem]);
    const app = appWithMockService({ listShares });
    const token = await tokenWithShares();

    const res = await supertest(app)
      .get('/api/v1/habits-share')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(listShares).toHaveBeenCalledWith([shareEntry]);
    expect(res.body.habits).toEqual([
      {
        shareId: 'share-1',
        label: 'Anna',
        status: 'active',
        name: 'Running',
        currentStatus: 'YES',
      },
    ]);
  });

  it('applies a custom fields selection', async () => {
    const listShares = vi.fn().mockResolvedValue([habitListItem]);
    const app = appWithMockService({ listShares });
    const token = await tokenWithShares();

    const res = await supertest(app)
      .get('/api/v1/habits-share?fields=shareId,currentStreakDays')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.habits).toEqual([{ shareId: 'share-1', currentStreakDays: 1 }]);
  });

  it('returns an empty list when the token has no shares', async () => {
    const listShares = vi.fn().mockResolvedValue([]);
    const app = appWithMockService({ listShares });
    const token = await issueToken(
      { sub: 'test', scopes: ['habits-share:read'], credentials: {} },
      '1h',
    );

    const res = await supertest(app)
      .get('/api/v1/habits-share')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(listShares).toHaveBeenCalledWith([]);
  });

  it('rejects a token missing the required scope', async () => {
    const app = appWithMockService({});
    const token = await issueToken({ sub: 'test', scopes: [], credentials: {} }, '1h');

    const res = await supertest(app)
      .get('/api/v1/habits-share')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
  });
});

describe('GET /api/v1/habits-share/:shareId/entries', () => {
  it('returns entries and a summary for a known share', async () => {
    const getEntries = vi.fn().mockResolvedValue(habitEntries);
    const app = appWithMockService({ getEntries });
    const token = await tokenWithShares();

    const res = await supertest(app)
      .get('/api/v1/habits-share/share-1/entries')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(getEntries).toHaveBeenCalledWith([shareEntry], 'share-1', undefined);
    expect(res.body.entries).toEqual([{ date: '2026-12-01', state: 'YES', value: undefined }]);
  });

  it('forwards the "since" query parameter', async () => {
    const getEntries = vi.fn().mockResolvedValue(habitEntries);
    const app = appWithMockService({ getEntries });
    const token = await tokenWithShares();

    await supertest(app)
      .get('/api/v1/habits-share/share-1/entries?since=5')
      .set('Authorization', `Bearer ${token}`);

    expect(getEntries).toHaveBeenCalledWith([shareEntry], 'share-1', 5);
  });

  it('returns 404 for an unknown share', async () => {
    const getEntries = vi.fn().mockResolvedValue(undefined);
    const app = appWithMockService({ getEntries });
    const token = await tokenWithShares();

    const res = await supertest(app)
      .get('/api/v1/habits-share/unknown/entries')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(404);
  });

  it('returns 404 when the share could not be reached or decrypted', async () => {
    const getEntries = vi.fn().mockRejectedValue(new Error('wrong key'));
    const app = appWithMockService({ getEntries });
    const token = await tokenWithShares();

    const res = await supertest(app)
      .get('/api/v1/habits-share/share-1/entries')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(404);
    expect(res.body.error).toContain('wrong key');
  });

  it('returns a generic message when a non-Error value is thrown', async () => {
    const getEntries = vi.fn().mockRejectedValue('nope');
    const app = appWithMockService({ getEntries });
    const token = await tokenWithShares();

    const res = await supertest(app)
      .get('/api/v1/habits-share/share-1/entries')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(404);
    expect(res.body.error).toContain('Unknown error');
  });
});
