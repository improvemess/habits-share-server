import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { bearer } from '../__tests__/auth.js';
import { createApp } from '../app.js';
import type { HabitOverviewService } from '@improvemess/lib-habits-share';

describe('MCP transport', () => {
  it('rejects a stateless GET with no session', async () => {
    const app = createApp({} as unknown as HabitOverviewService);
    const auth = await bearer(['habits-share:read']);

    const res = await request(app).get('/mcp').set('Authorization', auth);

    expect(res.status).toBeGreaterThanOrEqual(400);
  });

  it('handles a stateless DELETE with no session', async () => {
    const app = createApp({} as unknown as HabitOverviewService);
    const auth = await bearer(['habits-share:read']);

    const res = await request(app).delete('/mcp').set('Authorization', auth);

    expect(res.status).toBeLessThan(500);
  });
});
