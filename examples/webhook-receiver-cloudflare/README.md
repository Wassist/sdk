# webhook-receiver-cloudflare

A Cloudflare Worker that **verifies** incoming Wassist webhooks (using Web Crypto, no Node APIs) and **echoes** every message routed to it back to the contact via `wassist.conversations.messages.send`.

The whole Worker is one file: [`src/worker.ts`](src/worker.ts).

## Deploy in one click

[![Deploy to Cloudflare Workers](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/wassist/sdk/tree/main/examples/webhook-receiver-cloudflare&secrets=WASSIST_API_KEY,WASSIST_WEBHOOK_SECRET)

Cloudflare will fork the example repo, prompt you for `WASSIST_API_KEY` and `WASSIST_WEBHOOK_SECRET` (stored as encrypted secrets), and deploy the Worker. After it finishes, register

```
https://wassist-webhook-receiver.<your-subdomain>.workers.dev
```

as a webhook in the [Wassist dashboard](https://wassist.app/settings/developers/webhooks) (keep the **Subscription message received** event ticked), then route a number, or your own sandbox chat, to it under **Numbers → your number → Routing → Webhook**. See [webhook routing](https://docs.wassist.app/quickstart/webhook-routing).

## What it does

```mermaid
sequenceDiagram
  participant W as Wassist
  participant CF as This Worker
  W->>CF: POST /<br/>(X-Wassist-Signature)
  CF->>CF: Wassist.webhooks.constructEventAsync<br/>(Web Crypto)
  alt event.event === "subscription.message.received"
    CF->>W: POST /conversations/{id}/messages/<br/>(text: "You said: ...")
  end
  CF-->>W: 200 ok
```

- `subscription.message.received` is echoed back to the contact. It only fires for conversations routed to this webhook, so the Worker never talks over an agent.
- Every other event (`message.received`, `subscription.activated`, `test.ping`, …) is logged via `console.log`.
- Signature failures return `400`. Replay window: 300s (the SDK default).

## Run locally

```bash
cp .dev.vars.example .dev.vars
# Fill in WASSIST_API_KEY + WASSIST_WEBHOOK_SECRET.
npm install
npm run dev   # wrangler dev — runs on localhost:8787
```

Expose to the internet for end-to-end testing:

```bash
npx untun tunnel http://localhost:8787
# or use Cloudflare Tunnel, ngrok, etc.
```

Register the resulting URL with the Wassist dashboard, and route your sandbox chat to it.

## Deploy from the CLI

```bash
npm install
wrangler login
wrangler secret put WASSIST_API_KEY        # paste your key, hit enter
wrangler secret put WASSIST_WEBHOOK_SECRET # paste the secret, hit enter
npm run deploy
```

## Environment / secrets

| Name | Required | Description |
|------|----------|-------------|
| `WASSIST_API_KEY` | yes | API key used to send the echo reply (encrypted Wrangler secret). |
| `WASSIST_WEBHOOK_SECRET` | yes | Signing secret from the webhook you registered (encrypted Wrangler secret). |

## Notes

- The Worker uses `constructEventAsync`, which runs on `globalThis.crypto.subtle` — no `node:crypto`, no `nodejs_compat` bundle bloat needed for verification itself.
- The body is read **once** with `request.text()` and passed unchanged to verification. Don't `JSON.parse` it first — even whitespace differences break the HMAC.
- Inside the SDK repo, `tsconfig.json` maps `@wassist/sdk` to the SDK source in `../../src`, so the Worker bundles the code you're working on. Outside it, the npm package is used.

## License

MIT
