import { describe, expect, it } from 'vitest';
import { issueToken, verifyToken } from './token-codec.js';

describe('issueToken / verifyToken', () => {
  it('round-trips scopes and credentials', async () => {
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
    const token = await issueToken(
      { sub: 'cli', scopes: ['habits-share:read'], credentials },
      '1h',
    );
    const claims = await verifyToken(token);
    expect(claims).toEqual({ sub: 'cli', scopes: ['habits-share:read'], credentials });
  });

  it('defaults to empty credentials when none are given', async () => {
    const token = await issueToken({ sub: 'cli', scopes: [], credentials: {} }, '1h');
    const claims = await verifyToken(token);
    expect(claims.credentials).toEqual({});
  });

  it('rejects a tampered token', async () => {
    const token = await issueToken({ sub: 'cli', scopes: [], credentials: {} }, '1h');
    const tampered = token.slice(0, -2) + (token.slice(-2) === 'AA' ? 'BB' : 'AA');
    await expect(verifyToken(tampered)).rejects.toThrow();
  });

  it('rejects an expired token', async () => {
    const token = await issueToken({ sub: 'cli', scopes: [], credentials: {} }, '-1s');
    await expect(verifyToken(token)).rejects.toThrow();
  });

  it('rejects garbage input', async () => {
    await expect(verifyToken('not-a-token')).rejects.toThrow();
  });
});
