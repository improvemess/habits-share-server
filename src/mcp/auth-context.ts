import { AsyncLocalStorage } from 'node:async_hooks';
import { McpError, ErrorCode } from '@modelcontextprotocol/sdk/types.js';
import { type Credentials } from '../credentials.js';

interface AuthContext {
  scopes: string[];
  credentials: Credentials;
}

const authStorage = new AsyncLocalStorage<AuthContext>();

export function runWithAuth<T>(auth: AuthContext, fn: () => Promise<T>): Promise<T> {
  return authStorage.run(auth, fn);
}

export function requireMcpScope(scope: string): void {
  const scopes = authStorage.getStore()?.scopes ?? [];
  if (!scopes.includes(scope)) {
    throw new McpError(ErrorCode.InvalidRequest, `Missing scope: ${scope}`);
  }
}

/** Returns the service credentials embedded in the token, or throws if absent. */
export function requireMcpCredentials<S extends keyof Credentials>(
  service: S,
): NonNullable<Credentials[S]> {
  const credentials = authStorage.getStore()?.credentials[service];
  if (credentials === undefined) {
    throw new McpError(
      ErrorCode.InvalidRequest,
      `No ${service} credentials in token — issue a token with "credentials.${service}"`,
    );
  }
  return credentials;
}
