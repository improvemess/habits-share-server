# habits-share-server

API and MCP server for reading end-to-end encrypted [Improvemess Habits](https://github.com/improvemess/habits)
shares — habits a friend shared with you via
[`habits-server`](https://github.com/improvemess/habits-server).

- **Stateless:** there is no database. A share's credentials (its id, the habits-server base URL,
  a reader token, and the share key) travel encrypted inside your own API token, resolved per
  request — never stored server-side.
- **Still end-to-end encrypted:** this server decrypts a share's data locally, using
  [`@improvemess/lib-habits-share`](https://github.com/improvemess/lib-habits-share), on every
  request. It never persists a share key to disk.
- **API and MCP:** a small REST API under `/api/v1`, and the same functionality as MCP tools under
  `/mcp`, so an LLM can list and read shared habits directly.

## Which server should I use?

There are two ways to let an LLM read habits shared with you:

| | `habits-share-server` (this repo) | [`habits-mcp-server`](https://github.com/improvemess/habits-mcp-server) |
| --- | --- | --- |
| Hosting | Self-hosted, for yourself | One public, multi-tenant instance |
| Users | Single user | Many users, each sees only their own shares |
| Setup | Redeem invites locally, issue an API token | Connect Claude.ai via OAuth, add invite links in the browser |
| State | None; credentials live encrypted in your token | Encrypted blob per user, keyed by a connect code |
| Trust | You run it, you trust yourself | The operator can read habits while a request is processed |

Use this server if you want full control and are happy to run it yourself. Use the multi-tenant
server if you just want to connect Claude.ai without hosting anything. Both read shares through
the same library and expose the same read tools, so their behavior should not diverge.

## Getting a share's credentials

1. A friend invites you from their `habits-server`; you receive an invite link like
   `https://their-server.example/invite/<code>#k=<key>&v=1`.
2. Redeem it once, locally:

   ```bash
   npm run redeem-invite -- "https://their-server.example/invite/<code>#k=<key>&v=1" "Anna"
   ```

   This prints a share entry (`shareId`, `label`, `serverBaseUrl`, `readerToken`, `key`). Collect
   one or more of these into a JSON file:

   ```json
   {
     "habitsShare": {
       "shares": [
         { "shareId": "...", "label": "Anna", "serverBaseUrl": "...", "readerToken": "...", "key": "..." }
       ]
     }
   }
   ```

3. Issue yourself a long-lived API token with those credentials embedded:

   ```bash
   npm run generate-token -- habits-share:read --credentials=shares.json --expires=365d
   ```

4. Use that token as `Authorization: Bearer <token>` against the API or `/mcp`.

## API

- `GET /api/v1/habits-share` — one entry per share in your token, with its current habit metadata
  and a status summary (current status, streak, 30-day completion rate). A share that can't be
  reached or decrypted is reported with `status: "error"` rather than failing the whole list.
- `GET /api/v1/habits-share/{shareId}/entries?since=<revision>` — decrypted entries and the same
  summary for one share (matched by id or by its label).

Both accept `?fields=a,b,c` to select which fields come back; full docs and schemas at `/docs`.

## MCP tools

- `habits_share_list` — TSV table, one row per share.
- `habits_share_get_entries` — a one-row TSV summary plus a TSV table of entries for one share.

Both accept an optional `fields` array to choose columns.

## Installation

```bash
npm install
cp .env.example .env   # set JWT_SECRET and TOKEN_MASTER_SECRET
npm run dev
```

`@improvemess/lib-habits-share` is published to GitHub Packages, which requires an authenticated
token even though the package is public — see [.npmrc](.npmrc).

## Environment variables

| Variable              | Purpose                                              |
| --------------------- | ---------------------------------------------------- |
| `PORT`                | HTTP port (default `3000`)                           |
| `JWT_SECRET`          | Source for the token encryption key (HKDF)           |
| `TOKEN_MASTER_SECRET` | Gate for issuing new tokens via `POST /api/v1/token` |

## Deployment

```bash
docker build --secret id=npmtoken,env=GITHUB_TOKEN -t habits-share-server .
docker run -p 3000:3000 --env-file .env habits-share-server
```

Published images: `ghcr.io/improvemess/habits-share-server`.
