import { describe, expect, it } from 'vitest';
import { McpError } from '@modelcontextprotocol/sdk/types.js';
import { requireMcpCredentials, requireMcpScope, runWithAuth } from './auth-context.js';

const shareEntry = {
  shareId: 'share-1',
  label: 'Anna',
  serverBaseUrl: 'https://example.com',
  readerToken: 'rt_abc',
  key: 'AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8',
};

describe('requireMcpScope', () => {
  it('passes when the scope is present', async () => {
    await runWithAuth({ scopes: ['habits-share:read'], credentials: {} }, () => {
      expect(() => requireMcpScope('habits-share:read')).not.toThrow();
      return Promise.resolve();
    });
  });

  it('throws an McpError when the scope is missing', async () => {
    await runWithAuth({ scopes: [], credentials: {} }, () => {
      expect(() => requireMcpScope('habits-share:read')).toThrow(McpError);
      return Promise.resolve();
    });
  });

  it('throws when called outside any auth context', () => {
    expect(() => requireMcpScope('habits-share:read')).toThrow(McpError);
  });
});

describe('requireMcpCredentials', () => {
  it('returns the embedded credentials', async () => {
    const credentials = { habitsShare: { shares: [shareEntry] } };
    await runWithAuth({ scopes: [], credentials }, () => {
      expect(requireMcpCredentials('habitsShare')).toEqual(credentials.habitsShare);
      return Promise.resolve();
    });
  });

  it('throws an McpError when the service credentials are absent', async () => {
    await runWithAuth({ scopes: [], credentials: {} }, () => {
      expect(() => requireMcpCredentials('habitsShare')).toThrow(McpError);
      return Promise.resolve();
    });
  });
});
