# Edge Notes Blog Platform

Cloudflare Workers + D1 + React + Tailwind CSS MVP generated from the blog PRD and spec-kit docs.

## Local Development

```sh
npm install
npm run db:migrate:local
npm run dev -- --host 0.0.0.0
```

Demo admin credentials:

```text
admin@example.com
admin123
```

GitHub OAuth is wired through:

- `GET /api/auth/github/start`
- `GET /api/auth/github/callback`

For full GitHub OAuth callback verification, configure a GitHub OAuth App and set Worker secrets:

```sh
wrangler secret put GITHUB_CLIENT_SECRET
```

Set `GITHUB_CLIENT_ID` in `wrangler.jsonc` or your Cloudflare environment variables.

## Verification

```sh
npm run lint
npm run build
curl http://localhost:5173/api/health
```
