# habits-share-server

REST API for reading end-to-end encrypted [Improvemess Habits](https://github.com/improvemess/habits)
shares — habits a friend shared with you via
[`habits-server`](https://github.com/improvemess/habits-server).

- **Stateless:** there is no database. A share's credentials (its id, the habits-server base URL,
  a reader token, and the share key) travel encrypted inside your own API token, resolved per
  request — never stored server-side.
- **Still end-to-end encrypted:** this server decrypts a share's data locally, using
  [`@improvemess/lib-habits-share`](https://github.com/improvemess/lib-habits-share), on every
  request. It never persists a share key to disk.
- **Sharing only:** a small REST API under `/api/v1` to list and read shared habits. There is no
  MCP endpoint; for LLM access use [`habits-mcp-server`](https://github.com/improvemess/habits-mcp-server).

## Relationship to habits-mcp-server

This server is the stateless, self-hosted, single-user **REST API** for habits shared with you.
Everything MCP- or OAuth-related lives in
[`habits-mcp-server`](https://github.com/improvemess/habits-mcp-server), the public multi-tenant
MCP server where you connect Claude.ai and add your shares in the browser. Use this server if you
want a plain API under your own control; use that one if you want an LLM to read your shares.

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

4. Use that token as `Authorization: Bearer <token>` against the API.

## API

- `GET /api/v1/habits-share` — one entry per share in your token, with its current habit metadata
  and a status summary (current status, streak, 30-day completion rate). A share that can't be
  reached or decrypted is reported with `status: "error"` rather than failing the whole list.
- `GET /api/v1/habits-share/{shareId}/entries?since=<revision>` — decrypted entries and the same
  summary for one share (matched by id or by its label).

Both accept `?fields=a,b,c` to select which fields come back; full docs and schemas at `/docs`.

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
