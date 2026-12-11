# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev                         # Run with tsx (no build needed)
npm run build                       # Compile TypeScript to dist/
npx vitest run                      # All tests
npx vitest run src/routes/habits-share   # Single file
npm test                            # build + tests with coverage (80% threshold)
npm run lint                        # ESLint + Prettier + tsc --noEmit + knip + markdownlint
npm run generate-token -- habits-share:read --credentials=shares.json   # Issue a local API token
npm run redeem-invite -- "<invite-url>" "<label>"                        # Redeem an Improvemess Habits invite link
```

The package is **ESM-only**: relative imports need explicit `.js` extensions. It needs Node ≥ 22.

## Architecture

This server provides an HTTP API for reading end-to-end encrypted
[Improvemess Habits](https://github.com/improvemess/habits) shares — habits a friend shared with
you via [habits-server](https://github.com/improvemess/habits-server). All decryption and sync logic
lives in [`@improvemess/lib-habits-share`](https://github.com/improvemess/lib-habits-share); this
repository only wires auth, HTTP transport and response shaping around it. It is stateless and
does no business logic itself.

### Relationship to habits-mcp-server

This repo is the **stateless, self-hosted, single-user REST API** for shares. It deliberately has
**no MCP endpoint**: everything MCP- or OAuth-related belongs in
[`habits-mcp-server`](https://github.com/improvemess/habits-mcp-server), the public multi-tenant
variant. Do not add MCP tools, `/mcp` or the MCP SDK here. Keep the REST read behavior and the
`fields` handling consistent with that server; shared logic (the service that lists/reads shares,
the `fields` helpers) lives in the `habit-overview` domain of `@improvemess/lib-habits-share`.

### Auth — stateless, credentials embedded in the token

There is no database and no admin UI. A share's credentials (its id, the habits-server base URL,
a reader token, and the share key) are embedded **encrypted inside an API token**, exactly the way
[`com_oliverlorenz_api`](https://github.com/oliverlorenz/com_oliverlorenz_api) embeds per-service
credentials — see that repo's `CLAUDE.md` for the full rationale.

- `POST /api/v1/token` issues an encrypted JWT (JWE, `dir`/`A256GCM`, see
  [src/token-codec.ts](src/token-codec.ts)) carrying a `scopes` claim and
  `credentials.habitsShare.shares[]`. The single source of truth for that shape is
  [src/credentials.ts](src/credentials.ts).
- `jwtAuth` ([src/middleware/jwt-auth.ts](src/middleware/jwt-auth.ts)) decrypts the token on every
  request and sets `req.scopes`/`req.credentials`. Routes call `requireScope('habits-share:read')`.
- The only scope today is `habits-share:read` — reader tokens from habits-server are read-only
  anyway, so there is no write path here. See [src/scopes.ts](src/scopes.ts).
- Getting a share's credentials in the first place: `npm run redeem-invite -- "<invite-url>"
  "<label>"` calls `ShareSyncService.redeemInviteOrFail` from `@improvemess/lib-habits-share`
  against the invite link's embedded habits-server, and prints a share entry to paste into a
  credentials file for `generate-token`. The share key (the link's `#k=` fragment) only ever
  touches that one local process — this server never stores it.

### Route pattern

Mirrors `com_oliverlorenz_api`: each domain (there is currently one, `habits-share`) exports
`openApiPaths`, `createXxxRouter(service)` and is wired together in [src/app.ts](src/app.ts).
[src/openapi.ts](src/openapi.ts) merges every route module's `openApiPaths` into one spec, served
at `/docs`. **When you add a route, add its `openApiPaths` entry too.** Every route that returns a
collection accepts an optional `fields` parameter and returns only a small default set when it's
omitted.

### Test conventions

- Tests use `supertest` against a real Express app (`createApp()`). There is no `vi.mock` of
  `@improvemess/lib-habits-share` at the module level; instead, `createApp()` takes an optional
  `HabitOverviewService` so tests inject one backed by `vi.fn()`.
- `src/__tests__/setup.ts` sets `JWT_SECRET`/`TOKEN_MASTER_SECRET` for tests.
- Coverage threshold is 80% on all metrics.
- No `test.only`/`describe.only` (`no-only-tests/no-only-tests`, test files only).

### ESLint rules worth knowing

Same ruleset as `com_oliverlorenz_api` and `habits-server`: explicit return types, explicit member
accessibility (constructors excluded), no `any`, no non-null assertions outside tests, strict
boolean expressions, exhaustive `switch`, kebab-case filenames, static members before the
constructor before instance methods.

## Environment variables

Copy `.env.example` to `.env`. Required: `JWT_SECRET` (source for the token encryption key, via
HKDF) and `TOKEN_MASTER_SECRET` (gate for issuing new tokens via `POST /api/v1/token`).

## CI / Release process

Same as `habits-server`/`lib-habits-share`: PR titles follow Conventional Commits and drive
`semantic-release` on `main` (`feat` = minor, `fix`/`perf` = patch, `!` = major). A release builds
and pushes `ghcr.io/improvemess/habits-share-server`. Never bump versions by hand. Because
`@improvemess/lib-habits-share` is published to GitHub Packages, every `npm ci` (CI jobs, the
Docker build) needs an authenticated token even though the package is public — see
[.npmrc](.npmrc) and the `secrets: npmtoken=...` build-secret mount in [Dockerfile](Dockerfile).
