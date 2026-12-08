import { describe, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
import { errorHandler } from './error-handler.js';

function mockResponse(): Response {
  const res = { status: vi.fn(), json: vi.fn() } as unknown as Response;
  vi.mocked(res.status).mockReturnValue(res);
  return res;
}

describe('errorHandler', () => {
  it('uses the error message and a 500 status by default', () => {
    const res = mockResponse();
    errorHandler(new Error('boom'), {} as Request, res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: 'boom' });
  });

  it('uses a status attached to the error', () => {
    const res = mockResponse();
    const err = Object.assign(new Error('not found'), { status: 404 });
    errorHandler(err, {} as Request, res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('falls back to a generic message for a non-Error value', () => {
    const res = mockResponse();
    errorHandler('nope', {} as Request, res, vi.fn());
    expect(res.json).toHaveBeenCalledWith({ error: 'Internal server error' });
  });
});
