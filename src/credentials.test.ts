import { describe, expect, it } from 'vitest';
import { credentialsSchema, servicesWithoutScope } from './credentials.js';

describe('credentialsSchema', () => {
  it('accepts an empty object', () => {
    expect(credentialsSchema.parse({})).toEqual({});
  });

  it('accepts a valid habitsShare credential', () => {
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
    expect(credentialsSchema.parse(credentials)).toEqual(credentials);
  });

  it('rejects an empty shares array', () => {
    expect(() => credentialsSchema.parse({ habitsShare: { shares: [] } })).toThrow();
  });

  it('rejects unknown top-level keys', () => {
    expect(() => credentialsSchema.parse({ somethingElse: {} })).toThrow();
  });

  it('rejects a share entry missing a required field', () => {
    expect(() =>
      credentialsSchema.parse({
        habitsShare: { shares: [{ shareId: 'share-1', label: 'Anna' }] },
      }),
    ).toThrow();
  });
});

describe('servicesWithoutScope', () => {
  it('returns nothing when the matching scope is present', () => {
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
    expect(servicesWithoutScope(credentials, ['habits-share:read'])).toEqual([]);
  });

  it('flags a service given without any matching scope', () => {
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
    expect(servicesWithoutScope(credentials, [])).toEqual(['habitsShare']);
  });

  it('returns nothing when there are no credentials', () => {
    expect(servicesWithoutScope({}, [])).toEqual([]);
  });
});
