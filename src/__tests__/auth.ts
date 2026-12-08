import { type Credentials } from '../credentials.js';
import { issueToken } from '../token-codec.js';

/** Builds an `Authorization` header value with a freshly issued encrypted token. */
export async function bearer(scopes: string[], credentials: Credentials = {}): Promise<string> {
  return `Bearer ${await issueToken({ sub: 'test', scopes, credentials }, '1h')}`;
}
