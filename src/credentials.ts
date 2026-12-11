import { z } from 'zod';

/**
 * Service credentials that can be embedded (encrypted) in an API token.
 * Single source of truth — used by token issuance and auth middleware.
 *
 * A share's key never touches a server as plaintext bytes: it is carried
 * base64url-encoded, exactly as it appears in an Improvemess Habits invite link's URL
 * fragment (`#k=<key>&v=1`), and only decoded to a `Buffer` right before
 * `@improvemess/lib-habits-share` uses it to open a share's ciphertext.
 */
const shareEntrySchema = z
  .object({
    shareId: z.string().min(1),
    label: z.string().min(1),
    serverBaseUrl: z.url(),
    readerToken: z.string().min(1),
    key: z.string().min(1),
  })
  .strict();

export const credentialsSchema = z
  .object({
    habitsShare: z
      .object({
        shares: z.array(shareEntrySchema).min(1),
      })
      .strict(),
  })
  .partial()
  .strict();

export type Credentials = z.infer<typeof credentialsSchema>;
type CredentialService = keyof Credentials;

/** Scope prefix that must be granted for a service's credentials to be embedded. */
const SERVICE_SCOPE_PREFIX: Record<CredentialService, string> = {
  habitsShare: 'habits-share:',
};

/** Returns the services whose credentials were supplied without any matching scope. */
export function servicesWithoutScope(credentials: Credentials, scopes: string[]): string[] {
  return (Object.keys(credentials) as CredentialService[]).filter(
    (service) => !scopes.some((scope) => scope.startsWith(SERVICE_SCOPE_PREFIX[service])),
  );
}
