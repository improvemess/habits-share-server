import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import type { Application } from 'express';
import { bearer } from '../../__tests__/auth.js';
import { createApp } from '../../app.js';
import type { HabitsShareService } from '../../routes/habits-share/index.js';
import type {
  HabitEntriesResult,
  HabitListItem,
} from '../../routes/habits-share/habits-share.types.js';

interface RpcResponse {
  result?: {
    content?: { type: string; text: string }[];
    isError?: boolean;
  };
  error?: { message: string };
}

async function rpc(
  app: Application,
  auth: string,
  name: string,
  args: unknown,
): Promise<RpcResponse> {
  const res = await request(app)
    .post('/mcp')
    .set('Authorization', auth)
    .set('Accept', 'application/json, text/event-stream')
    .send({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } })
    .expect(200);
  const dataLine = res.text.split('\n').find((line) => line.startsWith('data: '));
  return JSON.parse(dataLine !== undefined ? dataLine.slice(6) : res.text) as RpcResponse;
}

const shareEntry = {
  shareId: 'share-1',
  label: 'Anna',
  serverBaseUrl: 'https://example.com',
  readerToken: 'rt_abc',
  key: 'AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8',
};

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

describe('habits_share_list', () => {
  it('returns a TSV table with the default fields', async () => {
    const listShares = vi.fn().mockResolvedValue([habitListItem]);
    const app = createApp({ listShares } as unknown as HabitsShareService);
    const auth = await bearer(['habits-share:read'], { habitsShare: { shares: [shareEntry] } });

    const { result } = await rpc(app, auth, 'habits_share_list', {});

    expect(result?.isError).not.toBe(true);
    const text = result?.content?.[0]?.text ?? '';
    expect(text).toContain('shareId\tlabel\tstatus\tname\tcurrentStatus\tcurrentStreakDays');
    expect(text).toContain('share-1\tAnna\tactive\tRunning\tYES\t1');
  });

  it('honors a custom fields selection', async () => {
    const listShares = vi.fn().mockResolvedValue([habitListItem]);
    const app = createApp({ listShares } as unknown as HabitsShareService);
    const auth = await bearer(['habits-share:read'], { habitsShare: { shares: [shareEntry] } });

    const { result } = await rpc(app, auth, 'habits_share_list', { fields: ['shareId', 'name'] });

    const text = result?.content?.[0]?.text ?? '';
    expect(text).toBe('shareId\tname\nshare-1\tRunning');
  });

  it('rejects a token missing the scope', async () => {
    const app = createApp({} as unknown as HabitsShareService);
    const auth = await bearer([], { habitsShare: { shares: [shareEntry] } });

    const { result } = await rpc(app, auth, 'habits_share_list', {});

    expect(result?.isError).toBe(true);
  });

  it('reports missing credentials', async () => {
    const app = createApp({} as unknown as HabitsShareService);
    const auth = await bearer(['habits-share:read']);

    const { result } = await rpc(app, auth, 'habits_share_list', {});

    expect(result?.isError).toBe(true);
    expect(result?.content?.[0]?.text).toMatch(/No habitsShare credentials in token/);
  });
});

describe('habits_share_get_entries', () => {
  it('returns a summary line and a TSV entries table', async () => {
    const getEntries = vi.fn().mockResolvedValue(habitEntries);
    const app = createApp({ getEntries } as unknown as HabitsShareService);
    const auth = await bearer(['habits-share:read'], { habitsShare: { shares: [shareEntry] } });

    const { result } = await rpc(app, auth, 'habits_share_get_entries', { habit: 'share-1' });

    expect(result?.isError).not.toBe(true);
    expect(getEntries).toHaveBeenCalledWith([shareEntry], 'share-1', undefined);
    expect(result?.content?.[0]?.text).toContain('share-1\tAnna\tactive\t3');
    expect(result?.content?.[1]?.text).toBe('date\tstate\tvalue\n2026-12-01\tYES\t');
  });

  it('forwards "since" to the service', async () => {
    const getEntries = vi.fn().mockResolvedValue(habitEntries);
    const app = createApp({ getEntries } as unknown as HabitsShareService);
    const auth = await bearer(['habits-share:read'], { habitsShare: { shares: [shareEntry] } });

    await rpc(app, auth, 'habits_share_get_entries', { habit: 'share-1', since: 2 });

    expect(getEntries).toHaveBeenCalledWith([shareEntry], 'share-1', 2);
  });

  it('reports an unknown share as an error', async () => {
    const getEntries = vi.fn().mockResolvedValue(undefined);
    const app = createApp({ getEntries } as unknown as HabitsShareService);
    const auth = await bearer(['habits-share:read'], { habitsShare: { shares: [shareEntry] } });

    const { result } = await rpc(app, auth, 'habits_share_get_entries', { habit: 'unknown' });

    expect(result?.isError).toBe(true);
    expect(result?.content?.[0]?.text).toMatch(/Unknown share/);
  });

  it('reports a read failure as an error', async () => {
    const getEntries = vi.fn().mockRejectedValue(new Error('wrong key'));
    const app = createApp({ getEntries } as unknown as HabitsShareService);
    const auth = await bearer(['habits-share:read'], { habitsShare: { shares: [shareEntry] } });

    const { result } = await rpc(app, auth, 'habits_share_get_entries', { habit: 'share-1' });

    expect(result?.isError).toBe(true);
    expect(result?.content?.[0]?.text).toContain('wrong key');
  });
});
