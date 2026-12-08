import { hkdfSync } from 'node:crypto';
import { EncryptJWT, jwtDecrypt } from 'jose';
import { config } from './config.js';
import { credentialsSchema, type Credentials } from './credentials.js';

/**
 * API tokens are encrypted JWTs (JWE, `dir` + `A256GCM`). AES-GCM provides
 * confidentiality *and* integrity, so a separate signature is not needed and
 * embedded share credentials (including each share's key) are never
 * readable by anyone holding the token.
 */
const ALG = 'dir';
const ENC = 'A256GCM';

const encryptionKey = new Uint8Array(
  hkdfSync('sha256', config.jwtSecret, '', 'habits-share-server token encryption v1', 32),
);

export interface TokenClaims {
  sub: string;
  scopes: string[];
  credentials: Credentials;
}

export async function issueToken(claims: TokenClaims, expiresIn: string): Promise<string> {
  return new EncryptJWT({ scopes: claims.scopes, credentials: claims.credentials })
    .setProtectedHeader({ alg: ALG, enc: ENC })
    .setSubject(claims.sub)
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .encrypt(encryptionKey);
}

/** Decrypts and validates a token. Throws on any invalid, tampered or expired token. */
export async function verifyToken(token: string): Promise<TokenClaims> {
  const { payload } = await jwtDecrypt(token, encryptionKey, {
    keyManagementAlgorithms: [ALG],
    contentEncryptionAlgorithms: [ENC],
    requiredClaims: ['exp'],
  });
  const scopes = Array.isArray(payload['scopes'])
    ? payload['scopes'].filter((s): s is string => typeof s === 'string')
    : [];
  const credentials = credentialsSchema.parse(payload['credentials'] ?? {});
  return { sub: payload.sub ?? '', scopes, credentials };
}
