import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { credentialsSchema, servicesWithoutScope } from '../src/credentials.js';
import { VALID_SCOPES } from '../src/scopes.js';
import { issueToken } from '../src/token-codec.js';

const args = process.argv.slice(2);
const flag = (name: string): string | undefined =>
  args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const flags = {
  sub: flag('sub') ?? 'cli',
  expiresIn: flag('expires') ?? '90d',
  credentialsFile: flag('credentials'),
};
const requestedScopes = args.filter((a) => !a.startsWith('--'));

if (requestedScopes.length === 0) {
  console.log(
    'Usage: npm run generate-token -- <scope> [scope...] [--sub=name] [--expires=90d] [--credentials=shares.json]',
  );
  console.log(`\nAvailable scopes:\n  ${VALID_SCOPES.join('\n  ')}`);
  console.log(
    '\n--credentials points to a JSON file shaped like:\n' +
      '  { "habitsShare": { "shares": [{ "shareId": "...", "label": "...", "serverBaseUrl": "...", "readerToken": "...", "key": "<base64url>" }] } }',
  );
  process.exit(0);
}

const invalid = requestedScopes.filter((s) => !(VALID_SCOPES as readonly string[]).includes(s));
if (invalid.length > 0) {
  console.error(`Error: Unknown scopes: ${invalid.join(', ')}`);
  console.error(`Valid scopes: ${VALID_SCOPES.join(', ')}`);
  process.exit(1);
}

const credentials = credentialsSchema.parse(
  flags.credentialsFile !== undefined
    ? JSON.parse(readFileSync(flags.credentialsFile, 'utf8'))
    : {},
);
const unscoped = servicesWithoutScope(credentials, requestedScopes);
if (unscoped.length > 0) {
  console.error(
    `Error: Credentials given for services without a matching scope: ${unscoped.join(', ')}`,
  );
  process.exit(1);
}

const token = await issueToken(
  { sub: flags.sub, scopes: requestedScopes, credentials },
  flags.expiresIn,
);

console.log('\nToken:\n');
console.log(token);
console.log(`\nSub:         ${flags.sub}`);
console.log(`Scopes:      ${requestedScopes.join(', ')}`);
console.log(`Credentials: ${Object.keys(credentials).join(', ') || '—'}`);
console.log(`Expires:     ${flags.expiresIn}`);
