/**
 * Wassist webhook receiver — Cloudflare Worker.
 *
 * Uses constructEventAsync (Web Crypto) so it works on edge runtimes.
 * Replies to messages routed to this webhook via wassist.conversations.messages.send.
 */

import { Wassist } from '@wassist/sdk';

export interface Env {
  WASSIST_API_KEY: string;
  WASSIST_WEBHOOK_SECRET: string;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const raw = await request.text();
    const signature = request.headers.get('x-wassist-signature');

    let event;
    try {
      event = await Wassist.webhooks.constructEventAsync(raw, signature, env.WASSIST_WEBHOOK_SECRET);
    } catch {
      return new Response('bad signature', { status: 400 });
    }

    switch (event.event) {
      // Only fires for conversations routed to this webhook, so the reply never
      // races an agent. `message.received` also fires for agent-routed chats.
      case 'subscription.message.received': {
        const wassist = new Wassist({ apiKey: env.WASSIST_API_KEY });

        await wassist.conversations.read(event.conversationId);

        await wassist.conversations.messages.send(event.conversationId, {
          type: 'text',
          text: { body: `You said: ${event.message.body ?? '(no text)'}` },
        });
        break;
      }
      default:
        console.log('[wassist] unhandled event', event.event);
    }

    return new Response('ok', { status: 200 });
  },
};
