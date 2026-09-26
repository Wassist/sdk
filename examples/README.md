# @wassist/sdk examples

Self-contained, runnable examples for the [Wassist SDK](../README.md). Each folder is its own mini-package — `cd` in, install, and go.

| Example | What it shows | Deploy |
|---------|---------------|--------|
| [`app-mcp-server/`](app-mcp-server/) | A Wassist App: an MCP server that verifies the context in each tool call's `_meta`, and resolves the session to its channel through the Wassist API. | — |
| [`webhook-receiver-cloudflare/`](webhook-receiver-cloudflare/) | A Cloudflare Worker that verifies Wassist webhooks via Web Crypto and echoes messages routed to it back to the contact. | [![Deploy to Cloudflare Workers](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/wassist/sdk/tree/main/examples/webhook-receiver-cloudflare&secrets=WASSIST_API_KEY,WASSIST_WEBHOOK_SECRET) |

## Running an example locally

```bash
cd examples/<name>
cp .env.example .env          # or .env.local / .dev.vars depending on the example
npm install
npm start                     # or `npm run dev`
```

Each example has its own README with the exact commands.

## Concepts each example covers

- **Authentication** — the webhook receiver uses an API key from `WASSIST_API_KEY`; the app uses its client credentials. Get one at [wassist.app/settings](https://wassist.app/settings).
- **Webhook signing** — the webhook receiver uses `Wassist.webhooks.constructEventAsync` against `WASSIST_WEBHOOK_SECRET` from [wassist.app/developers/webhooks](https://wassist.app/developers/webhooks). See [docs.wassist.app/concepts/webhooks](https://docs.wassist.app/concepts/webhooks) for the wire format.
- **Sending messages** — the webhook receiver responds with `wassist.conversations.messages.send(...)` to demonstrate the full inbound-then-outbound loop.
- **Typed events** — handlers use `switch (event.event)` over the `WassistEvent` discriminated union; your editor knows every field on every branch.

## Developing against a local SDK

Each example depends on `@wassist/sdk` from npm so the deploy buttons just work. Inside this repo, each example's `tsconfig.json` maps `@wassist/sdk` to the SDK source in `../../src` through `paths`, so `tsc`, `tsx`, Wrangler and your editor's go-to-definition all use the code you're working on, with no build step.

When `../../src` doesn't exist (a deployed or copied example), the mapping misses and resolution falls back to the npm package in `node_modules`.
