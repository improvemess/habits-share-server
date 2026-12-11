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

This server provides an HTTP API and an MCP server for reading end-to-end encrypted
[Improvemess Habits](https://github.com/improvemess/habits) shares — habits a friend shared with
you via [habits-server](https://github.com/improvemess/habits-server). All decryption and sync logic
lives in [`@improvemess/lib-habits-share`](https://github.com/improvemess/lib-habits-share); this
repository only wires auth, HTTP/MCP transport and response shaping around it. It is stateless and
does no business logic itself.

### Relationship to habits-mcp-server

This repo is the **stateless, self-hosted, single-user** variant: credentials are embedded in the
token and nothing is stored. [`habits-mcp-server`](https://github.com/improvemess/habits-mcp-server)
is the public multi-tenant variant (OAuth, per-user encrypted blob of shares). Keep the read
tools, `fields` handling and TSV output behaviorally identical in both; shared code should live in
one place rather than be copied: the service that lists/reads shares, the `fields` helpers and
TSV rendering live in the `habit-overview` domain of `@improvemess/lib-habits-share`; only the
Express/MCP wiring is here. New
features that only make sense with multiple users (OAuth, add/remove shares, rate limits per
tenant) belong in `habits-mcp-server`, not here.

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
  request and sets `req.scopes`/`req.credentials`. Routes call
  `requireScope('habits-share:read')`; MCP tools call `requireMcpScope`/`requireMcpCredentials`
  from [src/mcp/auth-context.ts](src/mcp/auth-context.ts) (an `AsyncLocalStorage`, since MCP tool
  handlers don't get `req` directly).
- The only scope today is `habits-share:read` — reader tokens from habits-server are read-only
  anyway, so there is no write path here. See [src/scopes.ts](src/scopes.ts).
- Getting a share's credentials in the first place: `npm run redeem-invite -- "<invite-url>"
  "<label>"` calls `ShareSyncService.redeemInviteOrFail` from `@improvemess/lib-habits-share`
  against the invite link's embedded habits-server, and prints a share entry to paste into a
  credentials file for `generate-token`. The share key (the link's `#k=` fragment) only ever
  touches that one local process — this server never stores it.

### Route and MCP tool pattern

Mirrors `com_oliverlorenz_api`: each domain (there is currently one, `habits-share`) exports
`openApiPaths`, `createXxxRouter(service)` and the service class itself, wired together in
[src/app.ts](src/app.ts). [src/openapi.ts](src/openapi.ts) merges every route module's
`openApiPaths` into one spec, served at `/docs`. **When you add a route, add its `openApiPaths`
entry too.**

MCP tools live in [src/mcp/tools/habits-share.ts](src/mcp/tools/habits-share.ts), registered by
[src/mcp/mcp-server.ts](src/mcp/mcp-server.ts) and served over Streamable HTTP at `/mcp` by
[src/mcp/mcp-router.ts](src/mcp/mcp-router.ts). Every tool and route that returns a collection
accepts an optional `fields` parameter (see
[src/routes/habits-share/fields.ts](src/routes/habits-share/fields.ts)) and returns only a small
default set when it's omitted — the goal is responses that fit comfortably in a model's context
window. Tabular MCP output (the habit list, a share's entries) is TSV with a header row, not JSON;
see `com_oliverlorenz_api`'s `CLAUDE.md` for why.

### Test conventions

- Tests use `supertest` against a real Express app (`createApp()`), including MCP tool calls —
  POST a JSON-RPC body to `/mcp` and parse the SSE `data:` line, exactly like
  `com_oliverlorenz_api`'s `src/mcp/*.test.ts`. There is no `vi.mock` of
  `@improvemess/lib-habits-share` at the module level; instead, `createApp()` takes an optional
  `HabitsShareService` so tests inject one backed by `vi.fn()`.
- `src/__tests__/setup.ts` sets `JWT_SECRET`/`TOKEN_MASTER_SECRET` for tests;
  `src/__tests__/auth.ts`'s `bearer()` issues a token quickly.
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
